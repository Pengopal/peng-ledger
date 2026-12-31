import { paymentIndex } from "./payment-flow";
import { Activity, QuickAdd } from "./activity";
import { Repairs } from "./repairs";
import Market from "./market";
import Logo from "./logo";
import React, {
  useState as state,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from "react";
import { createRoot } from "react-dom/client";
import { App } from "@capacitor/app";
import {
  ChevronLeft,
  FileInput,
  UserRound,
  House,
  ChartColumnBig,
  History,
  Archive,
  Wallet,
  ChartNoAxesCombined,
  Settings,
  Plus,
  RefreshCw,
  ArrowLeftRight,
  ChartCandlestick,
  Banknote,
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
  CalendarDays,
  ShieldCheck,
} from "lucide-react";
import "@fontsource-variable/manrope";
import "./style.css";
import "./mobile.css";
import {
  initial,
  date,
  last,
  sum,
  forecast,
  position,
  value,
  valid,
  spanDays,
  within,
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
  Sms,
} from "./services";
import {
  caughtUp,
  deleteItem,
  hasChats,
  ingest,
  linked as linkedAccounts,
  setKnown,
  sinceMark,
} from "./bank.js";
import {
  AddTransaction,
  BankSection,
  LinkSms,
  Reconcile,
  Refreshing,
  Review,
  SmsHelp,
  Transactions,
} from "./bank-screens";
import seed from "./rates.json";
import Updates from "./updates";
import { Currency, Choose, Finder, Editor, adding } from "./entry";
import { ask, Sheet } from "./sheet";
import { Expenses, SpendingPage } from "./expenses";
import { ReportPage } from "./reports";
import EditHome from "./edit-home";
import { arrange, reorder } from "./home";
import { entries, forgetItem, monthOf } from "./spending";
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
const PRICE_WAIT = 10000;
const unique = (a) => [...new Set(a)];

const dayText = (day) =>
  new Date(day).toLocaleDateString("en-GB", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
const DAY = 86400000;
const pct = (v) => (v > 0 ? "+" : "") + v.toFixed(2) + "%";

const periods = {
  "1D": 1,
  "1W": 7,
  "1M": 30,
  "3M": 90,
  "6M": 180,
  "1Y": 365,
  All: Infinity,
};
function Tabs({ list, active, on, children }) {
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
      {children}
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
function appearance(mode) {
  const light =
    mode === "light" ||
    (mode === "system" && matchMedia("(prefers-color-scheme: light)").matches);
  document.documentElement.dataset.theme = light ? "light" : "dark";
}
appearance(localStorage.getItem("appearance"));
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
  const dirty = useRef(false);
  const [theme, setTheme] = state(
      () => localStorage.getItem("appearance") || "dark",
    ),
    [activity, setActivity] = state({}),
    [homePeriod, setHomePeriod] = state("1M");
  const sheetStart = useRef(),
    positions = useRef({}),
    pull = useRef(),
    [pulling, setPull] = state(false);
  useLayoutEffect(() => {
    const query = matchMedia("(prefers-color-scheme: light)");
    const apply = () => appearance(theme);
    apply();
    localStorage.setItem("appearance", theme);
    query.addEventListener("change", apply);
    return () => query.removeEventListener("change", apply);
  }, [theme]);
  const [groupBy, setGroupBy] = state("Categories");
  const [mode, setMode] = state("History"),
    [future, setFuture] = state("History");
  const open = (next) => {
    setMode("History");
    setFuture("History");
    M({
      ...next,
      previous: modal && {
        ...modal,
        scroll: document.querySelector(".shade")?.scrollTop || 0,
      },
    });
  };
  const dismiss = async (all = false) => {
    const picker = document.querySelector("dialog[open]");
    if (picker) return picker.close();
    if (
      dirty.current &&
      !(await ask({
        title: "Discard changes?",
        text: "Your unsaved entries will be lost.",
        action: "Discard",
        danger: true,
      }))
    )
      return;
    dirty.current = false;
    if (all) M(null);
    else back();
  };
  const back = () => {
    const picker = document.querySelector("dialog[open]");
    if (picker) return picker.close();
    if (modal) return M(modal.previous || null);
    if (page === "Portfolio" || page === "Markets") return go("Overview");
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
  // What the Expenses page shows. It stays while moving between its pages.
  const [view, setView] = state(() => ({
    ...monthOf(date()),
    ids: null,
    once: false,
  }));
  const latest = useRef(record),
    timer = useRef(),
    refreshing = useRef(null);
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
    if (page === p && !modal) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    positions.current[page] = window.scrollY;
    G(p);
    M(null);
    if (page === "Portfolio") {
      Q("");
      B("All");
    }
  }
  // Every new page and step starts at the top.
  useLayoutEffect(() => {
    dirty.current = false;
    document.querySelector(".shade")?.scrollTo(0, modal?.scroll || 0);
  }, [
    modal?.kind,
    modal?.id,
    modal?.cat,
    modal?.currency,
    modal?.s,
    modal?.step,
    modal?.eid,
    modal?.cid,
    modal?.shop,
    modal?.rid,
  ]);
  useLayoutEffect(() => {
    window.scrollTo(0, positions.current[page] || 0);
  }, [page]);
  // Chosen dates belong to the page they were picked on.
  useEffect(() => {
    if (!modal) T((r) => (r.from ? "3M" : r));
  }, [modal]);
  useEffect(() => {
    const sub = App.addListener("backButton", () => dismiss());
    return () => {
      sub.then((s) => s.remove());
    };
  }, [modal, page]);
  const units = Object.keys(rates.rates).sort();
  const today = date();
  const money = (v, c = base) =>
    c === "PKR"
      ? v.toLocaleString("en-US", { maximumFractionDigits: 2 }) + " Rs"
      : v.toLocaleString("en-US", {
          style: "currency",
          currency: c,
          maximumFractionDigits:
            Math.abs(v) < 1
              ? 6
              : /^(BHD|IQD|JOD|KWD|LYD|OMR|TND)$/.test(c)
                ? 3
                : 2,
        });
  const fmt = (v, c) => (hidden ? "••••" : money(v, c));
  // Whole numbers read better in totals.
  const show = (v) => fmt(Math.abs(v) >= 100 ? Math.round(v) : v);
  const spent = useMemo(() => entries(d, rates.rates), [d, rates, today]);
  const paymentById = useMemo(() => paymentIndex(spent), [spent]);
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
  const [sync, setSync] = state(null),
    [smsOff, setSmsOff] = state(false);
  const syncing = useRef(false),
    opened = useRef(false),
    syncTimer = useRef();
  const change = (fn) => update(fn(latest.current.d));
  async function readSms() {
    let added = 0;
    try {
      for (const { id } of linkedAccounts(latest.current.d)) {
        const item = latest.current.d.items.find((i) => i.id === id);
        const { messages } = await Sms.read({
          from: item.sms.from,
          since: sinceMark(item),
        });
        const result = ingest(latest.current.d, id, messages, rates.rates);
        const next = caughtUp(result.d, id);
        if (next !== latest.current.d) update(next);
        added += result.added;
      }
      setSmsOff(false);
    } catch (e) {
      if (e.code === "DENIED") setSmsOff(true);
      throw e;
    }
    return added;
  }
  /** Messages and prices together, with visible progress. */
  async function refreshAll() {
    if (syncing.current) return;
    const now = latest.current.d,
      bank = !now.demo && linkedAccounts(now).length > 0,
      prices = now.auto && !(now.demo && page !== "Markets");
    if (!bank && !prices) return toast("Automatic prices are off in Profile");
    syncing.current = true;
    clearTimeout(syncTimer.current);
    const show = (part) => setSync((s) => ({ ...s, ...part }));
    setSync({
      sms: bank && { state: "run", text: "Checking…" },
      prices: prices && { state: "run", text: "Updating…" },
    });
    let bad = false,
      waiting = true;
    await Promise.all([
      bank &&
        // Long enough to see, even though reading takes a moment.
        Promise.allSettled([
          readSms(),
          new Promise((done) => setTimeout(done, 700)),
        ]).then(([r]) => {
          bad ||= r.status === "rejected";
          show({
            sms:
              r.status === "rejected"
                ? {
                    state: "bad",
                    text:
                      r.reason?.code === "DENIED"
                        ? "SMS access is off"
                        : "Could not read",
                    denied: r.reason?.code === "DENIED",
                  }
                : {
                    state: "ok",
                    text: r.value
                      ? r.value +
                        " new transaction" +
                        (r.value === 1 ? "" : "s")
                      : "Nothing new",
                  },
          });
        }),
      prices &&
        // Balances show their saved prices after this long. Any slower prices
        // still arrive in the background.
        within(
          refresh(
            (done, all) =>
              waiting &&
              show({
                prices: { state: "run", text: `Updating ${done} of ${all}…` },
              }),
          ),
          PRICE_WAIT,
        )
          .catch(() => ["prices"])
          .then((failed) => {
            waiting = false;
            bad ||= failed?.length > 0;
            show({
              prices: failed?.length
                ? { state: "bad", text: "Showing saved prices" }
                : { state: "ok", text: "Updated" },
            });
          }),
    ]);
    syncing.current = false;
    syncTimer.current = setTimeout(() => setSync(null), bad ? 8000 : 2500);
  }
  const reading = sync?.sms?.state === "run",
    pricing = sync?.prices?.state === "run";
  const pending = (a) =>
    a.some((i) => (i.sms && reading) || (i.sym && pricing));
  // Keeps the figure's own size, so nothing jumps when it arrives.
  const figure = (busy, content) =>
    busy ? (
      <span className="skeleton" aria-busy="true">
        {content}
      </span>
    ) : (
      content
    );
  /** Asking again while prices are loading waits for the same result. */
  function refresh(progress) {
    if (!latest.current.d.auto) return Promise.resolve();
    refreshing.current ||= fetchPrices(progress).finally(() => {
      refreshing.current = null;
      W(false);
    });
    return refreshing.current;
  }
  async function fetchPrices(progress) {
    W(true);
    const failed = [],
      fresh = {},
      stop = Date.now() + 45000;
    const newRates = async () => {
      if (Date.now() / 1000 >= rates.time_next_update_unix)
        try {
          const next = await fx();
          if (!units.every((u) => next.rates[u] > 0)) throw Error();
          localStorage.setItem("rates", JSON.stringify(next));
          F(next);
        } catch {
          failed.push("FX");
        }
    };
    const queue = [...symbols];
    let checked = 0;
    await Promise.all([
      newRates(),
      ...Array.from({ length: 3 }, async () => {
        while (queue.length) {
          const s = queue.shift();
          // On a very slow connection the rest keep their saved prices.
          if (Date.now() > stop) {
            failed.push(s);
            continue;
          }
          progress?.(++checked, symbols.length);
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
    ]);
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
    const before = current.d.checked;
    // Saved prices keep their own time when nothing new arrived.
    const time = Object.keys(fresh).length ? Date.now() : before;
    update({ alerts, checked: time }, { ...current.quotes, ...fresh });
    O(
      failed.length
        ? "Couldn’t refresh " +
            failed.join(", ") +
            ". Using saved values" +
            (before
              ? " from " + new Date(before).toLocaleString("en-GB")
              : "") +
            "."
        : "",
    );
    return failed;
  }
  useEffect(() => {
    const prices = d.auto && !(demo && page !== "Markets"),
      bank = !demo && linkedAccounts(latest.current.d).length > 0;
    if (!opened.current && (prices || bank)) refreshAll();
    else if (prices) refresh();
    opened.current = true;
    const interval = setInterval(() => {
      if (!document.hidden && prices) refresh();
    }, 900000);
    const resume = () => {
      if (document.hidden) return;
      if (prices && Date.now() - (latest.current.d.checked || 0) > 900000)
        return refreshAll();
      // A quick return only checks messages, and speaks up if there is news.
      if (!latest.current.d.demo && !syncing.current)
        readSms()
          .then(
            (n) =>
              n && toast(n + " new bank transaction" + (n === 1 ? "" : "s")),
          )
          .catch(() => {});
    };
    document.addEventListener("visibilitychange", resume);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [symbols.join(","), d.auto, demo, demo && page === "Markets"]);
  const history = (a, range) => {
    const { from, to } = spanDays(
        a.map((x) => x.log[0].day),
        range.from ? range : periods[range],
        today,
      ),
      days = (Date.parse(to) - Date.parse(from)) / DAY,
      n = Math.min(days, 365);
    return Array.from({ length: n + 1 }, (_, i) => {
      const day = new Date(
        Date.parse(from) + DAY * (n ? Math.round((days * i) / n) : 0),
      )
        .toISOString()
        .slice(0, 10);
      return { day, v: total(a, day) };
    });
  };
  const trend = useMemo(
    () => history(items, homePeriod),
    [d, quotes, rates, homePeriod, today],
  );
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
  const moved = (a, amount, from = date(1), to = today) => {
    const before = total(a, from),
      // Ignores leftovers of adding decimals.
      raw = total(a, to) - before,
      diff = Math.abs(raw) < 1e-6 ? 0 : raw,
      share = before
        ? pct((diff / Math.abs(before)) * 100)
        : diff
          ? "New"
          : "0.00%";
    return (
      <span className={"badge " + (diff < 0 ? "neg" : diff > 0 ? "pos" : "")}>
        {amount
          ? (diff > 0 ? "+" : diff < 0 ? "−" : "") +
            fmt(Math.abs(diff)) +
            " · " +
            share
          : share}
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
        {i.sym ? (
          <Logo symbol={i.sym} name={i.name} />
        ) : (
          <i style={{ background: colorFor(i) }}>
            {i.sym?.slice(0, 4) ||
              i.name
                .split(/\s+/)
                .map((w) => w[0])
                .join("")
                .slice(0, 2)
                .toUpperCase()}
          </i>
        )}
        <div className="grow">
          {i.name}
          <small>
            {modal?.kind === "group" &&
            selected.includes(i) &&
            total(selected) !== 0
              ? (i.cur !== base && !i.sym
                  ? fmt(a.q * a.p, i.cur) + " · "
                  : "") +
                ((100 * total([i])) / total(selected)).toFixed(1) +
                "%" +
                (i.cur !== base && !i.sym
                  ? ""
                  : " of " + (modal.cat || modal.currency))
              : i.sym
                ? i.sym + " · " + (hidden ? "••" : a.q) + " units"
                : i.cat +
                  " · " +
                  (i.cur === base ? i.cur : fmt(a.q * a.p, i.cur))}
          </small>
        </div>
        <div className="right">
          {figure(pending([i]), fmt(total([i])))}
          <small>
            {i.archived
              ? "Archived"
              : i.sym && a.cost
                ? pct(100 * (a.p / a.cost - 1))
                : moved([i])}
          </small>
        </div>
      </button>
    );
  }
  function category(c) {
    const a = byCat(c);
    return (
      <button
        className="card category"
        key={c}
        onClick={() => open({ kind: "group", cat: c })}
      >
        <div className="row">
          <strong style={{ color: tint(c) }}>
            {c === "Cash" ? (
              <Banknote />
            ) : c === "Bank Accounts" ? (
              <Landmark />
            ) : (
              <Layers />
            )}{" "}
            {c}
          </strong>
          <small>
            {a.length} {a.length === 1 ? "item" : "items"}
          </small>
        </div>
        <div className="row">
          <h2>{figure(pending(a), fmt(total(a)))}</h2>
          {moved(a)}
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
  const chart = (a, formatter = fmt, color = "#bb68fa") => (
    <>
      {a.length < 2 ? (
        <p>
          {range.from
            ? "Only one day to show. Choose a longer range."
            : "First balance recorded. A trend will appear with more history."}
        </p>
      ) : (
        <>
          <Chart data={a} fmt={formatter} color={color} />
          <div className="row">
            <small>{dayText(a[0].day)}</small>
            <small>{dayText(last(a).day)}</small>
          </div>
        </>
      )}
      <Tabs list={Object.keys(periods)} active={range} on={T}>
        <button
          type="button"
          aria-label="Choose dates"
          className={"pick" + (range.from ? " on" : "")}
          onClick={async () => {
            const dates = await ask({
              title: "Choose dates",
              dates: { from: a[0].day, to: last(a).day, max: today },
              action: "Show",
            });
            if (dates) T(dates);
          }}
        >
          <CalendarDays />
        </button>
      </Tabs>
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
        className="entry quote-row"
        onClick={() => open({ kind: "quote", s })}
      >
        <Logo symbol={s} name={r?.name} />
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
  // Home: sections in the owner's order. See home.js.
  const homeOrder = d.home?.order,
    // With every category in favorites already, a second list only repeats it.
    homeHidden =
      d.home?.hidden ||
      (groups.length && groups.every((c) => pinned.includes(c))
        ? ["groups"]
        : []),
    homeLinks = {
      "link:assets": [
        "Assets & liabilities",
        <Wallet />,
        () => go("Portfolio"),
      ],
      "link:markets": [
        "Watchlist & price alerts",
        <TrendingUp />,
        () => go("Markets"),
      ],
      "link:plan": [
        "Projections",
        <ChartNoAxesCombined />,
        () => open({ kind: "plan" }),
      ],
      "link:metric": [
        "Custom indicator",
        <SlidersHorizontal />,
        () => open({ kind: "metric" }),
      ],
      "link:import": [
        "Import data",
        <FileInput />,
        () => open({ kind: "import" }),
      ],
    },
    favorites = arrange(
      [
        ...pinned.filter((c) => groups.includes(c)).map((c) => "cat:" + c),
        ...fav.map((i) => "item:" + i.id),
        ...d.metrics.map((m, i) => "metric:" + i),
      ],
      homeOrder,
    ),
    homeGroups = arrange(
      groups.map((c) => "group:" + c),
      homeOrder,
    ),
    homeKeys = arrange(
      ["worth", "favorites", "groups", "links", "archived"],
      homeOrder,
    );
  const favorite = (k) => {
    const id = k.slice(k.indexOf(":") + 1);
    if (k.startsWith("cat:")) return category(id);
    if (k.startsWith("item:"))
      return <section key={k}>{row(fav.find((i) => i.id === id))}</section>;
    const m = d.metrics[id];
    return (
      <button
        key={k}
        className="card"
        onClick={() => open({ kind: "metric", index: +id })}
      >
        {m.name}
        <h2>{fmt(total(items.filter((i) => m.ids.includes(i.id))))}</h2>
      </button>
    );
  };
  const visible = (k) => !homeHidden.includes(k);
  const homeParts = {
    worth: () => (
      <section className="card worth">
        <div className="row">
          <strong>Net worth</strong>
          <select
            aria-label="Net worth period"
            value={homePeriod}
            onChange={(e) => setHomePeriod(e.target.value)}
          >
            {Object.keys(periods).map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </div>
        <button
          className="worth-detail"
          onClick={() => {
            T(homePeriod);
            open({ kind: "worth" });
          }}
        >
          <h1>{figure(reading || pricing, fmt(net))}</h1>
          <div className="sub">{moved(items, true, trend[0]?.day, today)}</div>
          {trend.length > 1 && (
            <>
              <div className="spark">
                <Chart data={trend} mini color="var(--purple)" />
              </div>
              <div className="row">
                <small>{dayText(trend[0].day)}</small>
                <small>{dayText(today)}</small>
              </div>
            </>
          )}
        </button>
      </section>
    ),
    favorites: () =>
      favorites.some(visible) && (
        <>
          <div className="row">
            <h2>Favorites</h2>
            <button onClick={() => open({ kind: "home" })}>
              <SlidersHorizontal /> Edit Home
            </button>
          </div>
          {favorites.filter(visible).map(favorite)}
        </>
      ),
    groups: () =>
      items.length > 0 && (
        <>
          <h2>All categories</h2>
          <Tabs
            list={["Categories", "Currencies"]}
            active={groupBy}
            on={setGroupBy}
          />
          {groupBy === "Categories"
            ? homeGroups.filter(visible).map((k) => category(k.slice(6)))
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
        </>
      ),
    links: () => {
      const list = arrange(Object.keys(homeLinks), homeOrder).filter(visible);
      return (
        list.length > 0 && (
          <section>
            {list.map((k) => {
              const [name, icon, on] = homeLinks[k];
              return (
                <button key={k} className="entry" onClick={on}>
                  {icon}
                  {name}
                  <ChevronRight />
                </button>
              );
            })}
          </section>
        )
      );
    },
    archived: () =>
      archived.length > 0 && (
        <>
          <h2>Archived</h2>
          <section>{archived.map(row)}</section>
        </>
      ),
  };
  const saveHome = (part) =>
    change((d) => ({
      ...d,
      home: {
        order: d.home?.order || [],
        hidden: d.home?.hidden || homeHidden,
        ...part,
      },
    }));
  /** Everything Edit Home lists. Favorites that are off come after the rest. */
  function homeSections() {
    const all = [
        ...groups.map((c) => ({
          key: "cat:" + c,
          name: c,
          note: "Category",
          shown: pinned.includes(c),
          flip: () =>
            update({
              pinnedCats: pinned.includes(c)
                ? pinned.filter((v) => v !== c)
                : [...pinned, c],
            }),
        })),
        ...items.map((i) => ({
          key: "item:" + i.id,
          name: i.name,
          note: i.cat,
          shown: !!i.pin,
          flip: () =>
            change((d) => ({
              ...d,
              items: d.items.map((y) =>
                y.id === i.id ? { ...y, pin: !y.pin } : y,
              ),
            })),
        })),
        ...d.metrics.map((m, i) => ({
          key: "metric:" + i,
          name: m.name,
          note: "Custom indicator",
          shown: visible("metric:" + i),
        })),
      ],
      on = arrange(
        all.filter((v) => v.shown).map((v) => v.key),
        homeOrder,
      ),
      lists = {
        favorites: [
          ...on.map((k) => all.find((v) => v.key === k)),
          ...all.filter((v) => !v.shown),
        ],
        groups: homeGroups.map((key) => ({
          key,
          name: key.slice(6),
          shown: visible(key),
        })),
        links: arrange(Object.keys(homeLinks), homeOrder).map((key) => ({
          key,
          name: homeLinks[key][0],
          shown: visible(key),
        })),
      };
    return homeKeys.map((key) => ({
      key,
      name: {
        worth: "Net worth",
        favorites: "Favorites",
        groups: "All categories",
        links: "More",
        archived: "Archived accounts",
      }[key],
      shown: visible(key),
      items: lists[key],
    }));
  }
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
  const ctx = {
    d,
    hidden,
    selectedTx: modal?.eid,
    rates: rates.rates,
    open,
    go: M,
    back,
    change,
    fmt,
    toast,
    refresh: refreshAll,
    money,
    show,
    spent,
    paymentById,
    view,
    setView,
    today,
    rate: rates.rates[base],
    usd: (v) => show(v * rates.rates[base]),
  };
  const points =
      ["worth", "group", "detail"].includes(modal?.kind) &&
      history(selected, range),
    first = points && points[0].day,
    final = points && last(points).day;
  const projection = forecast(total(selected), ...plan);
  const reset = async () => {
    if (
      !(await ask({
        title: "Start your own ledger?",
        text: "This clears the sample portfolio.",
        action: "Start fresh",
      }))
    )
      return false;
    update(
      { ...initial(false), pinnedCats: [], base, auto: d.auto, checked: 0 },
      {},
    );
    go("Overview");
    return true;
  };
  /** The page an item was opened from, so finishing returns there. */
  const origin = (...kinds) => {
    let m = modal.previous;
    while (m && !kinds.includes(m.kind)) m = m.previous;
    return m || null;
  };
  const remove = async () => {
    const saved = (d.tx || []).filter((t) => t.item === x.id).length;
    if (
      !(await ask({
        title: "Delete " + x.name + "?",
        text:
          "Its balance history" +
          (saved ? " and " + saved + " saved transactions" : "") +
          " will be removed. This can't be undone.",
        action: "Delete",
        danger: true,
      }))
    )
      return;
    change((d) => deleteItem(forgetItem(d, x.id), x.id));
    M(byCat(x.cat).some((i) => i !== x) ? origin("group") : null);
    toast(x.name + " deleted");
  };
  const rename = async () => {
    const name = await ask({
      title: "Rename " + x.name,
      input: x.name,
      action: "Save",
    });
    if (!name || name === x.name) return;
    change((d) => ({
      ...d,
      items: d.items.map((i) => (i.id === x.id ? { ...i, name } : i)),
    }));
    toast("Name saved");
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
  async function applyImport(merge) {
    const next = merge
      ? mergeLedger(d, modal.d)
      : { ...modal.d, auto: d.auto, profile: d.profile };
    if (
      !merge &&
      !demo &&
      d.items.length &&
      !(await ask({
        title: "Replace your ledger?",
        text: "All current balances and settings are replaced. Export a backup first.",
        action: "Replace",
        danger: true,
      }))
    )
      return;
    const imported = { d: next, quotes: merge ? quotes : {} };
    latest.current = imported;
    save(imported, activeLock.current);
    go("Overview");
    toast("Import complete");
  }
  async function pick(feed) {
    if (modal.watchOnly) {
      const demoReset = demo && (await reset());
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
    open({
      kind: "edit",
      feed,
      id: existing?.id,
      // Chosen from a category's own page.
      cat: modal.into ? modal.cat : undefined,
    });
  }
  async function done(item, feed) {
    if (demo && !x && !(await reset())) return;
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
    if (item.sms)
      change((d) =>
        setKnown(d, item.id, item.log.find((l) => l.day === today).p),
      );
    const next = latest.current.d,
      old = new Set(x?.log),
      day = item.log.find((l) => !old.has(l))?.day,
      eid = "cash:" + item.id + "|" + day,
      cash =
        x &&
        entries(next, rates.rates).find((e) => e.id === eid || e.split === eid);
    // Cash went down: offer to say what it was spent on.
    M(
      cash
        ? {
            kind: "x-split",
            eid,
            asked: true,
            previous: origin("group", "detail"),
          }
        : origin("group", "detail"),
    );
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
      if (
        await ask({
          title: "Replace your ledger?",
          text: "Everything saved now is replaced with this backup.",
          action: "Replace",
          danger: true,
        })
      ) {
        latest.current = { d: data.d, quotes: q };
        save(latest.current);
        go("Overview");
      }
    } catch {
      toast("Invalid backup or passphrase");
    }
  }
  return (
    <main
      onTouchStart={(e) => {
        const t = e.touches[0];
        pull.current =
          !modal &&
          window.scrollY <= 0 &&
          t.clientX > 28 &&
          t.clientX < innerWidth - 28 &&
          !e.target.closest("nav,.months,input,select,.plot,.activity-row")
            ? { x: t.clientX, y: t.clientY }
            : null;
      }}
      onTouchMove={(e) => {
        const t = e.touches[0],
          s = pull.current;
        if (!s) return;
        if (Math.abs(t.clientX - s.x) > 32 || window.scrollY > 0)
          pull.current = null;
        setPull(!!pull.current && t.clientY - s.y > 85);
      }}
      onTouchEnd={() => {
        if (pulling && pull.current) refreshAll();
        setPull(false);
        pull.current = null;
      }}
      onTouchCancel={() => {
        setPull(false);
        pull.current = null;
      }}
    >
      {pulling && <div className="pull">Release to refresh</div>}
      <header>
        {!["Overview", "Markets", "Expenses", "Activity"].includes(page) && (
          <button aria-label="Back" onClick={back}>
            <ChevronLeft />
          </button>
        )}
        <h1>
          {page === "Overview"
            ? "Home"
            : page === "Settings"
              ? "Profile"
              : page}
        </h1>
        <button
          aria-label="Refresh"
          disabled={!!sync && (reading || pricing)}
          onClick={refreshAll}
        >
          <RefreshCw className={reading || pricing || busy ? "spin" : ""} />
        </button>
        {page === "Overview" && (
          <button
            className="quick-add"
            aria-label="Add"
            onClick={() => open({ kind: "quick" })}
          >
            <Plus />
            Add
          </button>
        )}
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
      {smsOff && !sync && <SmsHelp retry={refreshAll} />}
      {page === "Overview" && (
        <>
          {items
            .filter((i) => i.sms?.low)
            .map((i) => (
              <button
                key={i.id}
                className="choice"
                onClick={() => open({ kind: "detail", id: i.id })}
              >
                {i.name} · Needs reconciling
                <ChevronRight />
              </button>
            ))}
          {homeKeys
            .filter((k) => !homeHidden.includes(k))
            .map((k) => (
              <React.Fragment key={k}>{homeParts[k]()}</React.Fragment>
            ))}
          {!items.length && empty}
          {(!visible("favorites") || !favorites.some(visible)) && (
            <button className="add" onClick={() => open({ kind: "home" })}>
              <SlidersHorizontal /> Edit Home
            </button>
          )}
        </>
      )}
      {page === "Expenses" && <Expenses ctx={ctx} />}
      {page === "Activity" && (
        <Activity ctx={ctx} filters={activity} setFilters={setActivity} />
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
            <h2>{figure(reading || pricing, fmt(total(list)))}</h2>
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
            <button disabled={busy || !d.auto} onClick={refreshAll}>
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
                onClick={async () => {
                  const name = await ask({
                    title: "Your display name",
                    input: d.profile || "",
                    optional: true,
                    action: "Save",
                  });
                  if (name !== false) update({ profile: name });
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
              Stored only on this device. A plain backup includes your bank
              transactions; set a passphrase to encrypt it. Export before
              uninstalling. Shared files may remain in the app cache.
            </p>
          </section>

          <h2>Preferences</h2>
          <section>
            <label>
              Appearance
              <select value={theme} onChange={(e) => setTheme(e.target.value)}>
                <option value="dark">Dark</option>
                <option value="light">Light</option>
                <option value="system">Follow system</option>
              </select>
            </label>
            <label className="entry">
              Hide balances
              <input
                type="checkbox"
                checked={hidden}
                onChange={() => Y(!hidden)}
              />
            </label>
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
      <nav aria-label="Main">
        {[
          ["Overview", "Home", House],
          ["Markets", "Markets", ChartCandlestick],
          ["Expenses", "Expenses", ChartColumnBig],
          ["Activity", "Activity", ArrowLeftRight],
        ].map(([id, label, Icon]) => (
          <button
            key={id}
            aria-current={page === id ? "page" : undefined}
            className={page === id ? "current" : ""}
            onClick={() => go(id)}
          >
            <Icon />
            {label}
            {id === "Activity" && items.some((i) => i.sms?.waiting.length) && (
              <span aria-label="Pending messages" className="pending-dot" />
            )}
          </button>
        ))}
      </nav>
      {modal && (
        <div
          className={modal.kind === "quick" ? "shade quick-sheet" : "shade"}
          onClick={(e) => {
            if (modal.kind === "quick" && e.target === e.currentTarget) back();
          }}
        >
          <article
            key={modal.kind}
            onChangeCapture={(e) => {
              if (
                ["edit", "transfer", "addtx", "x-split", "lock"].includes(
                  modal.kind,
                ) &&
                e.target.closest("form")
              )
                dirty.current = true;
            }}
          >
            <div
              className="top"
              onTouchStart={(e) => (sheetStart.current = e.touches[0].clientY)}
              onTouchEnd={(e) => {
                if (
                  modal.kind === "quick" &&
                  e.changedTouches[0].clientY - sheetStart.current > 65
                )
                  back();
              }}
            >
              <button aria-label="Back" onClick={() => dismiss()}>
                <ChevronLeft />
                {modal.previous ? "Back" : "Close"}
              </button>
              {modal.previous && (
                <button onClick={() => dismiss(true)}>Cancel</button>
              )}
            </div>
            {["quick", "cashpick", "paypick", "transfer"].includes(
              modal.kind,
            ) && <QuickAdd ctx={ctx} modal={modal} />}
            {modal.kind === "repairs" && <Repairs ctx={ctx} modal={modal} />}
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
              <Editor
                {...{ x, modal, cats, units, base, done, toast }}
                names={demo ? [] : items.map((i) => i.name)}
              />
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
            {modal.kind === "home" && (
              <EditHome
                sections={homeSections()}
                save={(keys) => saveHome({ order: reorder(homeOrder, keys) })}
                toggle={(v) =>
                  v.flip
                    ? v.flip()
                    : saveHome({
                        hidden: visible(v.key)
                          ? [...homeHidden, v.key]
                          : homeHidden.filter((k) => k !== v.key),
                      })
                }
                reset={() => saveHome({ order: [], hidden: [] })}
              />
            )}
            {modal.kind.startsWith("x-") && (
              <>
                <SpendingPage modal={modal} ctx={ctx} />
                <ReportPage modal={modal} ctx={ctx} />
              </>
            )}
            {["worth", "group", "detail"].includes(modal.kind) && (
              <>
                <div className="center">
                  <h2 className={x ? "title" : ""}>
                    {x?.name ||
                      modal.cat ||
                      (modal.currency
                        ? currencyName(modal.currency)
                        : "Net worth")}
                    {x && (
                      <button aria-label="Rename" onClick={rename}>
                        <PenLine />
                      </button>
                    )}
                  </h2>
                  <h1>{figure(pending(selected), fmt(total(selected)))}</h1>
                  {moved(selected, true, first, final)}
                  <small>
                    {first === final
                      ? final === today
                        ? "First recorded today"
                        : "On " + dayText(final)
                      : final !== today
                        ? dayText(first) + " to " + dayText(final)
                        : first === date(1)
                          ? "Since yesterday"
                          : "Since " + dayText(first)}
                  </small>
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
                    points,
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
                    <button
                      className="add"
                      onClick={() =>
                        open(
                          modal.cat
                            ? adding(modal.cat, selected)
                            : { kind: "choose" },
                        )
                      }
                    >
                      <Plus />
                      {modal.cat
                        ? adding(modal.cat, selected).title
                        : "Add balance"}
                    </button>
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
                        View {x.sym} chart · {hidden ? "••" : pos(x).q} units
                        <ChevronRight />
                      </button>
                    )}
                    {!demo && <BankSection x={x} ctx={ctx} />}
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
            {modal.kind === "smslink" && x && (
              <LinkSms {...{ x, modal, ctx }} />
            )}
            {modal.kind === "smsreview" && x?.sms && <Review {...{ x, ctx }} />}
            {modal.kind === "smstx" && x && <Transactions {...{ x, ctx }} />}
            {modal.kind === "addtx" && x && <AddTransaction {...{ x, ctx }} />}
            {modal.kind === "reconcile" && x?.sms && (
              <Reconcile {...{ x, modal, ctx }} />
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
                <p>
                  {x.sms
                    ? (hasChats(x) ? "SMS alerts" : "Your transactions") +
                      " update these. To correct a past day, use Reconcile balance."
                    : "Tap a record to edit it."}
                </p>
                <section>
                  {[...x.log]
                    .reverse()
                    .filter((a) => a.day > today === (future === "Future"))
                    .map((a) => (
                      <div className="entry" key={a.day}>
                        <button
                          className="grow row"
                          onClick={() =>
                            open(
                              x.sms
                                ? {
                                    kind: "reconcile",
                                    id: x.id,
                                    step: 1,
                                    day: a.day,
                                  }
                                : { kind: "edit", id: x.id, record: a },
                            )
                          }
                        >
                          {x.investment || x.sym
                            ? (hidden ? "••" : a.q) + " units"
                            : fmt(a.p, x.cur)}{" "}
                          <small>{a.day}</small>
                        </button>
                        {!x.sms && x.log.length > 1 && (
                          <button
                            aria-label="Delete record"
                            onClick={async () => {
                              if (
                                await ask({
                                  title: "Delete this record?",
                                  text:
                                    dayText(a.day) +
                                    ". The balance before it applies instead.",
                                  action: "Delete",
                                  danger: true,
                                })
                              )
                                change((d) => ({
                                  ...d,
                                  items: d.items.map((i) =>
                                    i.id === x.id
                                      ? {
                                          ...i,
                                          log: i.log.filter(
                                            (v) => v.day !== a.day,
                                          ),
                                        }
                                      : i,
                                  ),
                                }));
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
                    onClick={async () => {
                      if (
                        !(await ask({
                          title: "Delete this indicator?",
                          text: "Your accounts stay as they are.",
                          action: "Delete",
                          danger: true,
                        }))
                      )
                        return;
                      // Later indicators move up, so their saved places go.
                      const keep = (k) => !k.startsWith("metric:");
                      update({
                        metrics: d.metrics.filter((_, i) => i !== modal.index),
                        ...(d.home && {
                          home: {
                            order: d.home.order.filter(keep),
                            hidden: d.home.hidden.filter(keep),
                          },
                        }),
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
                {!r && <h2>{s}</h2>}
                {!r && <p>No quote available. Refresh prices in Markets.</p>}
                {r && (
                  <>
                    <Market symbol={s} quote={r} fmt={fmt} hidden={hidden} />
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
                    onClick={async () => {
                      if (
                        !(await ask({
                          title: "Remove " + s + "?",
                          text: "It leaves your watchlist and its price alert is deleted.",
                          action: "Remove",
                          danger: true,
                        }))
                      )
                        return;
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
                    onClick={async () => {
                      if (
                        !(await ask({
                          title: "Remove the lock?",
                          text: "Your ledger will be saved without encryption.",
                          action: "Remove",
                          danger: true,
                        }))
                      )
                        return;
                      update({}, latest.current.quotes, null);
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
      {sync && (
        <Refreshing
          sync={sync}
          close={() => setSync(null)}
          fix={async () => {
            await Sms.requestPermissions().catch(() => {});
            refreshAll();
          }}
        />
      )}
      <Sheet />
      {msg && <div className="toast">{msg}</div>}
    </main>
  );
}
createRoot(document.getElementById("root")).render(<Vault />);
