import React, { useState as state, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { App } from "@capacitor/app";
import {
  ChevronLeft,
  FileInput,
  Compass,
  UserRound,
  Notebook,
  History,
  Archive,
  Wallet,
  ChartNoAxesCombined,
  Settings,
  Plus,
  RefreshCw,
  Eye,
  EyeOff,
  Bell,
  Star,
  ArrowUpRight,
  ArrowDownRight,
  ChevronRight,
  X,
  Trash2,
  Landmark,
  Bitcoin,
  Building2,
  CreditCard,
  Layers,
  ChartPie,
  LockKeyhole,
  SlidersHorizontal,
  TrendingUp,
  Check,
  Search,
  PenLine,
  ShieldCheck,
} from "lucide-react";
import "@fontsource-variable/manrope";
import "./style.css";
import {
  initial,
  date,
  last,
  sum,
  forecast,
  position,
  value,
  valid,
  colors,
} from "./ledger";
import {
  quote,
  fx,
  download,
  permission,
  notify,
  seal,
  derive,
  unlock,
} from "./services";
import seed from "./rates.json";
import Updates from "./updates";
import { Currency, Choose, Finder, Editor } from "./entry";
import { sumioImport, csvExport, csvImport, mergeLedger } from "./imports";
import Chart from "./chart";
import { currencyName } from "./currencies";

const key = "peng-ledger-v1",
  saved = JSON.parse(localStorage.getItem(key) || "null");
const categories = [
  "Funds",
  "Cash",
  "Stocks",
  "Property",
  "Crypto",
  "Loans",
  "Cards",
  "Metals",
  "Other",
];
const unique = (a) => [...new Set(a)];

const pct = (v) => (v > 0 ? "+" : "") + v.toFixed(2) + "%";

const periods = {
  "1W": 7,
  "1M": 30,
  "3M": 90,
  "6M": 180,
  "1Y": 365,
  All: Infinity,
};
function Tabs({ list, active, on }) {
  return (
    <div className="tabs">
      {list.map((t) => (
        <button
          key={t}
          className={active === t ? "on" : ""}
          type="button"
          onClick={() => on(t)}
        >
          {t}
        </button>
      ))}
    </div>
  );
}
function Field({ label, ...props }) {
  return (
    <label>
      {label}
      <input required {...props} />
    </label>
  );
}
function Vault() {
  const [record, R] = state(
      saved?.cipher ? null : saved || { d: initial(), quotes: {} },
    ),
    [lock, L] = state(null),
    [error, E] = state("");
  const queue = useRef(Promise.resolve());
  const save = (next, secret = lock) => {
    R(next);
    L(secret);
    queue.current = queue.current
      .then(async () => localStorage.setItem(key, await seal(next, secret)))
      .then(() => E(""))
      .catch(() =>
        E("Storage full or unavailable. Changes unsaved. Export a backup now."),
      );
  };
  async function close() {
    await queue.current;
    if (JSON.parse(localStorage.getItem(key) || "null")?.cipher)
      location.reload();
  }
  useEffect(() => {
    if (!lock) return;
    let timer;
    let away = 0;
    const change = () => {
      clearTimeout(timer);
      if (document.hidden) {
        away = Date.now();
        timer = setTimeout(close, 60000);
      } else if (away && Date.now() - away >= 60000) close();
    };
    document.addEventListener("visibilitychange", change);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", change);
    };
  }, [lock]);
  return (
    <>
      {error && <div className="error">{error}</div>}
      {record ? (
        <Ledger {...{ record, save, lock, close }} />
      ) : (
        <main>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                const [r, k] = await unlock(saved, e.target.pass.value);
                L(k);
                R(r);
                E("");
              } catch {
                E("Could not unlock. Check your passphrase.");
              }
            }}
          >
            <LockKeyhole />
            <h1>Peng Ledger</h1>
            <Field label="Passphrase" name="pass" type="password" />
            <button className="primary">Unlock</button>
          </form>
        </main>
      )}
    </>
  );
}
function Ledger({ record, save, lock, close }) {
  const { d, quotes } = record,
    { base, watch, alerts, demo } = d;
  const items = d.items.filter((i) => !i.archived),
    archived = d.items.filter((i) => i.archived);
  const [groupBy, setGroupBy] = state("Categories");
  const [mode, setMode] = state("History"),
    [future, setFuture] = state("History");
  const open = (next) => {
    setMode("History");
    setFuture("History");
    M({ ...next, previous: modal });
  };
  const back = () => {
    const picker = document.querySelector("dialog[open]");
    if (picker) return picker.close();
    if (modal) return M(modal.previous || null);
    if (page === "Portfolio" || page === "Markets") return go("Explore");
    if (page !== "Overview") return go("Overview");
    App.exitApp();
  };

  const [rates, F] = state(
    () => JSON.parse(localStorage.getItem("rates") || "null") || seed,
  );
  const [page, G] = state("Overview"),
    [modal, M] = state(null),
    [range, T] = state("3M"),
    [filter, B] = state("All"),
    [search, Q] = state(""),
    [hidden, Y] = state(false),
    [busy, W] = state(false),
    [msg, A] = state(""),
    [offline, O] = state(""),
    [plan, J] = state([500, 6, 10]);
  const latest = useRef(record),
    timer = useRef(),
    refreshing = useRef(false);
  const activeLock = useRef(lock);
  activeLock.current = lock;
  latest.current = record;
  function update(
    patch,
    q = latest.current.quotes,
    secret = activeLock.current,
  ) {
    const next = { d: { ...latest.current.d, ...patch }, quotes: q };
    activeLock.current = secret;
    latest.current = next;
    save(next, secret);
  }
  function toast(s) {
    clearTimeout(timer.current);
    A(s);
    timer.current = setTimeout(() => A(""), 4500);
  }
  function go(p) {
    G(p);
    M(null);
    Q("");
    B("All");
    window.scrollTo(0, 0);
  }
  useEffect(() => {
    const sub = App.addListener("backButton", () => back());
    return () => {
      sub.then((s) => s.remove());
    };
  }, [modal, page]);
  const units = Object.keys(rates.rates).sort();
  const today = date();
  const fmt = (v, c = base) =>
    hidden
      ? "••••"
      : c === "PKR"
        ? v.toLocaleString("en-US", { maximumFractionDigits: 2 }) + " Rs"
        : v.toLocaleString("en-US", {
            style: "currency",
            currency: c,
            maximumFractionDigits: Math.abs(v) < 1 ? 6 : 2,
          });
  const val = (x, day = today) =>
    value(x, day, demo ? {} : quotes, rates.rates, base);
  const total = (a, day = today) =>
    sum(a.map((x) => val(x, day) * (x.debt ? -1 : 1)));
  const pos = (x) => position(x, today, demo ? {} : quotes);
  const assets = items.filter((x) => !x.debt),
    debts = items.filter((x) => x.debt),
    owned = total(assets),
    owed = Math.abs(total(debts)),
    net = owned - owed;
  const cats = unique([
    ...categories,
    "Bank Accounts",
    "Global Stocks",
    "Savings Accounts",
    ...items.map((x) => x.cat),
  ]);
  const tint = (c) =>
    d.palette[c] || colors[Math.max(0, cats.indexOf(c)) % colors.length];
  const symbols = unique([
    ...watch,
    ...items.map((x) => x.sym).filter(Boolean),
  ]);
  async function refresh() {
    if (refreshing.current || !latest.current.d.auto) return;
    refreshing.current = true;
    W(true);
    let failed = [],
      fresh = {};
    try {
      if (Date.now() / 1000 >= rates.time_next_update_unix)
        try {
          const next = await fx();
          if (!units.every((u) => next.rates[u] > 0)) throw Error();
          localStorage.setItem("rates", JSON.stringify(next));
          F(next);
        } catch {
          failed.push("FX");
        }
      const pending = [...symbols];
      await Promise.all(
        Array.from({ length: 3 }, async () => {
          while (pending.length) {
            const s = pending.shift();
            try {
              const q = await quote(s);
              if (
                items.some(
                  (x) =>
                    x.sym === s &&
                    (x.cur !== q.cur ||
                      (x.exchange === "XNGS" && q.code !== "NMS")),
                )
              )
                throw Error();
              fresh[s] = q;
            } catch {
              failed.push(s);
            }
          }
        }),
      );
      const current = latest.current;
      if (current.d.demo !== demo || !current.d.auto) return;
      const alerts = { ...current.d.alerts };
      for (const [s, a] of Object.entries(alerts)) {
        if (
          fresh[s] &&
          a.target > 0 &&
          !a.hit &&
          (a.above ? fresh[s].p >= a.target : fresh[s].p <= a.target)
        ) {
          alerts[s] = { ...a, hit: true };
          toast(s + " reached your price alert");
          notify(s + " reached your price alert").catch(() => {});
        }
      }
      update({ alerts, checked: Date.now() }, { ...current.quotes, ...fresh });
      O(
        failed.length
          ? "Couldn’t refresh " + failed.join(", ") + ". Using saved values."
          : "",
      );
    } finally {
      refreshing.current = false;
      W(false);
    }
  }
  useEffect(() => {
    if (!d.auto || (demo && page !== "Markets")) return;
    refresh();
    const interval = setInterval(() => {
      if (!document.hidden) refresh();
    }, 900000);
    const resume = () => {
      if (
        !document.hidden &&
        Date.now() - (latest.current.d.checked || 0) > 900000
      )
        refresh();
    };
    document.addEventListener("visibilitychange", resume);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [symbols.join(","), d.auto, demo, demo && page === "Markets"]);
  const history = (a) => {
    const earliest = a.map((x) => x.log[0].day).sort()[0] || today;
    const days = Math.max(
      0,
      Math.min(
        periods[range],
        Math.round((Date.parse(today) - Date.parse(earliest)) / 86400000),
      ),
    );
    const n = Math.max(0, Math.min(days, 365));
    return Array.from({ length: n + 1 }, (_, i) => {
      const day = date(n ? Math.round(days * (1 - i / n)) : 0);
      return { day, v: total(a, day) };
    });
  };
  const trend = history(items);
  const rel = (v) => (
    <span className={v < 0 ? "neg" : "pos"}>
      {v < 0 ? <ArrowDownRight /> : <ArrowUpRight />}
      {fmt(Math.abs(v))}
    </span>
  );

  const pinned = d.pinnedCats ?? unique(assets.map((i) => i.cat)).slice(0, 2);
  const groups = unique(items.map((i) => i.cat));
  const byCat = (c) => items.filter((i) => i.cat === c);
  const colorFor = (i) =>
    i.color || colors[(d.items.indexOf(i) + 2) % colors.length];
  const bar = (a) => (
    <div className="strip">
      {a
        .filter((i) => val(i) > 0)
        .map((i) => (
          <span key={i.id} style={{ flex: val(i), background: colorFor(i) }} />
        ))}
    </div>
  );
  const change = (a) => {
    const before = total(a, date(1)),
      diff = total(a) - before;
    return (
      <span className={"badge " + (diff < 0 ? "neg" : diff > 0 ? "pos" : "")}>
        {before ? pct((diff / Math.abs(before)) * 100) : diff ? "New" : "0.00%"}
      </span>
    );
  };
  function row(i) {
    const a = pos(i);
    return (
      <button
        className="entry"
        key={i.id}
        onClick={() => open({ kind: "detail", id: i.id })}
      >
        <i style={{ background: colorFor(i) }}>
          {i.sym?.slice(0, 4) ||
            i.name
              .split(/\s+/)
              .map((w) => w[0])
              .join("")
              .slice(0, 2)
              .toUpperCase()}
        </i>
        <div className="grow">
          {i.name}
          <small>
            {modal?.kind === "group" &&
            selected.includes(i) &&
            total(selected) !== 0
              ? ((100 * total([i])) / total(selected)).toFixed(1) +
                "% of " +
                i.cat
              : i.sym
                ? i.sym + " · " + (hidden ? "••" : a.q) + " units"
                : i.cat + " · " + i.cur}
          </small>
        </div>
        <div className="right">
          {fmt(total([i]))}
          <small>
            {i.archived
              ? "Archived"
              : i.sym && a.cost
                ? pct(100 * (a.p / a.cost - 1))
                : change([i])}
          </small>
        </div>
      </button>
    );
  }
  function category(c) {
    const a = byCat(c);
    return (
      <button
        className="card"
        key={c}
        onClick={() => open({ kind: "group", cat: c })}
      >
        <div className="row">
          <strong style={{ color: tint(c) }}>{c}</strong>
          <small>
            {a.length} {a.length === 1 ? "item" : "items"}
          </small>
        </div>
        <div className="row">
          <h2>{fmt(total(a))}</h2>
          {change(a)}
        </div>
        {bar(a)}
      </button>
    );
  }
  const empty = (
    <section>
      <h2>Start your ledger</h2>
      <p>Add a balance or import your existing accounts.</p>
      <button onClick={() => open({ kind: "choose" })}>Add balance</button>
      <button onClick={() => open({ kind: "import" })}>Import data</button>
    </section>
  );
  const chart = (a, formatter = fmt, color = "#bb68fa") =>
    a.length < 2 ? (
      <p>
        First balance recorded · {a[0].day}. A trend will appear with more
        history.
      </p>
    ) : (
      <>
        <Chart data={a} fmt={formatter} color={color} />
        <div className="row">
          <small>{a[0].day}</small>
          <small>{last(a).day}</small>
        </div>
        <Tabs list={Object.keys(periods)} active={range} on={T} />
      </>
    );

  const gain = sum(
    assets
      .filter((x) => x.sym && pos(x).cost && pos(x).p)
      .map((x) => val(x) * (1 - pos(x).cost / pos(x).p)),
  );
  const fav = items.filter((x) => x.pin);
  const list =
    filter === "Assets"
      ? assets
      : filter === "Debts"
        ? debts
        : filter === "Investments"
          ? assets.filter((x) => x.sym || x.investment)
          : items;
  const market = (s) => {
    const r = quotes[s];
    return (
      <button
        key={s}
        className="entry"
        onClick={() => open({ kind: "quote", s })}
      >
        <div className="grow">
          {s} {alerts[s] && <Bell size={14} />}
          <small>{r?.name || "No saved quote"}</small>
        </div>
        {r && (
          <>
            <Chart
              data={r.points.slice(-30).map((x) => ({ ...x, v: x.p }))}
              mini
              color={r.change >= 0 ? "#0eb38b" : "#ed637c"}
            />
            <div className="right">
              {fmt(r.p, r.cur)}
              <small className={r.change >= 0 ? "pos" : "neg"}>
                {pct(r.change)}
              </small>
            </div>
          </>
        )}
      </button>
    );
  };
  const x = d.items.find((x) => x.id === modal?.id),
    s = modal?.s,
    r = quotes[s];

  const selected = x
    ? [x]
    : modal?.cat
      ? byCat(modal.cat)
      : modal?.currency
        ? items.filter((i) => i.cur === modal.currency)
        : items;
  const projection = forecast(total(selected), ...plan);
  const reset = () => {
    if (!confirm("Clear the sample portfolio and start your own ledger?"))
      return false;
    update(
      { ...initial(false), pinnedCats: [], base, auto: d.auto, checked: 0 },
      {},
    );
    go("Overview");
    return true;
  };
  const remove = () => {
    if (confirm("Delete this item and all its records?")) {
      update({ items: d.items.filter((i) => i !== x) });
      M(null);
    }
  };
  const exportCSV = () =>
    download("ledger.csv", csvExport(d.items)).catch(() =>
      toast("Could not share CSV"),
    );
  async function preview(file, source) {
    if (!file) return;
    try {
      const contents = await file.text();
      const result =
        source === "Sumio"
          ? sumioImport(JSON.parse(contents), rates.rates)
          : csvImport(contents, base, rates.rates);
      open({ kind: "preview", source, ...result });
    } catch (e) {
      toast(
        e instanceof SyntaxError
          ? "Invalid JSON file"
          : e.message || "Could not read this file",
      );
    }
  }
  function applyImport(merge) {
    const next = merge
      ? mergeLedger(d, modal.d)
      : { ...modal.d, auto: d.auto, profile: d.profile };
    if (
      !merge &&
      !demo &&
      d.items.length &&
      !confirm(
        "Replace all balances and settings from your ledger? Export a backup first.",
      )
    )
      return;
    const imported = { d: next, quotes: merge ? quotes : {} };
    latest.current = imported;
    save(imported, activeLock.current);
    go("Overview");
    toast("Import complete");
  }
  function pick(feed) {
    if (modal.watchOnly) {
      const demoReset = demo && reset();
      if (demo && !demoReset) return;
      update(
        { watch: unique([...latest.current.d.watch, feed.sym]) },
        { ...latest.current.quotes, [feed.sym]: feed },
      );
      G("Markets");
      M({ kind: "quote", s: feed.sym });
      return;
    }
    const existing =
      !demo && items.find((i) => i.sym === feed.sym && i.cur === feed.cur);
    open({ kind: "edit", feed, id: existing?.id });
  }
  function done(item, feed) {
    if (demo && !x && !reset()) return;
    const current = latest.current;
    const records = x
      ? current.d.items.map((i) => (i.id === x.id ? item : i))
      : [item, ...current.d.items];
    const extra =
      !x && !current.d.items.some((i) => i.cat === item.cat)
        ? { pinnedCats: unique([...(current.d.pinnedCats || []), item.cat]) }
        : {};
    update(
      { items: records, ...extra },
      feed ? { ...current.quotes, [feed.sym]: feed } : current.quotes,
    );
    M(null);
    toast("Balance saved");
  }
  function planControls() {
    return (
      <>
        {" "}
        <h2>Projection</h2>
        <small>Estimated net worth after {plan[2]} years</small>
        <h1>{fmt(last(projection).v)}</h1>
        <Chart data={projection} fmt={fmt} />
        {["Monthly savings · " + base, "Annual return (%)", "Years"].map(
          (label, i) => (
            <label key={label}>
              {label} · {plan[i]}
              <input
                type="range"
                min={[0, -10, 1][i]}
                max={[base === "PKR" ? 500000 : 10000, 25, 50][i]}
                step={i ? 1 : 50}
                value={plan[i]}
                onChange={(e) =>
                  J(plan.map((v, j) => (j === i ? +e.target.value : v)))
                }
              />
            </label>
          ),
        )}
        <small>
          Illustration only. Applies monthly compounding to net worth, excluding
          taxes and inflation.
        </small>
      </>
    );
  }
  async function restore(file) {
    if (!file) return;
    try {
      let data = JSON.parse(await file.text());
      if (data.cipher)
        data = (await unlock(data, prompt("Backup passphrase")))[0];
      if (!valid(data.d, rates.rates)) throw Error();
      const q = Object.fromEntries(
        Object.entries(data.quotes || {}).filter(
          ([k, v]) =>
            typeof v.name === "string" &&
            units.includes(v.cur) &&
            v.points?.length > 0 &&
            Number.isFinite(v.p) &&
            Number.isFinite(v.change) &&
            Array.isArray(v.points) &&
            v.points.every(
              (a) => typeof a.day === "string" && Number.isFinite(a.p),
            ),
        ),
      );
      if (confirm("Replace your ledger with this backup?")) {
        latest.current = { d: data.d, quotes: q };
        save(latest.current);
        go("Overview");
      }
    } catch {
      toast("Invalid backup or passphrase");
    }
  }
  return (
    <main>
      <header>
        {!["Overview", "Explore"].includes(page) && (
          <button aria-label="Back" onClick={back}>
            <ChevronLeft />
          </button>
        )}
        <h1>
          {page === "Overview"
            ? "Summary"
            : page === "Settings"
              ? "Profile"
              : page}
        </h1>
        <button aria-label="Hide balances" onClick={() => Y(!hidden)}>
          {hidden ? <EyeOff /> : <Eye />}
        </button>
        <button
          aria-label="Profile"
          className="avatar"
          onClick={() => go("Settings")}
        >
          {d.profile?.[0]?.toUpperCase() || <UserRound />}
        </button>
      </header>
      <Updates settings={page === "Settings"} />
      {demo && (
        <div className="demo">
          Sample portfolio
          <button onClick={reset}>
            Start fresh <ChevronRight />
          </button>
        </div>
      )}
      {offline && <small>{offline}</small>}
      {page === "Overview" && (
        <>
          <div className="row">
            <h2>Favorites</h2>
            <button onClick={() => open({ kind: "favorites" })}>Edit</button>
          </div>
          <button
            className="card worth"
            onClick={() => open({ kind: "worth" })}
          >
            {trend.length > 1 && (
              <div className="spark">
                <Chart data={trend} mini color="#c26cff" />
              </div>
            )}
            <strong>Net worth</strong>
            <h1>{fmt(net)}</h1>
            <div className="sub">{change(items)} today</div>
          </button>
          {pinned.filter((c) => groups.includes(c)).map(category)}
          {fav.map((i) => (
            <section key={i.id}>{row(i)}</section>
          ))}
          {d.metrics.map((m, index) => (
            <button
              key={index}
              className="card"
              onClick={() => open({ kind: "metric", index })}
            >
              {m.name}
              <h2>{fmt(total(items.filter((i) => m.ids.includes(i.id))))}</h2>
            </button>
          ))}
          {!items.length && empty}
          <section>
            <button className="entry" onClick={() => go("Portfolio")}>
              <Wallet />
              Assets & liabilities
              <ChevronRight />
            </button>
            <button className="entry" onClick={() => go("Markets")}>
              <TrendingUp />
              Watchlist
              <ChevronRight />
            </button>
            <button className="entry" onClick={() => open({ kind: "import" })}>
              <FileInput /> Import data
              <ChevronRight />
            </button>
          </section>
        </>
      )}
      {page === "Explore" && (
        <>
          <section>
            <button className="entry" onClick={() => go("Portfolio")}>
              <Wallet />
              All accounts
              <ChevronRight />
            </button>
            <button className="entry" onClick={() => go("Markets")}>
              <TrendingUp />
              Markets & alerts
              <ChevronRight />
            </button>
            <button className="entry" onClick={() => open({ kind: "plan" })}>
              <ChartNoAxesCombined />
              Projections
              <ChevronRight />
            </button>
            <button className="entry" onClick={() => open({ kind: "metric" })}>
              <SlidersHorizontal />
              Custom indicator
              <ChevronRight />
            </button>
          </section>
          <Tabs
            list={["Categories", "Currencies"]}
            active={groupBy}
            on={setGroupBy}
          />
          {groupBy === "Categories"
            ? groups.map(category)
            : unique(items.map((i) => i.cur)).map((c) => {
                const group = items.filter((i) => i.cur === c);
                return (
                  <button
                    className="card"
                    key={c}
                    onClick={() => open({ kind: "group", currency: c })}
                  >
                    <strong>
                      {c} · {currencyName(c)}
                    </strong>
                    <h2>{fmt(total(group))}</h2>
                    {bar(group)}
                  </button>
                );
              })}
          {!items.length && empty}
          {archived.length > 0 && (
            <>
              <h2>Archived</h2>
              <section>{archived.map(row)}</section>
            </>
          )}
        </>
      )}
      {page === "Portfolio" && (
        <>
          <Tabs
            list={["All", "Assets", "Debts", "Investments"]}
            active={filter}
            on={B}
          />
          <section>
            <small>{filter === "All" ? "Net worth" : filter}</small>
            <h2>{fmt(total(list))}</h2>
            {filter === "Investments" && (
              <>Unrealized gain · known costs {rel(gain)}</>
            )}
            <input
              type="search"
              placeholder="Find by name, ticker or category"
              value={search}
              onChange={(e) => Q(e.target.value)}
            />
            {list
              .filter((y) =>
                (y.name + y.sym + y.cat)
                  .toLowerCase()
                  .includes(search.toLowerCase()),
              )
              .map(row)}
          </section>
          {!items.length && empty}
          <section>
            <h2>Financial snapshot</h2>
            <p>
              Debt to assets ·{" "}
              {owned ? ((owed / owned) * 100).toFixed(1) + "%" : "—"}
            </p>
            <p>
              Cash reserves ·{" "}
              {fmt(total(assets.filter((y) => y.cat === "Cash")))}
            </p>
            <button onClick={() => M({ kind: "plan" })}>
              Explore projections <ChevronRight />
            </button>
          </section>
        </>
      )}
      {page === "Markets" && (
        <>
          <div className="row">
            <strong>Market prices</strong>
            <button disabled={busy || !d.auto} onClick={refresh}>
              <RefreshCw className={busy ? "spin" : ""} /> Refresh
            </button>
          </div>
          <section>
            <div className="row">
              <h2>Watchlist</h2>
              <button onClick={() => open({ kind: "find", watchOnly: true })}>
                <Search /> Find
              </button>
            </div>
            {symbols.map(market)}
            {!symbols.length && (
              <p>Watch stocks, ETFs, crypto or metals by ticker.</p>
            )}
          </section>
          <section>
            <h2>Price alerts</h2>
            {!Object.keys(alerts).length && (
              <p>Open a ticker to set an alert.</p>
            )}
            {Object.entries(alerts).map(([k, a]) => (
              <button
                key={k}
                className="entry"
                onClick={() => M({ kind: "quote", s: k })}
              >
                {k} {a.above ? "≥" : "≤"} {a.target}
                <b>{a.hit ? "Reached" : "Watching"}</b>
              </button>
            ))}
          </section>
          <small>
            Yahoo Finance · Quotes may be delayed. Alerts check on refresh while
            the app is open. Tap a symbol for its quote time.
          </small>
        </>
      )}

      {page === "Settings" && (
        <>
          <section>
            <div className="profile">
              <div className="avatar">
                {d.profile?.[0]?.toUpperCase() || <UserRound />}
              </div>
              <button
                onClick={() => {
                  const name = prompt("Your display name", d.profile || "");
                  if (name != null) update({ profile: name.trim() });
                }}
              >
                {d.profile || "Set your name"} <PenLine />
              </button>
              <small>Local profile · This device</small>
            </div>
            <button className="entry" onClick={() => go("Markets")}>
              <Bell />
              Price alerts
              <ChevronRight />
            </button>
          </section>
          <h2>Import & export</h2>
          <section>
            <button className="entry" onClick={() => open({ kind: "import" })}>
              <FileInput />
              Import from Sumio or CSV
              <ChevronRight />
            </button>
            <button
              className="entry"
              onClick={async () => {
                try {
                  await download(
                    "peng-ledger-" + today + ".json",
                    await seal(record, lock),
                  );
                } catch {
                  toast("Export failed");
                }
              }}
            >
              Export backup · {lock ? "encrypted" : "plain JSON"}
              <ChevronRight />
            </button>
            <label className="entry">
              Restore backup
              <input
                type="file"
                hidden
                onChange={(e) => restore(e.target.files[0])}
              />
              <ChevronRight />
            </label>
            <button className="entry" onClick={exportCSV}>
              Export history as CSV <ChevronRight />
            </button>
            <p>
              Stored only on this device. Export before uninstalling. Shared
              files may remain in the app cache.
            </p>
          </section>

          <h2>Preferences</h2>
          <section>
            <div className="caption">Display currency</div>
            <Currency
              units={units}
              value={base}
              onChange={(v) => update({ base: v })}
            />
            <label className="entry">
              Automatic prices & FX
              <input
                type="checkbox"
                checked={d.auto}
                onChange={() => update({ auto: !d.auto })}
              />
            </label>
            <p>
              Prices refresh every 15 minutes while open. Yahoo Finance receives
              search terms and ticker symbols. FX uses daily USD rates,
              including for historical charts.
            </p>
            <small>
              Rates by{" "}
              <a href="https://www.exchangerate-api.com">ExchangeRate-API</a> ·{" "}
              {rates.time_last_update_utc.slice(0, 16)}
            </small>
          </section>
          <section>
            <h2>Privacy & data</h2>
            <button className="entry" onClick={() => M({ kind: "lock" })}>
              <ShieldCheck />
              {lock ? "Change or remove passphrase" : "Set passphrase"}
            </button>
            {lock && (
              <button className="entry" onClick={close}>
                <LockKeyhole />
                Lock now
              </button>
            )}
          </section>
          <details>
            <summary>Category colors</summary>
            {cats.map((c) => (
              <label className="entry" key={c}>
                {c}
                <input
                  type="color"
                  value={tint(c)}
                  onChange={(e) =>
                    update({ palette: { ...d.palette, [c]: e.target.value } })
                  }
                />
              </label>
            ))}
          </details>
        </>
      )}
      <nav>
        <button
          className={page === "Overview" ? "current" : ""}
          onClick={() => go("Overview")}
        >
          <Notebook />
          Summary
        </button>
        <button
          className="plus"
          aria-label="Add"
          onClick={() => open({ kind: "choose" })}
        >
          <Plus />
        </button>
        <button
          className={
            ["Explore", "Portfolio", "Markets"].includes(page) ? "current" : ""
          }
          onClick={() => go("Explore")}
        >
          <Compass />
          Explore
        </button>
      </nav>
      {modal && (
        <div className="shade">
          <article key={modal.kind}>
            <div className="top">
              <button aria-label="Back" onClick={back}>
                <ChevronLeft />
                {modal.previous ? "Back" : "Close"}
              </button>
              {modal.previous && (
                <button onClick={() => M(null)}>Cancel</button>
              )}
            </div>
            {modal.kind === "choose" && (
              <Choose open={open} importFile={() => open({ kind: "import" })} />
            )}
            {modal.kind === "find" && (
              <Finder
                filter={modal.filter}
                items={demo ? [] : items}
                quotes={quotes}
                units={units}
                pick={pick}
              />
            )}
            {modal.kind === "edit" && (
              <Editor {...{ x, modal, cats, units, base, done, toast }} />
            )}
            {modal.kind === "import" && (
              <>
                <h2>Import data</h2>
                <section>
                  {["Sumio", "CSV"].map((source) => (
                    <label key={source} className="entry">
                      <FileInput />
                      <div className="grow">
                        {source === "Sumio" ? "Sumio JSON" : "Peng Ledger CSV"}
                        <small>
                          {source === "Sumio"
                            ? "Import accounts, favorites and history"
                            : "Use a previous CSV export"}
                        </small>
                      </div>
                      <input
                        hidden
                        type="file"
                        onChange={(e) => {
                          preview(e.target.files[0], source);
                          e.target.value = "";
                        }}
                      />
                      <ChevronRight />
                    </label>
                  ))}
                  <label className="entry">
                    <Archive />
                    Restore Peng Ledger backup
                    <input
                      hidden
                      type="file"
                      onChange={(e) => {
                        restore(e.target.files[0]);
                        e.target.value = "";
                      }}
                    />
                    <ChevronRight />
                  </label>
                </section>
                <p>
                  Files are read on your device. You can review the import
                  before saving.
                </p>
              </>
            )}
            {modal.kind === "preview" && (
              <>
                <h2>Review {modal.source} import</h2>
                <p>
                  {modal.d.base} · {modal.d.items.length} items ·{" "}
                  {sum(modal.d.items.map((i) => i.log.length))} records
                </p>
                <section>
                  {modal.d.items.map((i) => (
                    <div key={i.id} className="entry">
                      <div className="grow">
                        {i.name}
                        <small>
                          {i.archived ? "Archived · " : ""}
                          {i.cat} {i.sym}
                        </small>
                      </div>
                      {fmt(last(i.log).p * last(i.log).q, i.cur)}
                    </div>
                  ))}
                </section>
                {modal.warnings.map((w) => (
                  <p key={w}>{w}</p>
                ))}
                <p>
                  Converted totals may change with current prices and exchange
                  rates. Archived items are excluded.
                </p>
                {!demo && d.items.length > 0 && (
                  <>
                    <button
                      className="primary"
                      onClick={() => applyImport(true)}
                    >
                      Add new items only
                    </button>
                    <small>
                      Existing IDs are skipped. Your display currency stays the
                      same.
                    </small>
                  </>
                )}
                <button
                  className={demo || !d.items.length ? "primary" : "neg"}
                  onClick={() => applyImport(false)}
                >
                  {demo
                    ? "Replace samples and import"
                    : d.items.length
                      ? "Replace current ledger"
                      : "Import balances"}
                </button>
              </>
            )}
            {modal.kind === "favorites" && (
              <>
                <h2>Edit favorites</h2>
                <h4>Categories</h4>
                <section>
                  {groups.map((c) => (
                    <button
                      key={c}
                      className="entry"
                      onClick={() =>
                        update({
                          pinnedCats: pinned.includes(c)
                            ? pinned.filter((v) => v !== c)
                            : [...pinned, c],
                        })
                      }
                    >
                      {c}
                      <Star fill={pinned.includes(c) ? "#ffbb43" : "none"} />
                    </button>
                  ))}
                </section>
                <h4>Accounts</h4>
                <section>
                  {items.map((i) => (
                    <button
                      key={i.id}
                      className="entry"
                      onClick={() =>
                        update({
                          items: d.items.map((y) =>
                            y === i ? { ...i, pin: !i.pin } : y,
                          ),
                        })
                      }
                    >
                      {i.name}
                      <Star fill={i.pin ? "#ffbb43" : "none"} />
                    </button>
                  ))}
                </section>
                <button onClick={() => open({ kind: "metric" })}>
                  Create custom indicator
                </button>
              </>
            )}
            {["worth", "group", "detail"].includes(modal.kind) && (
              <>
                <div className="center">
                  <h2>
                    {x?.name ||
                      modal.cat ||
                      (modal.currency
                        ? currencyName(modal.currency)
                        : "Net worth")}
                  </h2>
                  <h1>{fmt(total(selected))}</h1>
                  {change(selected)}
                  <small>Since yesterday</small>
                </div>
                {!x && (
                  <Tabs
                    list={["History", "Projection"]}
                    active={mode}
                    on={setMode}
                  />
                )}
                {mode === "History" ? (
                  chart(
                    history(selected),
                    fmt,
                    x?.color ||
                      (modal.cat || x?.cat
                        ? tint(modal.cat || x?.cat)
                        : "#be6ff7"),
                  )
                ) : (
                  <>{planControls()}</>
                )}
                {modal.kind === "worth" && (
                  <>
                    <h2>Assets vs liabilities</h2>
                    <section>
                      <div className="strip big">
                        <span style={{ flex: owned, background: "#24c5d3" }} />
                        <span style={{ flex: owed, background: "#fc7294" }} />
                      </div>
                      <div className="row">
                        Assets<b>{fmt(owned)}</b>
                      </div>
                      <div className="row">
                        Liabilities<b>{fmt(owed)}</b>
                      </div>
                    </section>
                    {groups.map(category)}
                  </>
                )}
                {(modal.cat || modal.currency) && (
                  <>
                    <h2>Allocation</h2>
                    <section>
                      {bar(selected)}
                      {selected.map(row)}
                    </section>
                    {!modal.currency && (
                      <button onClick={() => open({ kind: "favorites" })}>
                        Edit favorites
                      </button>
                    )}
                  </>
                )}
                {x && (
                  <>
                    {x.sym && (
                      <button
                        className="entry"
                        onClick={() => open({ kind: "quote", s: x.sym })}
                      >
                        <TrendingUp />
                        {x.sym} · {hidden ? "••" : pos(x).q} units
                        <ChevronRight />
                      </button>
                    )}
                    <section>
                      <button
                        className="entry"
                        onClick={() => open({ kind: "records", id: x.id })}
                      >
                        <History />
                        History & updates
                        <ChevronRight />
                      </button>
                      <div className="entry">
                        Category<b>{x.cat}</b>
                      </div>
                      <div className="entry">
                        Native value<b>{fmt(pos(x).q * pos(x).p, x.cur)}</b>
                      </div>
                      <button
                        className="entry"
                        onClick={() =>
                          update({
                            items: d.items.map((y) =>
                              y === x ? { ...x, pin: !x.pin } : y,
                            ),
                          })
                        }
                      >
                        {x.pin ? "Remove from favorites" : "Add to favorites"}
                        <Star />
                      </button>
                    </section>
                    <button
                      className="primary"
                      onClick={() => open({ kind: "edit", id: x.id })}
                    >
                      Update balance
                    </button>
                    <div className="row">
                      <button
                        onClick={() => {
                          update({
                            items: d.items.map((y) =>
                              y === x ? { ...x, archived: !x.archived } : y,
                            ),
                          });
                          M(null);
                        }}
                      >
                        {x.archived ? "Restore from archive" : "Archive"}
                      </button>
                      <button className="neg" onClick={remove}>
                        <Trash2 />
                        Delete item
                      </button>
                    </div>
                  </>
                )}
              </>
            )}
            {modal.kind === "records" && x && (
              <>
                <div className="row">
                  <h2>Records</h2>
                  <button onClick={() => open({ kind: "edit", id: x.id })}>
                    <Plus />
                    Add record
                  </button>
                </div>
                <Tabs
                  list={["History", "Future"]}
                  active={future}
                  on={setFuture}
                />
                <p>Tap a record to edit it.</p>
                <section>
                  {[...x.log]
                    .reverse()
                    .filter((a) => a.day > today === (future === "Future"))
                    .map((a) => (
                      <div className="entry" key={a.day}>
                        <button
                          className="grow row"
                          onClick={() =>
                            open({ kind: "edit", id: x.id, record: a })
                          }
                        >
                          {x.investment || x.sym
                            ? (hidden ? "••" : a.q) + " units"
                            : fmt(a.p, x.cur)}{" "}
                          <small>{a.day}</small>
                        </button>
                        {x.log.length > 1 && (
                          <button
                            aria-label="Delete record"
                            onClick={() => {
                              if (confirm("Delete this record?"))
                                update({
                                  items: d.items.map((i) =>
                                    i === x
                                      ? {
                                          ...x,
                                          log: x.log.filter((v) => v !== a),
                                        }
                                      : i,
                                  ),
                                });
                            }}
                          >
                            <X />
                          </button>
                        )}
                      </div>
                    ))}
                  {!x.log.some(
                    (a) => a.day > today === (future === "Future"),
                  ) && <p>No records yet.</p>}
                </section>
              </>
            )}
            {modal.kind === "metric" && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const data = new FormData(e.target),
                    metrics = [...d.metrics];
                  metrics[modal.index ?? metrics.length] = {
                    name: data.get("name"),
                    ids: data.getAll("id"),
                  };
                  update({ metrics });
                  M(null);
                }}
              >
                <h2>Custom indicator</h2>
                <Field
                  label="Name"
                  name="name"
                  placeholder="Liquid net worth"
                  defaultValue={d.metrics[modal.index]?.name}
                />
                <p>Selected debts subtract from the total.</p>
                {items.map((y) => (
                  <label key={y.id} className="entry">
                    {y.name}
                    <input
                      type="checkbox"
                      name="id"
                      value={y.id}
                      defaultChecked={d.metrics[modal.index]?.ids.includes(
                        y.id,
                      )}
                    />
                  </label>
                ))}
                <button className="primary">Save indicator</button>
                {modal.index != null && (
                  <button
                    type="button"
                    onClick={() => {
                      update({
                        metrics: d.metrics.filter((_, i) => i !== modal.index),
                      });
                      M(null);
                    }}
                  >
                    Remove
                  </button>
                )}
              </form>
            )}
            {modal.kind === "plan" && planControls()}{" "}
            {modal.kind === "quote" && (
              <>
                <h2>{s}</h2>
                {!r && <p>No quote available. Refresh prices in Markets.</p>}
                {r && (
                  <>
                    <small>{r.name}</small>
                    <h1>{fmt(r.p, r.cur)}</h1>
                    <span>
                      {pct(r.change)} · {new Date(r.time).toLocaleString()}
                    </span>
                    {chart(
                      r.points
                        .filter(
                          (a) =>
                            range === "All" ||
                            a.day >= date(periods[range]) ||
                            a === last(r.points),
                        )
                        .map((a) => ({ ...a, v: a.p })),
                      (v) => fmt(v, r.cur),
                    )}
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const target = +e.target.price.value;
                        update({
                          watch: unique([...watch, s]),
                          alerts: {
                            ...alerts,
                            [s]: { target, above: target >= r.p, hit: false },
                          },
                        });
                        M(null);
                        toast(
                          (await permission())
                            ? "Alert saved"
                            : "In-app alert saved",
                        );
                      }}
                    >
                      <Field
                        label={"Alert price · " + r.cur}
                        name="price"
                        type="number"
                        min="0.00000001"
                        step="any"
                        defaultValue={alerts[s]?.target}
                      />
                      <button className="primary">
                        <Bell /> Set price alert
                      </button>
                    </form>
                    <button
                      className="entry"
                      onClick={() => pick({ ...r, sym: s })}
                    >
                      Add holding <Plus />
                    </button>
                  </>
                )}
                {watch.includes(s) && (
                  <button
                    className="entry"
                    onClick={() => {
                      const a = { ...alerts };
                      delete a[s];
                      update({
                        watch: watch.filter((k) => k !== s),
                        alerts: a,
                      });
                      M(null);
                    }}
                  >
                    Remove watch & alert
                  </button>
                )}
              </>
            )}
            {modal.kind === "lock" && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const password = e.target.pass.value;
                  if (password !== e.target.repeatPass.value)
                    return toast("Passphrases differ");
                  const k = await derive(password);
                  update({}, latest.current.quotes, k);
                  M(null);
                }}
              >
                <h2>Protect your ledger</h2>
                <p>
                  Encrypt your saved data. Locks after one minute away. A lost
                  passphrase cannot be recovered.
                </p>
                <Field
                  type="password"
                  name="pass"
                  minLength={8}
                  label="New passphrase"
                />
                <Field
                  type="password"
                  name="repeatPass"
                  label="Confirm passphrase"
                />
                <button className="primary">Enable lock</button>
                {lock && (
                  <button
                    type="button"
                    onClick={() => {
                      update({}, quotes, null);
                      M(null);
                    }}
                  >
                    Remove lock
                  </button>
                )}
              </form>
            )}
          </article>
        </div>
      )}
      {msg && <div className="toast">{msg}</div>}
    </main>
  );
}
createRoot(document.getElementById("root")).render(<Vault />);
