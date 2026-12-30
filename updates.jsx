import React, { useEffect, useState } from "react";
import { registerPlugin, CapacitorHttp } from "@capacitor/core";
import { App } from "@capacitor/app";
import { Download } from "lucide-react";
import { releaseInfo } from "./release.js";
const installer = registerPlugin("Installer");
const mb = (bytes) => (bytes / 1e6).toFixed(1);
export default function Updates({ settings }) {
  const [version, V] = useState(""),
    [next, N] = useState(),
    [message, M] = useState(""),
    [progress, P] = useState(null);
  async function check(manual) {
    try {
      const info = await App.getInfo();
      V(info.version);
      if (info.id.endsWith(".debug"))
        return M("Updates disabled for debug builds");
      if (manual) M("Checking…");
      const r = await CapacitorHttp.get({
        url: "https://api.github.com/repos/Pengopal/peng-ledger/releases/latest",
        headers: {
          Accept: "application/vnd.github+json",
          "User-Agent": "Peng-Ledger",
        },
        readTimeout: 15000,
        connectTimeout: 10000,
        responseType: "json",
      });
      if (r.status !== 200) throw Error();
      const release = releaseInfo(r.data, info.version);
      N(release);
      M(release ? "" : "You’re up to date");
    } catch {
      M("Could not check for releases. Try again later.");
    }
  }
  useEffect(() => {
    check(false);
    const sub = installer.addListener("progress", P);
    return () => {
      sub.then((s) => s.remove());
    };
  }, []);
  async function install() {
    P({ done: 0, total: next.size });
    M("");
    try {
      await installer.install(next);
    } catch (e) {
      M(e.message);
    } finally {
      P(null);
    }
  }
  const share =
    progress?.total > 0
      ? Math.min(100, Math.floor((100 * progress.done) / progress.total))
      : 0;
  return settings || next ? (
    <section>
      <div className="row">
        <strong>
          {next
            ? "Version " + next.version + " available"
            : "Peng Ledger " + version}
        </strong>
        <button
          disabled={progress !== null}
          onClick={next ? install : () => check(true)}
        >
          {progress !== null ? (
            share + "%"
          ) : next ? (
            <>
              <Download /> Update
            </>
          ) : (
            "Check updates"
          )}
        </button>
      </div>
      {progress ? (
        <>
          <div
            className="download"
            role="progressbar"
            aria-label="Update download"
            aria-valuenow={share}
          >
            <div style={{ width: share + "%" }} />
          </div>
          <small>
            {share === 100
              ? "Checking the file, then Android asks you to install"
              : mb(progress.done) +
                (progress.total > 0 ? " of " + mb(progress.total) : "") +
                " MB"}
          </small>
        </>
      ) : (
        <small>
          {message || (next?.size > 0 ? mb(next.size) + " MB download" : "")}
        </small>
      )}
    </section>
  ) : null;
}
