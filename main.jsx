import React, { useState as state, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { App } from "@capacitor/app";
import {
  LayoutGrid,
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
import Chart from "./chart";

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
const ticker = (s) => s.trim().toUpperCase();
const pct = (v) => (v > 0 ? "+" : "") + v.toFixed(2) + "%";
const pages = ["Overview", "Portfolio", "Markets", "Settings"];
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
    { items, base, watch, alerts, demo } = d;
  const [rates, F] = state(
    () => JSON.parse(localStorage.getItem("rates") || "null") || seed,
  );
  const [page, G] = state("Overview"),
    [modal, M] = state(null),
    [range, T] = state("3M"),
    [filter, B] = state("All"),
    [group, H] = state("Category"),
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
    const sub = App.addListener("backButton", () =>
      modal ? M(null) : page !== "Overview" ? go("Overview") : App.exitApp(),
    );
    return () => {
      sub.then((s) => s.remove());
    };
  }, [modal, page]);
  const units = Object.keys(rates.rates).sort();
  const today = date();
  const fmt = (v, c = base) =>
    hidden
      ? "••••"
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
  const cats = unique([...categories, ...items.map((x) => x.cat)]);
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
              if (items.some((x) => x.sym === s && x.cur !== q.cur))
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
    const n = Math.min(days, 365);
    return Array.from({ length: n + 1 }, (_, i) => {
      const day = date(n ? Math.round(days * (1 - i / n)) : 0);
      return { day, v: total(a, day) };
    });
  };
  const trend = history(items),
    delta = net - trend[0].v;
  const rel = (v) => (
    <span className={v < 0 ? "neg" : "pos"}>
      {v < 0 ? <ArrowDownRight /> : <ArrowUpRight />}
      {fmt(Math.abs(v))}
    </span>
  );
  const currency = (v, on) => (
    <select
      aria-label="Currency"
      value={v}
      onChange={(e) => on(e.target.value)}
    >
      {units.map((u) => (
        <option key={u}>{u}</option>
      ))}
    </select>
  );
  function row(x) {
    const Icon =
      {
        Cash: Landmark,
        Property: Building2,
        Crypto: Bitcoin,
        Stocks: TrendingUp,
        Funds: Layers,
      }[x.cat] || (x.debt ? CreditCard : Wallet);
    const a = pos(x);
    return (
      <button
        className="entry"
        key={x.id}
        onClick={() => M({ kind: "detail", id: x.id })}
      >
        <i style={{ background: tint(x.cat) + "18", color: tint(x.cat) }}>
          <Icon />
        </i>
        <div className="grow">
          {x.name}
          <small>
            {x.sym
              ? x.sym + " · " + (hidden ? "••" : a.q) + " units"
              : x.cat + " · " + x.cur}
          </small>
        </div>
        <div className="right">
          {fmt(val(x) * (x.debt ? -1 : 1))}
          <small>
            {x.sym && a.cost
              ? pct(100 * (a.p / a.cost - 1))
              : x.debt
                ? "Liability"
                : "Asset"}
          </small>
        </div>
        <ChevronRight />
      </button>
    );
  }
  function allocation(list) {
    const field = group === "Category" ? "cat" : "cur";
    const all = Math.abs(total(list));
    const parts = unique(list.map((x) => x[field]))
      .map((c, i) => ({
        c,
        color: field === "cat" ? tint(c) : colors[i % colors.length],
        n: sum(list.filter((x) => x[field] === c).map((x) => val(x))),
      }))
      .filter((x) => x.n > 0)
      .sort((x, y) => y.n - x.n);
    let offset = 0;
    return (
      <section>
        <div className="row">
          <h2>Allocation</h2>
          <select value={group} onChange={(e) => H(e.target.value)}>
            <option>Category</option>
            <option>Currency</option>
          </select>
        </div>
        {all ? (
          <div className="split">
            <div
              className="ring"
              style={{
                background:
                  "conic-gradient(" +
                  parts
                    .map((x) => {
                      const start = offset;
                      offset += (360 * x.n) / all;
                      return (
                        x.color +
                        " " +
                        start +
                        "deg " +
                        Math.max(start, offset - 2) +
                        "deg, transparent 0 " +
                        offset +
                        "deg"
                      );
                    })
                    .join(",") +
                  ")",
              }}
            >
              <div>
                <ChartPie />
                <b>{parts.length}</b>
              </div>
            </div>
            <div className="grow">
              {parts.map((x) => (
                <button
                  className="legend"
                  key={x.c}
                  onClick={() =>
                    M({
                      kind: "group",
                      title: x.c,
                      ids: list
                        .filter((y) => y[field] === x.c)
                        .map((y) => y.id),
                    })
                  }
                >
                  <em style={{ background: x.color }} />
                  {x.c}
                  <b>{((100 * x.n) / all).toFixed(1)}%</b>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <small>Add a balance to see your allocation.</small>
        )}
      </section>
    );
  }
  const add = (type = "Asset", extra = {}) => {
    if (demo && !reset()) return;
    M({ kind: "edit", type, ...extra });
  };
  const empty = (
    <section>
      <h2>Start your ledger</h2>
      <p>
        Add cash, a market holding or a debt to start tracking your net worth.
      </p>
      <button className="primary" onClick={() => add()}>
        Add your first balance
      </button>
    </section>
  );
  const chart = (a, formatter = fmt) =>
    a.length < 2 ? (
      <p>
        First balance recorded · {a[0].day}. A trend will appear with more
        history.
      </p>
    ) : (
      <>
        <Chart data={a} fmt={formatter} />
        <div className="row">
          <small>{a[0].day}</small>
          <small>{last(a).day}</small>
        </div>
        <Tabs list={Object.keys(periods)} active={range} on={T} />
      </>
    );
  const projection = forecast(net, ...plan);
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
          ? assets.filter((x) => x.sym)
          : items;
  const market = (s) => {
    const r = quotes[s];
    return (
      <button key={s} className="entry" onClick={() => M({ kind: "quote", s })}>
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
  const x = items.find((x) => x.id === modal?.id),
    s = modal?.s,
    r = quotes[s];
  const reset = () => {
    if (confirm("Discard the sample portfolio and start your own ledger?")) {
      update({ ...initial(false), base, auto: d.auto, checked: 0 }, {});
      go("Overview");
      return true;
    }
  };
  const remove = () => {
    if (confirm("Delete this entry and all its history?")) {
      update({ items: items.filter((y) => y !== x) });
      M(null);
    }
  };
  function exportCSV() {
    const cell = (v) =>
      '"' +
      String(v)
        .replace(/^[=+@-]/, "'$&")
        .replaceAll('"', '""') +
      '"';
    download(
      "ledger.csv",
      [
        [
          "Name",
          "Category",
          "Type",
          "Symbol",
          "Currency",
          "Date",
          "Quantity",
          "Price",
          "Unit cost",
        ],
        ...items.flatMap((y) =>
          y.log.map((a) => [
            y.name,
            y.cat,
            y.debt ? "Debt" : "Asset",
            y.sym,
            y.cur,
            a.day,
            a.q,
            a.p,
            a.cost,
          ]),
        ),
      ]
        .map((line) => line.map(cell).join(","))
        .join("\r\n"),
    ).catch(() => toast("Could not share file"));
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
        <div className="brand">
          <i>
            <ChartNoAxesCombined />
          </i>
          Peng Ledger
        </div>
        <button aria-label="Hide balances" onClick={() => Y(!hidden)}>
          {hidden ? <EyeOff /> : <Eye />}
        </button>
        {currency(base, (v) => update({ base: v }))}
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
          <section className="hero">
            <div className="row">
              <strong>Net worth</strong>
              <button
                aria-label="Refresh"
                disabled={busy || !d.auto}
                onClick={refresh}
              >
                <RefreshCw className={busy ? "spin" : ""} />
              </button>
            </div>
            <h1>{fmt(net)}</h1>
            <div className="change">
              {rel(delta)}{" "}
              {trend[0].v !== 0 && pct((delta / Math.abs(trend[0].v)) * 100)}{" "}
              <small>· {range === "All" ? "all time" : range}</small>
            </div>
            {items.length > 0 && chart(trend)}
            <div className="totals">
              {["Assets", "Debts"].map((t, i) => (
                <button
                  key={t}
                  onClick={() => {
                    go("Portfolio");
                    B(t);
                  }}
                >
                  <small>
                    <em style={{ background: i ? "#ff8169" : "#1ec39a" }} />
                    {i ? "Liabilities" : t}
                  </small>
                  {fmt(i ? owed : owned)}
                </button>
              ))}
            </div>
          </section>
          {items.length ? allocation(assets) : empty}
          <section>
            <div className="row">
              <h2>Highlights</h2>
              <button onClick={() => M({ kind: "metric" })}>
                <SlidersHorizontal /> Customize
              </button>
            </div>
            {d.metrics.map((m, i) => (
              <button
                key={i}
                className="entry"
                onClick={() => M({ kind: "metric", index: i })}
              >
                <Star />
                {m.name}
                <b>{fmt(total(items.filter((y) => m.ids.includes(y.id))))}</b>
              </button>
            ))}
            {fav.map(row)}
            {!fav.length && !d.metrics.length && (
              <small>Star holdings or create custom totals.</small>
            )}
          </section>
          <section>
            <button className="row" onClick={() => M({ kind: "plan" })}>
              <TrendingUp /> Net worth projection <ChevronRight />
            </button>
          </section>
        </>
      )}
      {page === "Portfolio" && (
        <>
          <h1>Portfolio</h1>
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
          {!items.length ? empty : allocation(filter === "All" ? assets : list)}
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
            <h1>Markets</h1>
            <button disabled={busy || !d.auto} onClick={refresh}>
              <RefreshCw className={busy ? "spin" : ""} /> Refresh
            </button>
          </div>
          <section>
            <div className="row">
              <h2>Watchlist</h2>
              <button
                onClick={() => (!demo || reset()) && M({ kind: "watch" })}
              >
                <Plus /> Ticker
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
          <h1>Settings</h1>
          <section>
            <h2>Preferences</h2>
            <div className="row">
              Display currency {currency(base, (v) => update({ base: v }))}
            </div>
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
              ticker symbols. FX uses daily USD rates, including for historical
              charts.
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
              Share backup · {lock ? "encrypted" : "plain JSON"}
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
              Share history as plain CSV <ChevronRight />
            </button>
            <p>
              Stored only on this device. Export before uninstalling. Shared
              files may remain in the app cache.
            </p>
          </section>
          <section>
            <h2>Category colors</h2>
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
          </section>
        </>
      )}
      <nav>
        {pages.map((p, i) => {
          const Icon = [LayoutGrid, Wallet, ChartNoAxesCombined, Settings][i];
          return (
            <React.Fragment key={p}>
              {i === 2 && (
                <button className="plus" aria-label="Add" onClick={() => add()}>
                  <Plus />
                </button>
              )}
              <button
                className={page === p ? "current" : ""}
                onClick={() => go(p)}
              >
                <Icon />
                {p}
              </button>
            </React.Fragment>
          );
        })}
      </nav>
      {modal && (
        <div className="shade" onClick={() => M(null)}>
          <article key={modal.kind} onClick={(e) => e.stopPropagation()}>
            <button
              className="dismiss"
              aria-label="Close"
              onClick={() => M(null)}
            >
              <X />
            </button>
            {modal.kind === "edit" && (
              <Editor
                {...{
                  x,
                  modal,
                  cats,
                  base,
                  currency,
                  units,
                  auto: d.auto,
                  toast,
                  demo,
                }}
                done={(item, feed) => {
                  update(
                    {
                      items: x
                        ? items.map((y) => (y === x ? item : y))
                        : [item, ...items],
                    },
                    feed
                      ? { ...latest.current.quotes, [item.sym]: feed }
                      : latest.current.quotes,
                  );
                  M(null);
                  toast("Balance saved");
                }}
              />
            )}
            {modal.kind === "detail" && x && (
              <>
                <h2>{x.name}</h2>
                <small>
                  {x.cat} · {x.cur} {x.sym}
                </small>
                <h1>{fmt(total([x]))}</h1>
                {x.sym && (
                  <p>
                    {hidden ? "••" : pos(x).q} units × {fmt(pos(x).p, x.cur)}{" "}
                    {pos(x).cost > 0 &&
                      " · " + pct(100 * (pos(x).p / pos(x).cost - 1))}{" "}
                  </p>
                )}
                {chart(history([x]))}
                <div className="row">
                  <button
                    className="primary"
                    onClick={() => M({ kind: "edit", id: x.id })}
                  >
                    <PenLine /> Update balance
                  </button>
                  <button
                    onClick={() =>
                      update({
                        items: items.map((y) =>
                          y === x ? { ...y, pin: !y.pin } : y,
                        ),
                      })
                    }
                  >
                    <Star fill={x.pin ? "currentColor" : "none"} />
                  </button>
                  <button className="neg" onClick={remove}>
                    <Trash2 />
                  </button>
                </div>
                {x.sym && (
                  <button onClick={() => M({ kind: "quote", s: x.sym })}>
                    Market details <ChevronRight />
                  </button>
                )}
                <h3>Balance history</h3>
                {[...x.log].reverse().map((a) => (
                  <div className="entry" key={a.day}>
                    {a.day}
                    <b>{fmt(a.q * a.p, x.cur)}</b>
                    {x.log.length > 1 && (
                      <button
                        onClick={() => {
                          if (confirm("Remove this balance?"))
                            update({
                              items: items.map((y) =>
                                y === x
                                  ? { ...y, log: y.log.filter((l) => l !== a) }
                                  : y,
                              ),
                            });
                        }}
                      >
                        <X />
                      </button>
                    )}
                  </div>
                ))}
              </>
            )}
            {modal.kind === "group" && (
              <>
                <h2>{modal.title}</h2>
                {items.filter((y) => modal.ids.includes(y.id)).map(row)}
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
            {modal.kind === "plan" && (
              <>
                <h2>Projection</h2>
                <small>Estimated net worth after {plan[2]} years</small>
                <h1>{fmt(last(projection).v)}</h1>
                <Chart data={projection} fmt={fmt} />
                {[
                  "Monthly savings · " + base,
                  "Annual return (%)",
                  "Years",
                ].map((label, i) => (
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
                ))}
                <small>
                  Illustration only. Applies monthly compounding to net worth,
                  excluding taxes and inflation.
                </small>
              </>
            )}
            {modal.kind === "watch" && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const k = ticker(e.target.symbol.value);
                  try {
                    const feed = await quote(k);
                    update(
                      { watch: unique([...watch, k]) },
                      { ...latest.current.quotes, [k]: feed },
                    );
                    M({ kind: "quote", s: k });
                  } catch (err) {
                    toast(err.message);
                  }
                }}
              >
                <h2>Watch a market</h2>
                <Field
                  name="symbol"
                  label="Ticker symbol"
                  placeholder="AAPL, VOO, BTC-USD, GC=F"
                />
                <small>Looks up this ticker on Yahoo Finance.</small>
                <button className="primary">
                  <Search /> Look up & save
                </button>
              </form>
            )}
            {modal.kind === "quote" && (
              <>
                <h2>{s}</h2>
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
                      onClick={() => add("Investment", { s, feed: r })}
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
function Editor({
  x,
  modal,
  base,
  currency,
  cats,
  units,
  auto,
  toast,
  done,
  demo,
}) {
  const [type, U] = state(
      x ? (x.debt ? "Debt" : x.sym ? "Investment" : "Asset") : modal.type,
    ),
    [cur, C] = state(x?.cur || modal.feed?.cur || base),
    [busy, W] = state(false);
  const a = x && last(x.log),
    invest = type === "Investment";
  async function submit(e) {
    e.preventDefault();
    const form = new FormData(e.target),
      get = (k) => String(form.get(k) || "").trim();
    let p = +get("price"),
      sym = invest ? ticker(get("sym")) : "",
      feed,
      c = cur;
    if (invest && !/^[A-Z0-9.^=-]{1,24}$/.test(sym))
      return toast("Enter a valid ticker");
    if (invest && auto && !demo) {
      W(true);
      try {
        feed = await quote(sym);
        if (!units.includes(feed.cur) || (x && feed.cur !== cur))
          return toast("Unsupported or changed market currency");
        c = feed.cur;
        p =
          feed.points.findLast((l) => l.day <= get("day"))?.p ??
          (get("day") === date() ? feed.p : p);
      } catch (err) {
        if (!p) return toast(err.message + " Enter a manual price.");
        toast("Using manual price");
      } finally {
        W(false);
      }
    }
    if (invest && !p) return toast("Enter a unit price");
    const day = get("day"),
      log = [
        ...(x?.log || []).filter((l) => l.day !== day),
        { day, p, q: invest ? +get("quantity") : 1, cost: +get("cost") },
      ].sort((a, b) => a.day.localeCompare(b.day));
    const name = get("name") || feed?.name || sym;
    if (!name) return toast("Enter a name");
    done(
      {
        id: x?.id || crypto.randomUUID(),
        name,
        cur: c,
        sym,
        cat: get("custom") || get("category"),
        debt: type === "Debt",
        pin: x?.pin || false,
        log,
      },
      feed,
    );
  }
  return (
    <form onSubmit={submit}>
      <h2>{x ? "Update balance" : "New entry"}</h2>
      {!x && (
        <Tabs list={["Asset", "Investment", "Debt"]} active={type} on={U} />
      )}
      {invest && (
        <>
          <Field
            name="sym"
            label="Market ticker"
            placeholder="AAPL, VOO or BTC-USD"
            readOnly={!!x}
            defaultValue={x?.sym || modal.s}
          />
          <small>
            {auto && !demo
              ? "Market price and currency fetched on save. Enter a fallback price for offline use."
              : "Enter a manual price. Sample holdings use manual values."}
          </small>
        </>
      )}
      <Field
        label="Name"
        name="name"
        required={!invest}
        defaultValue={x?.name || modal.feed?.name}
        placeholder={invest ? "Use market name" : "e.g. Everyday account"}
      />
      <div className="pair" key={type}>
        <label>
          Category
          <select
            name="category"
            defaultValue={
              x?.cat || (invest ? "Stocks" : type === "Debt" ? "Loans" : "Cash")
            }
          >
            {cats.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>Currency{x ? <strong>{cur}</strong> : currency(cur, C)}</label>
      </div>
      <Field
        label="Custom category (optional)"
        name="custom"
        required={false}
      />
      {invest && (
        <div className="pair">
          <Field
            label="Total units"
            name="quantity"
            type="number"
            step="any"
            min="0"
            defaultValue={a?.q}
          />
          <Field
            label="Avg. unit cost"
            name="cost"
            type="number"
            step="any"
            min="0"
            required={false}
            defaultValue={a?.cost}
          />
        </div>
      )}
      <Field
        label={invest ? "Unit price" : "Balance"}
        type="number"
        name="price"
        step="any"
        min="0"
        required={!invest || !auto || demo}
        defaultValue={a?.p ?? modal.feed?.p}
      />
      <Field
        type="date"
        label="Effective date"
        name="day"
        max={date()}
        defaultValue={date()}
      />
      <small>
        Enter the new total. Saving replaces any entry on this date.
      </small>
      <button disabled={busy} className="primary">
        {busy ? "Getting quote…" : "Save balance"}
      </button>
    </form>
  );
}
createRoot(document.getElementById("root")).render(<Vault />);
