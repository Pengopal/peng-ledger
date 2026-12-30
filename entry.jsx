import Logo from "./logo";
import React, { useState, useEffect, useRef } from "react";
import {
  Landmark,
  PiggyBank,
  Banknote,
  Wallet,
  TrendingUp,
  Bitcoin,
  Coins,
  Home,
  Car,
  GraduationCap,
  CreditCard,
  Briefcase,
  MoreHorizontal,
  ChevronRight,
  Check,
  Search,
  X,
  FileInput,
  ChevronDown,
} from "lucide-react";
import { quote, searchListings } from "./services";
import { last, date } from "./ledger";
import { currencyName, filterCurrencies } from "./currencies";
import { ask } from "./sheet";
export function Currency({ units, value, onChange, disabled }) {
  const ref = useRef(),
    [q, Q] = useState("");
  const results = filterCurrencies(units, q, value);
  return (
    <>
      <button
        type="button"
        className="choice"
        disabled={disabled}
        onClick={() => {
          Q("");
          ref.current.showModal();
          ref.current.querySelector("input").focus();
        }}
      >
        <b>{value}</b> {currencyName(value)} {!disabled && <ChevronDown />}
      </button>
      <dialog ref={ref}>
        <div className="row">
          <h2>Choose currency</h2>
          <button
            type="button"
            aria-label="Cancel"
            onClick={() => ref.current.close()}
          >
            <X />
          </button>
        </div>
        <input
          type="search"
          placeholder="Currency name or code"
          value={q}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.preventDefault();
          }}
          onChange={(e) => Q(e.target.value)}
        />
        <div className="results">
          {results.map((c) => (
            <button
              key={c}
              type="button"
              className="entry"
              onClick={() => {
                onChange(c);
                ref.current.close();
              }}
            >
              <strong>{c}</strong>
              {currencyName(c)}
              {value === c && <Check />}
            </button>
          ))}
          {!results.length && <p>No currencies found.</p>}
        </div>
      </dialog>
    </>
  );
}
const groups = [
  [
    "Bank & cash",
    ["Checking account", Landmark, "Bank Accounts"],
    ["Savings account", PiggyBank, "Savings Accounts"],
    ["Cash", Banknote, "Cash"],
    ["Other savings", Wallet, "Savings"],
  ],
  [
    "Investments",
    ["Stocks, ETFs & funds", TrendingUp, "Global Stocks", "Stocks"],
    ["Crypto", Bitcoin, "Crypto", "Crypto"],
    ["Metal futures", Coins, "Metals", "Futures"],
  ],
  [
    "Property & other",
    ["Real estate", Home, "Real Estate"],
    ["Vehicle", Car, "Vehicles"],
    ["Other asset", MoreHorizontal, "Other"],
  ],
];
const liabilities = [
  [
    "Loans",
    ["Mortgage", Home, "Mortgages"],
    ["Car loan", Car, "Car Loans"],
    ["Student loan", GraduationCap, "Student Loans"],
    ["Personal loan", Wallet, "Personal Loans"],
    ["Business loan", Briefcase, "Business Loans"],
  ],
  [
    "Cards & other",
    ["Credit card", CreditCard, "Credit Cards"],
    ["Other debt", MoreHorizontal, "Other Liability"],
  ],
];
/** Opens the right form for one more item in a category. */
export function adding(cat, items) {
  const debt = items.length > 0 && items.every((i) => i.debt),
    [label, , , filter] =
      (debt ? liabilities : groups)
        .flatMap(([, ...rows]) => rows)
        .find((row) => row[2] === cat) || [],
    market = items.length > 0 && items.every((i) => i.sym),
    find = !debt && (filter || market);
  return {
    kind: find ? "find" : "edit",
    into: true,
    cat,
    debt,
    filter: filter || (market ? "All" : undefined),
    label: label || "New " + (debt ? "debt" : "balance"),
    title: find
      ? "Add investment"
      : cat === "Bank Accounts"
        ? "Add bank account"
        : "Add " + (label || cat).toLowerCase(),
  };
}
export function Choose({ open, importFile }) {
  const [debt, D] = useState(false);
  return (
    <>
      <h2>Add</h2>
      <div className="tabs">
        {["Asset", "Liability"].map((name, i) => (
          <button
            key={name}
            className={debt === !!i ? "on" : ""}
            onClick={() => D(!!i)}
          >
            {name}
          </button>
        ))}
      </div>
      <h1>{debt ? "What do you owe?" : "What are you tracking?"}</h1>
      {(debt ? liabilities : groups).map(([name, ...rows], i) => (
        <React.Fragment key={name}>
          <h4>{name}</h4>
          <section>
            {rows.map(([label, Icon, cat, filter]) => (
              <button
                key={label}
                className="entry"
                onClick={() =>
                  open({
                    kind: filter ? "find" : "edit",
                    label,
                    cat,
                    debt,
                    filter,
                  })
                }
              >
                <i
                  style={{
                    background: debt
                      ? "#a261dc"
                      : filter
                        ? "#17b989"
                        : i === 0
                          ? "#268cf5"
                          : "#ea8b4d",
                  }}
                >
                  <Icon />
                </i>
                <div className="grow">
                  {label}
                  {filter && <small>Linked to market prices</small>}
                </div>
                <ChevronRight />
              </button>
            ))}
          </section>
        </React.Fragment>
      ))}
      <button className="entry" onClick={importFile}>
        <FileInput /> Import existing data <ChevronRight />
      </button>
    </>
  );
}
const types = {
  EQUITY: "Stocks",
  ETF: "ETFs",
  MUTUALFUND: "Funds",
  CRYPTOCURRENCY: "Crypto",
  FUTURE: "Futures",
};
const popular = [
  ["AAPL", "Apple", "NASDAQ", "EQUITY"],
  ["MSFT", "Microsoft", "NASDAQ", "EQUITY"],
  ["TSLA", "Tesla", "NASDAQ", "EQUITY"],
  ["NVDA", "NVIDIA", "NASDAQ", "EQUITY"],
  ["VOO", "Vanguard S&P 500", "NYSE Arca", "ETF"],
  ["QQQ", "Invesco QQQ", "NASDAQ", "ETF"],
  ["VFIAX", "Vanguard 500 Index", "Nasdaq", "MUTUALFUND"],
  ["BTC-USD", "Bitcoin", "USD", "CRYPTOCURRENCY"],
  ["ETH-USD", "Ethereum", "USD", "CRYPTOCURRENCY"],
  ["GC=F", "Gold futures", "COMEX", "FUTURE"],
  ["SI=F", "Silver futures", "COMEX", "FUTURE"],
].map(([sym, name, exchange, type]) => ({ sym, name, exchange, type }));
export function Finder({ filter, items, quotes, units, pick }) {
  const [q, Q] = useState(""),
    [results, R] = useState([]),
    [type, T] = useState(filter === "Stocks" ? "All" : filter || "All"),
    [status, S] = useState(""),
    [busy, B] = useState(false);
  const text = q.trim(),
    active = useRef(true);
  useEffect(
    () => () => {
      active.current = false;
    },
    [],
  );
  useEffect(() => {
    let live = true;
    R([]);
    S(text ? "Searching…" : "");
    if (!text) return;
    const timer = setTimeout(async () => {
      try {
        const list = await searchListings(text);
        if (live) {
          R(list);
          S("");
        }
      } catch {
        if (live) S("Online search unavailable. Showing local matches.");
      }
    }, 350);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [text]);
  const known = [...new Set(items.map((x) => x.sym).filter(Boolean))].map(
    (sym) => ({
      sym,
      name: quotes[sym]?.name || items.find((x) => x.sym === sym).name,
      type: quotes[sym]?.type,
      exchange:
        quotes[sym]?.exchange || items.find((x) => x.sym === sym).exchange,
    }),
  );
  const matches = [...known, ...popular].filter((x) =>
    (x.name + " " + x.sym).toLowerCase().includes(text.toLowerCase()),
  );
  const all = Array.from(
    new Map([...matches, ...results].map((x) => [x.sym, x])).values(),
  ).filter((x) =>
    type === "All"
      ? filter !== "Stocks" ||
        ["Stocks", "ETFs", "Funds"].includes(types[x.type])
      : types[x.type] === type,
  );
  async function select(x) {
    B(true);
    S("Checking " + x.sym + "…");
    try {
      const feed = await quote(x.sym);
      if ((x.code && feed.code !== x.code) || !units.includes(feed.cur))
        throw Error("Could not verify this listing or currency.");
      if (active.current) pick(feed);
    } catch (e) {
      S(e.message);
    } finally {
      B(false);
    }
  }
  return (
    <>
      <h2>Find an investment</h2>
      <input
        type="search"
        placeholder="Company, fund or ticker"
        value={q}
        disabled={busy}
        onChange={(e) => Q(e.target.value)}
      />
      <div className="filters">
        {(filter === "Stocks"
          ? ["All", "Stocks", "ETFs", "Funds"]
          : ["All", ...Object.values(types)]
        ).map((c) => (
          <button
            key={c}
            className={c === type ? "on" : ""}
            onClick={() => T(c)}
          >
            {c}
          </button>
        ))}
      </div>
      <small>
        {status ||
          (!text
            ? "Your holdings & popular listings"
            : all.length
              ? "Select a listing to verify its price"
              : "No matching listings. Try another search or filter.")}
      </small>
      <section>
        {all.map((x) => (
          <button
            key={x.sym}
            disabled={busy}
            className="entry"
            onClick={() => select(x)}
          >
            <Logo symbol={x.sym} name={x.name} />
            <div className="grow">
              {x.sym}{" "}
              {known.some((k) => k.sym === x.sym) && (
                <span className="badge">Owned</span>
              )}
              <small>{x.name}</small>
            </div>
            <div className="right">
              {x.exchange}
              <small>{types[x.type]}</small>
            </div>
            <ChevronRight />
          </button>
        ))}
      </section>
      <small>Search terms and selected symbols go to Yahoo Finance.</small>
    </>
  );
}
export function Editor({ x, modal, names, cats, units, base, done, toast }) {
  const { feed, record } = modal,
    investment = !!(x?.investment || x?.sym || feed),
    a = record || (x && last(x.log));
  const [cur, C] = useState(x?.cur || feed?.cur || base);
  const cat =
    x?.cat ||
    modal.cat ||
    {
      ETF: "Funds",
      MUTUALFUND: "Funds",
      CRYPTOCURRENCY: "Crypto",
      FUTURE: "Metals",
    }[feed?.type] ||
    "Global Stocks";
  const [category, K] = useState(cat);
  const label = x?.name || feed?.name || modal.label;
  async function submit(e) {
    e.preventDefault();
    const data = new FormData(e.target),
      get = (k) => String(data.get(k) || "").trim(),
      day = get("day");
    if (
      !x?.sms &&
      x?.log.some((l) => l.day === day) &&
      record?.day !== day &&
      !(await ask({
        title: "Replace the record for this day?",
        text: day + " already has a balance.",
        action: "Replace",
      }))
    )
      return;
    const q = investment ? +get("amount") : 1,
      p = investment
        ? feed?.points.findLast((l) => l.day <= day)?.p || feed?.p || a.p
        : +get("amount");
    if (!Number.isFinite(p * q)) return toast("Enter a valid amount.");
    const log = [
      ...(x?.log || []).filter((l) => l.day !== day && l !== record),
      { day, q, p, cost: +get("cost") },
    ].sort((l, r) => l.day.localeCompare(r.day));
    const typed = get("name") || label,
      // Keeps several cash balances apart in lists.
      name =
        !x && !investment && names.includes(typed) ? typed + " " + cur : typed;
    done(
      {
        ...x,
        id: x?.id || crypto.randomUUID(),
        name,
        cur,
        cat: category === "__new" ? get("custom") || cat : category,
        sym: feed?.sym || x?.sym || "",
        exchange: feed?.exchange || x?.exchange,
        investment,
        debt: x?.debt ?? !!modal.debt,
        pin: x?.pin ?? false,
        log,
      },
      feed,
    );
  }
  return (
    <form onSubmit={submit}>
      <h2>
        {x
          ? record
            ? "Edit record"
            : "Update balance"
          : modal.label || "Add holding"}
      </h2>
      {investment && (
        <section>
          <strong>
            {(feed?.sym || x?.sym) && (
              <Logo symbol={feed?.sym || x?.sym} name={label} />
            )}{" "}
            {feed?.sym || x?.sym || x?.sourceSymbol} ·{" "}
            {feed?.exchange || x?.exchange}
          </strong>
          <p>{label}</p>
          <small>
            {feed?.p ?? a?.p} {cur} per unit ·{" "}
            {feed ? new Date(feed.time).toLocaleDateString() : "Saved price"}
          </small>
        </section>
      )}
      {!investment && !x && (
        <label>
          Account name
          <input name="name" placeholder={label} defaultValue={label} />
        </label>
      )}
      {x && !investment && <h3>{x.name}</h3>}
      {x && investment && (
        <p>
          Already in your portfolio. Enter your new total to update this
          holding.
        </p>
      )}
      <label>
        {investment
          ? "Total units owned"
          : x?.debt || modal.debt
            ? "Outstanding balance"
            : "Balance"}
        <input
          required
          type="number"
          inputMode="decimal"
          min="0"
          step="any"
          name="amount"
          placeholder="0"
          defaultValue={record ? (investment ? a.q : a.p) : undefined}
        />
      </label>
      <div className="caption">Currency</div>
      <Currency
        value={cur}
        units={units}
        disabled={!!x || investment}
        onChange={C}
      />
      {!x && modal.cat === "Cash" && (
        <p>Hold several currencies? Add each one as its own cash balance.</p>
      )}
      {x?.sms ? (
        <>
          <input type="hidden" name="day" value={date()} />
          <p>
            {x.sms.from.length ? "New SMS alerts" : "New transactions"} count
            from this balance. To correct an earlier date, use Reconcile
            balance.
          </p>
        </>
      ) : (
        <label>
          Valid from
          <input
            type="date"
            name="day"
            required
            defaultValue={record?.day || date()}
          />
        </label>
      )}
      <details>
        <summary>More options</summary>
        {(investment || x) && (
          <label>
            Display name
            <input name="name" defaultValue={label} />
          </label>
        )}
        {investment && (
          <label>
            Average cost per unit · {cur}
            <input
              type="number"
              min="0"
              step="any"
              name="cost"
              defaultValue={a?.cost || ""}
            />
          </label>
        )}
        <label>
          Category
          <select value={category} onChange={(e) => K(e.target.value)}>
            {[...new Set([cat, ...cats])].map((c) => (
              <option key={c}>{c}</option>
            ))}
            <option value="__new">New category…</option>
          </select>
        </label>
        {category === "__new" && (
          <input name="custom" placeholder="Category name" />
        )}
      </details>
      <button className="primary">
        Save {investment ? "holding" : "balance"}
      </button>
    </form>
  );
}
