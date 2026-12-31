import React, { useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileText,
  PenLine,
  Plus,
  Repeat,
  Search,
  Settings2,
  Split,
  Trash2,
  WalletCards,
  X,
} from "lucide-react";
import CategoryIcon, { ICONS } from "./category-icons";
import { CATEGORIES, categoriesOf, categoryOf, isBuiltIn } from "./categories";
import {
  chooseShop,
  chooseTx,
  dayText,
  deleteCategory,
  eligible,
  figures,
  followShop,
  inside,
  joinShop,
  money,
  monthOf,
  monthly,
  needsAnswer,
  previous,
  rename,
  setSplit,
  sort,
  spanName,
  step,
  suggestNames,
  unusual,
  yearOf,
} from "./spending";
import { removePlan, setPlan, splitPlan, subscriptions } from "./subscriptions";
import { ask } from "./sheet";

const plural = (n, word) => n + " " + word + (n === 1 ? "" : "s");
const outside = [
  { id: "own", name: "My own account", color: "#7fb4ff", icon: "own" },
  { id: "family", name: "Family", color: "#f0a7d6", icon: "family" },
  { id: "skip", name: "Not spending", color: "#a5a5af", icon: "skip" },
];
const kindText = {
  own: "Between your own accounts",
  family: "Family transfer",
  skip: "Not spending",
  cash: "Cash withdrawn. It counts when you spend it",
};
export const everyText = (n) =>
  ({ 1: "Monthly", 12: "Yearly", 24: "Every 2 years" })[n] ||
  "Every " + n + " months";
const hasBank = (i) => !i.sym && !i.investment && !i.debt;
/** Accounts that can hold payments or cash updates. */
export const spenders = (d, spent) =>
  d.items.filter((i) => hasBank(i) && spent.some((e) => e.item === i.id));
export const accountText = (d, ids) =>
  !ids
    ? "All accounts & cash"
    : ids
        .map((id) => d.items.find((i) => i.id === id)?.name)
        .filter(Boolean)
        .join(", ") || "No accounts";

const short = (v) =>
  v.toLocaleString("en", { notation: "compact", maximumSignificantDigits: 3 });
/**
 * Spending by month. In month view every month is here: swipe, then tap one.
 * In year view a swipe turns to the next or last year.
 */
function Bars({ list, view, setView, show, ctx }) {
  const { spent, today, rate } = ctx,
    box = useRef(),
    start = useRef(null),
    placed = useRef(false),
    [first, setFirst] = useState(null),
    roll = view.type === "month",
    since = useMemo(
      () => spent.reduce((a, e) => (e.day < a ? e.day : a), today),
      [spent, today],
    ),
    months = useMemo(() => {
      const all = monthly(list, view, today, rate, since);
      if (roll) return all;
      if (view.type === "dates")
        return figures(ctx.d, list, view, today, rate).months;
      return Array.from({ length: 12 }, (_, i) => {
        const from =
          view.from.slice(0, 4) + "-" + String(i + 1).padStart(2, "0") + "-01";
        return all.find((m) => m.from === from) || { from, total: 0 };
      });
    }, [list, view, today, rate, since]),
    at = months.findIndex((m) => m.from === view.from),
    // Bars are measured against the months on screen, so one large month far
    // away does not flatten the rest.
    seen = roll
      ? months.slice(first ?? -6, first == null ? undefined : first + 7)
      : months,
    top = Math.max(...seen.map((m) => m.total), 1),
    width = () => {
      const [a, b] = box.current.children;
      return b ? b.offsetLeft - a.offsetLeft : 1;
    };
  useLayoutEffect(() => {
    if (!roll || !box.current) return void (placed.current = false);
    const w = width(),
      el = box.current,
      left = Math.round(el.scrollLeft / w);
    if (!placed.current || at < left || at > left + 5)
      el.scrollTo({
        left: (at - (at > months.length - 4 ? 5 : 3)) * w,
        behavior:
          placed.current &&
          !matchMedia("(prefers-reduced-motion: reduce)").matches
            ? "smooth"
            : "instant",
      });
    placed.current = true;
    setFirst(Math.round(el.scrollLeft / w));
  }, [roll, view.from, months.length]);
  if (months.length < 2) return null;
  const turn = (e) => {
    if (!start.current) return;
    const move = e.changedTouches[0].clientX - start.current.x;
    const vertical = Math.abs(e.changedTouches[0].clientY - start.current.y);
    start.current = null;
    if (
      view.type !== "year" ||
      Math.abs(move) < vertical * 1.5 ||
      Math.abs(move) < 50
    )
      return;
    const next = step(view, move > 0 ? -1 : 1);
    if (next.from <= today && next.to >= since) setView({ ...view, ...next });
  };
  return (
    <div
      ref={box}
      className={"months" + (roll ? " roll" : months.length > 7 ? " many" : "")}
      onScroll={
        roll
          ? (e) => setFirst(Math.round(e.currentTarget.scrollLeft / width()))
          : undefined
      }
      onTouchStart={(e) =>
        (start.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })
      }
      onTouchEnd={turn}
    >
      {months.map((m) => {
        const name = new Date(m.from).toLocaleDateString("en-GB", {
            timeZone: "UTC",
            month: !roll && months.length > 7 ? "narrow" : "short",
          }),
          on = roll && view.from === m.from;
        return (
          <button
            key={m.from}
            type="button"
            className={on ? "on" : ""}
            aria-pressed={on}
            aria-label={
              spanName({ type: "month", ...m }) + ", " + show(m.total)
            }
            onClick={() => setView({ ...view, ...monthOf(m.from) })}
          >
            <small>
              {m.total > 0 && show(1) !== "••••" ? short(m.total) : ""}
            </small>
            <span
              style={{
                height: Math.max(
                  2,
                  Math.min(1, Math.max(0, m.total) / top) * 78,
                ),
              }}
            />
            <small>
              {name}
              {roll && m.from.slice(5, 7) === "01"
                ? " ’" + m.from.slice(2, 4)
                : ""}
            </small>
          </button>
        );
      })}
    </div>
  );
}
/** A ranked bar with an icon, used for categories and shops. */
function Rank({
  cat,
  name,
  note,
  total,
  max,
  share,
  show,
  onClick,
  tick,
  ...rest
}) {
  const Row = onClick ? "button" : "div",
    row = (
      <Row
        className={"entry rank" + (tick && !tick.on ? " off" : "")}
        onClick={onClick}
        {...rest}
      >
        <CategoryIcon cat={cat} />
        <div className="grow">
          <div className="row">
            <span>{name}</span>
            <b>{show(total)}</b>
          </div>
          <div className="track">
            <div
              style={{
                width: Math.max(0, Math.min(100, (100 * total) / max)) + "%",
                background: cat.color,
              }}
            />
          </div>
          <small>{(share == null ? "" : share + "% · ") + note}</small>
        </div>
      </Row>
    );
  return tick ? (
    <div className="ticked">
      <input
        type="checkbox"
        aria-label={"Count " + name}
        checked={tick.on}
        onChange={tick.set}
      />
      {row}
    </div>
  ) : (
    row
  );
}
function PaymentRow({ e, d, show, open, note }) {
  const cat =
    outside.find((o) => o.id === e.kind) ||
    (e.kind === "cash" ? categoryOf(d, "cash") : categoryOf(d, e.cat));
  return (
    <button
      className={"entry" + (e.left ? " off" : "")}
      onClick={() => open({ kind: "x-pay", eid: e.id })}
    >
      <CategoryIcon cat={cat} />
      <div className="grow">
        {e.name || "No name"}
        <small>
          {dayText(e.day)} · {note || cat.name}
          {e.once ? " · One-time" : ""}
          {e.refund ? " · Refund" : ""}
          {e.of ? " · Part of " + show(e.whole.usd) : ""}
          {e.left ? " · Left out" : ""}
        </small>
      </div>
      <div className={"right" + (e.usd < 0 ? " pos" : "")}>{show(e.usd)}</div>
    </button>
  );
}
/** Compares with the period before, in words. */
export function Change({ f, view, today, show }) {
  if (f.before == null) return null;
  const before = previous(view, today),
    diff = f.total - f.before,
    name =
      view.type === "dates"
        ? "the " +
          Math.round(
            (Date.parse(view.to) - Date.parse(view.from)) / 86400000 + 1,
          ) +
          " days before"
        : view.type === "year"
          ? before.from.slice(0, 4)
          : new Date(before.from).toLocaleDateString("en-GB", {
              timeZone: "UTC",
              month: "long",
            });
  return (
    <small>
      {Math.abs(diff) < 1 ? (
        "Same as "
      ) : (
        <>
          <span className={diff > 0 ? "neg" : "pos"}>
            {show(Math.abs(diff))} {diff > 0 ? "more" : "less"}
          </span>{" "}
          than{" "}
        </>
      )}
      {f.part ? "the same days in " : ""}
      {name}
    </small>
  );
}
/** What is left out of a total, in words. */
export const leftText = (f, d, show) => {
  const names = (f.off || []).map((c) => c.name || categoryOf(d, c.id).name),
    n = new Set((f.left || []).map((e) => e.id.split("#")[0])).size,
    parts = [
      ...(names.length > 3 ? [names.length + " categories"] : names),
      ...(n ? [plural(n, "payment")] : []),
    ],
    sum =
      (f.off || []).reduce((s, c) => s + c.total, 0) +
      (f.left || []).reduce((s, e) => s + e.amount, 0);
  return parts.length ? "Without " + parts.join(", ") + " · " + show(sum) : "";
};
/**
 * Everything below the total. Reports pass saved figures and no `open`.
 * `tick(id)` leaves a category out or puts it back; `more(id)` is shown under
 * a category that was tapped.
 */
export function Breakdown({ f, d, show, open, tick, more, extra }) {
  const [all, setAll] = useState(false),
    [opened, setOpened] = useState(null),
    off = f.off || [],
    rows = tick
      ? [
          ...f.cats.map((c) => ({ ...c, on: true })),
          ...off.map((c) => ({ ...c, on: false })),
          // Every payment in it was left out: keep it, to put them back.
          ...[...new Set((more ? f.left || [] : []).map((e) => e.cat))]
            .filter((id) => ![...f.cats, ...off].some((c) => c.id === id))
            .map((id) => ({ id, total: 0, n: 0, on: true })),
        ].sort((a, b) => b.total - a.total)
      : f.cats,
    look = (c) => (c.name ? c : { ...categoryOf(d, c.id), ...c }),
    positive = f.cats.reduce((s, c) => s + Math.max(0, c.total), 0) || 1,
    max = Math.max(...rows.map((c) => c.total), 1),
    shops = all ? f.shops : f.shops.slice(0, 5),
    catOf = (id) => {
      const saved = f.cats.find((c) => c.id === id && c.name);
      return saved || categoryOf(d, id);
    },
    moved = [
      ["Moved to my own accounts", f.moved.own, "Not counted as spending"],
      ["Sent to family", f.moved.family, "Not counted as spending"],
      ["Other, not spending", f.moved.skip, ""],
      [
        "Cash withdrawn",
        f.moved.cash,
        f.moved.pending > 0
          ? show(f.moved.pending) + " of it is not in a cash update yet"
          : "Counted when the cash is spent",
      ],
    ].filter(([, v]) => v > 0);
  const line = (e) => {
    const Row = open ? "button" : "div";
    return (
      <Row
        key={e.id}
        className="entry"
        onClick={open && (() => open({ kind: "x-pay", eid: e.id }))}
      >
        <CategoryIcon cat={catOf(e.cat)} />
        <div className="grow">
          {e.name}
          <small>{dayText(e.day)}</small>
        </div>
        <div className="right">{show(e.amount)}</div>
      </Row>
    );
  };
  return (
    <>
      {(rows.length > 0 || off.length > 0) && (
        <>
          <div className="row">
            <h2>Where it went</h2>
            {extra}
          </div>
          <section>
            {rows.map((c) => (
              <React.Fragment key={c.id}>
                <Rank
                  tick={tick && { on: c.on, set: () => tick(c.id) }}
                  aria-expanded={more ? opened === c.id : undefined}
                  cat={look(c)}
                  name={look(c).name}
                  note={
                    c.cash && c.id === "cash"
                      ? "From your cash updates"
                      : plural(c.n, "payment")
                  }
                  share={
                    tick && !c.on
                      ? null
                      : Math.round((100 * Math.max(0, c.total)) / positive)
                  }
                  {...{ total: c.total, max, show }}
                  onClick={
                    more
                      ? () => setOpened(opened === c.id ? null : c.id)
                      : open && (() => open({ kind: "x-cat", cid: c.id }))
                  }
                />
                {more && opened === c.id && more(c.id, c.on)}
              </React.Fragment>
            ))}
          </section>
        </>
      )}
      {f.shops.length > 0 && (
        <>
          <h2>Top shops</h2>
          <section>
            {shops.map((s) => (
              <Rank
                key={s.key}
                cat={catOf(s.cat)}
                name={s.name}
                note={plural(s.n, "payment")}
                max={Math.max(f.shops[0].total, 1)}
                {...{ total: s.total, show }}
                onClick={open && (() => open({ kind: "x-shop", shop: s.key }))}
              />
            ))}
            {!all && f.shops.length > 5 && (
              <button onClick={() => setAll(true)}>Show more</button>
            )}
          </section>
        </>
      )}
      {f.left?.length > 0 && (
        <>
          <div className="row">
            <h2>Left out</h2>
            <b>{show(f.left.reduce((s, e) => s + e.amount, 0))}</b>
          </div>
          <section>{f.left.map(line)}</section>
        </>
      )}
      {f.once.length > 0 && (
        <>
          <div className="row">
            <h2>One-time costs</h2>
            <b>{show(f.once.reduce((s, e) => s + e.amount, 0))}</b>
          </div>
          <section>{f.once.map(line)}</section>
        </>
      )}
      {moved.length > 0 && (
        <>
          <h2>Money moved</h2>
          <section>
            {moved.map(([name, v, note]) => (
              <div className="entry" key={name}>
                <div className="grow">
                  {name}
                  {note && <small>{note}</small>}
                </div>
                <b>{show(v)}</b>
              </div>
            ))}
          </section>
        </>
      )}
    </>
  );
}
/** With `open`, months are chosen on the chart or in a list, not with arrows. */
export function Period({ view, setView, today, open }) {
  const dates = async () => {
    const pick = await ask({
      title: "Choose dates",
      dates: {
        from: view.from,
        to: view.to < today ? view.to : today,
        max: today,
      },
      action: "Show",
    });
    if (pick) setView({ ...view, type: "dates", ...pick });
  };
  const inView = view.from <= today && today <= view.to ? today : view.from;
  return (
    <>
      <div className="tabs">
        {[
          ["month", "Month", () => setView({ ...view, ...monthOf(inView) })],
          ["year", "Year", () => setView({ ...view, ...yearOf(inView) })],
          ["dates", "Dates", dates],
        ].map(([type, label, on]) => (
          <button
            key={type}
            type="button"
            className={view.type === type ? "on" : ""}
            onClick={on}
          >
            {type === "dates" && <CalendarDays />}
            {label}
          </button>
        ))}
      </div>
      {open && view.type === "month" ? (
        <div className="row period">
          <button
            type="button"
            className="when"
            onClick={() => open({ kind: "x-when" })}
          >
            {spanName(view)} <ChevronDown />
          </button>
          {inView !== today && (
            <button
              type="button"
              className="now"
              onClick={() => setView({ ...view, ...monthOf(today) })}
            >
              This month
            </button>
          )}
        </div>
      ) : (
        <div className="row period">
          <button
            type="button"
            aria-label="Earlier"
            onClick={() => setView({ ...view, ...step(view, -1) })}
          >
            <ChevronLeft />
          </button>
          <strong>{spanName(view)}</strong>
          <button
            type="button"
            aria-label="Later"
            disabled={view.to >= today}
            onClick={() => setView({ ...view, ...step(view, 1) })}
          >
            <ChevronRight />
          </button>
        </div>
      )}
    </>
  );
}
/** All months in a list, to jump straight to one. */
function When({ ctx }) {
  const { spent, view, setView, today, show, rate, back } = ctx,
    since = spent.reduce((a, e) => (e.day < a ? e.day : a), today),
    all = monthly(spent, view, today, rate, since),
    years = [...new Set(all.map((m) => m.from.slice(0, 4)))].reverse();
  return (
    <>
      <h2>Choose a month</h2>
      {years.map((y) => (
        <React.Fragment key={y}>
          <h4>{y}</h4>
          <section className="when-grid">
            {all
              .filter((m) => m.from.startsWith(y))
              .map((m) => (
                <button
                  key={m.from}
                  aria-pressed={view.type === "month" && view.from === m.from}
                  onClick={() => {
                    setView({ ...view, ...monthOf(m.from) });
                    back();
                  }}
                >
                  {new Date(m.from).toLocaleDateString("en-GB", {
                    timeZone: "UTC",
                    month: "short",
                  })}
                  <small>
                    {show(1) === "••••"
                      ? ""
                      : m.total > 0
                        ? short(m.total)
                        : "–"}
                  </small>
                </button>
              ))}
          </section>
        </React.Fragment>
      ))}
    </>
  );
}
export function AccountPicks({ d, spent, ids, set }) {
  const list = spenders(d, spent),
    on = (id) => !ids || ids.includes(id);
  return (
    <section>
      <label className="entry">
        All accounts & cash
        <input type="checkbox" checked={!ids} onChange={() => set(null)} />
      </label>
      {list.map((i) => (
        <label className="entry" key={i.id}>
          <div className="grow">
            {i.name}
            <small>
              {i.cat} · {i.cur}
            </small>
          </div>
          <input
            type="checkbox"
            checked={on(i.id)}
            onChange={() => {
              const now = list.filter((v) => on(v.id)).map((v) => v.id),
                next = now.includes(i.id)
                  ? now.filter((v) => v !== i.id)
                  : [...now, i.id];
              // Keeps at least one, and "all" stays all when accounts are added.
              if (next.length) set(next.length === list.length ? null : next);
            }}
          />
        </label>
      ))}
    </section>
  );
}

export function Expenses({ ctx }) {
  const { d, spent, view, setView, today, show, open, change, rates } = ctx;
  const [choosing, setChoosing] = useState(false),
    f = useMemo(
      () => figures(d, spent, view, today, ctx.rate),
      [d, spent, view, today, ctx.rate],
    ),
    without = view.off?.cats || [],
    skip = (cats) => setView({ ...view, off: cats.length ? { cats } : null }),
    me = useMemo(
      () => (d.demo || money(d).names ? "" : suggestNames(d, rates)),
      [d],
    ),
    answer = (names) => change((d) => ({ ...d, money: { ...d.money, names } }));
  if (!spent.length)
    return (
      <section>
        <h2>See where your money goes</h2>
        <p>
          {d.demo
            ? "The sample portfolio has no payments. Start your own ledger to track expenses."
            : "Link your bank's text alerts, add a transaction to a bank account, or update your cash balance. Your spending then appears here."}
        </p>
      </section>
    );
  const empty = !f.n && !f.once.length && !f.ask.n && !f.off.length;
  return (
    <>
      <Period {...{ view, setView, today, open }} />
      <button className="choice" onClick={() => open({ kind: "x-accounts" })}>
        <WalletCards />
        {accountText(d, view.ids)}
        <ChevronRight />
      </button>
      {me && (
        <section className="notice">
          <strong>Is {me} you?</strong>
          <p>Money sent to your own name is then not counted as spending.</p>
          <div className="row">
            <button onClick={() => answer([])}>No</button>
            <button onClick={() => answer([me])}>Yes, that's me</button>
          </div>
        </section>
      )}
      <section className="spent">
        <small>Spent{view.once ? ", with one-time costs" : ""}</small>
        <h1>{show(f.total)}</h1>
        <Change {...{ f, view, today, show }} />
        {leftText(f, d, show) && (
          <small>
            {leftText(f, d, show)}
            {without.length > 0 && (
              <>
                {" · "}
                <button className="inline" onClick={() => skip([])}>
                  Count all categories
                </button>
              </>
            )}
          </small>
        )}
        <Bars {...{ list: spent, view, setView, show, ctx }} />
      </section>
      {f.ask.n > 0 && (
        <button
          className="card notice sorting"
          onClick={() => open({ kind: "x-sort" })}
        >
          <div className="grow">
            <strong>
              {plural(f.ask.n, "payment")} need{f.ask.n === 1 ? "s" : ""} a
              category
            </strong>
            <small>{show(f.ask.total)} · Tap to sort</small>
          </div>
          <ChevronRight />
        </button>
      )}
      {empty && <p>No spending in these dates.</p>}
      <div className="pair">
        <button className="add" onClick={() => open({ kind: "x-subs" })}>
          <Repeat /> Subscriptions
        </button>
        <button className="add" onClick={() => open({ kind: "x-reports" })}>
          <FileText /> Reports
        </button>
      </div>
      <button className="choice" onClick={() => open({ kind: "x-find" })}>
        <Search />
        Search payments
        <ChevronRight />
      </button>
      <Breakdown
        {...{ f, d, show, open }}
        tick={
          choosing || without.length
            ? (id) =>
                skip(
                  without.includes(id)
                    ? without.filter((v) => v !== id)
                    : [...without, id],
                )
            : undefined
        }
        extra={
          <button
            onClick={() => {
              if (choosing || without.length) skip([]);
              setChoosing(!choosing && !without.length);
            }}
          >
            {choosing || without.length ? "Count all" : "Choose"}
          </button>
        }
      />
      <section>
        <label className="entry">
          Include one-time costs
          <input
            type="checkbox"
            checked={view.once}
            onChange={() => setView({ ...view, once: !view.once })}
          />
        </label>
        <button className="entry" onClick={() => open({ kind: "repairs" })}>
          <Search />
          Fix payment details
          <ChevronRight />
        </button>
        <button className="entry" onClick={() => open({ kind: "x-set" })}>
          <Settings2 />
          Categories & names
          <ChevronRight />
        </button>
      </section>
    </>
  );
}

function CategoryGrid({ d, spent = [], active, pick, more = [], create }) {
  const [find, setFind] = useState(""),
    every = [...categoriesOf(d), ...more],
    usual = useMemo(() => {
      const n = new Map();
      for (const e of spent)
        if (e.kind === "spend" && e.cat && e.cat !== "cash")
          n.set(e.cat, (n.get(e.cat) || 0) + 1);
      return [...n]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([id]) => id);
    }, []),
    word = find.trim().toLowerCase(),
    tile = (c) => (
      <button
        key={c.id}
        type="button"
        aria-pressed={active === c.id}
        onClick={() => pick(c.id)}
      >
        <CategoryIcon cat={c} size={44} />
        {c.name}
      </button>
    ),
    found = every.filter((c) => c.name.toLowerCase().includes(word)),
    top = usual.map((id) => every.find((c) => c.id === id)).filter(Boolean);
  return (
    <>
      <input
        type="search"
        className="find"
        aria-label="Find a category"
        placeholder="Find a category"
        value={find}
        onChange={(e) => setFind(e.target.value)}
        // Inside a form, Enter must not save it.
        onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
      />
      {!word && top.length > 3 && (
        <>
          <small>Used most</small>
          <div className="cat-grid">{top.map(tile)}</div>
          <small>All</small>
        </>
      )}
      {!found.length && <p>No category with this name.</p>}
      <div className="cat-grid">
        {found.map(tile)}
        {create && (
          <button type="button" onClick={create}>
            <span className="cat-icon plus">
              <Plus />
            </span>
            New category
          </button>
        )}
      </div>
    </>
  );
}
/**
 * Picks a category for one payment, or for every payment from its shop.
 * With `whole`, always for the shop.
 */
function Sorter({ e, ctx, done, whole }) {
  const { d, spent, change, toast, open } = ctx,
    [all, setAll] = useState(whole || (!!e.shop && !e.alone)),
    big = !whole && ctx.unusual(e),
    [once, setOnce] = useState(false),
    usual =
      e.shop && spent.find((v) => v.shop === e.shop && !v.alone && !v.part);
  function pick(id) {
    const other = outside.some((o) => o.id === id),
      to = other ? { kind: id } : { cat: id };
    change((d) => {
      const next = whole
        ? chooseShop(d, e.shop, {
            cat: other ? undefined : id,
            kind: other ? id : "spend",
          })
        : sort(d, e, to, all);
      return once ? chooseTx(next, e.id, { once: true }) : next;
    });
    toast(
      (other ? outside.find((o) => o.id === id) : categoryOf(d, id)).name +
        (all ? " · every payment from " + e.shopName : " · only this payment"),
    );
    done?.();
  }
  return (
    <>
      {e.shop && !whole && (
        <>
          <div className="tabs">
            <button
              type="button"
              className={all ? "on" : ""}
              aria-pressed={all}
              onClick={() => setAll(true)}
            >
              All from this shop
            </button>
            <button
              type="button"
              className={all ? "" : "on"}
              aria-pressed={!all}
              onClick={() => setAll(false)}
            >
              Only this payment
            </button>
          </div>
          <small>
            {all
              ? "Every payment from " +
                e.shopName +
                " gets the category you tap, except ones you chose alone."
              : "Other payments from " + e.shopName + " stay as they are."}
          </small>
          {e.alone && usual && (
            <button
              type="button"
              className="entry"
              onClick={() => {
                change((d) => followShop(d, [e]));
                done?.();
              }}
            >
              Same as the shop
              <b>
                {
                  (
                    outside.find((o) => o.id === usual.kind) ||
                    categoryOf(d, usual.cat)
                  ).name
                }
              </b>
            </button>
          )}
        </>
      )}
      {big && (
        <label className="entry">
          <div className="grow">
            One-time cost
            <small>Much larger than your usual payments</small>
          </div>
          <input
            type="checkbox"
            checked={once}
            onChange={() => setOnce(!once)}
          />
        </label>
      )}
      <CategoryGrid
        {...{ d, spent, pick }}
        active={e.kind === "spend" ? e.cat : e.kind}
        more={outside}
        create={() => open({ kind: "x-category" })}
      />
    </>
  );
}

function SortList({ ctx }) {
  const { d, spent, view } = ctx,
    [scope, setScope] = useState("These dates"),
    [picked, setPicked] = useState(null),
    [shown, setShown] = useState(40);
  const list = spent
      .filter(needsAnswer)
      .filter(scope === "All" ? () => true : inside(view)),
    groups = new Map();
  for (const e of list) {
    const key = e.shop || e.id;
    groups.set(key, [...(groups.get(key) || []), e]);
  }
  const total = (a) => a.reduce((s, e) => s + e.usd, 0),
    rows = [...groups].sort((a, b) => total(b[1]) - total(a[1]));
  return (
    <>
      <h2>Needs a category</h2>
      <div className="tabs">
        {["These dates", "All"].map((t) => (
          <button
            key={t}
            className={scope === t ? "on" : ""}
            onClick={() => setScope(t)}
          >
            {t}
          </button>
        ))}
      </div>
      {!rows.length && <p>All sorted. Nothing is waiting here.</p>}
      {rows.slice(0, shown).map(([key, a]) => {
        const e = a.reduce((m, v) => (v.usd > m.usd ? v : m));
        return (
          <section key={key} className="tx">
            <button
              className="entry"
              aria-expanded={picked === key}
              onClick={() =>
                e.over
                  ? ctx.open({ kind: "x-split", eid: e.id })
                  : setPicked(picked === key ? null : key)
              }
            >
              <div className="grow">
                {e.name || "No name"}
                <small>
                  {a.length > 1 ? plural(a.length, "payment") : dayText(e.day)}{" "}
                  ·{" "}
                  {e.kind === "ask"
                    ? "Spending or a transfer?"
                    : e.over
                      ? "The split is more than was spent"
                      : d.items.find((i) => i.id === e.item)?.name}
                </small>
              </div>
              <div className="right">{ctx.usd(total(a))}</div>
            </button>
            {picked === key && (
              <Sorter e={e} ctx={ctx} done={() => setPicked(null)} />
            )}
          </section>
        );
      })}
      {rows.length > shown && (
        <button onClick={() => setShown(shown + 40)}>Show more</button>
      )}
    </>
  );
}
function Payments({ list, ctx, title = "Payments" }) {
  const [shown, setShown] = useState(30);
  if (!list.length) return null;
  return (
    <>
      <h2>{title}</h2>
      <section>
        {list.slice(0, shown).map((e) => (
          <PaymentRow key={e.id} {...{ e, ...ctx }} show={ctx.usd} />
        ))}
        {list.length > shown && (
          <button onClick={() => setShown(shown + 60)}>Show more</button>
        )}
      </section>
    </>
  );
}

/** Finds payments by name, category, note or amount. */
function Find({ ctx }) {
  const { d, spent, view, usd, rate } = ctx,
    [text, setText] = useState(""),
    [scope, setScope] = useState("All dates"),
    words = text.toLowerCase().replace(/,/g, "").split(/\s+/).filter(Boolean),
    list = spent
      .filter(scope === "All dates" ? () => true : inside(view))
      .filter((e) => {
        const about = [
          e.name,
          e.shopName,
          e.t?.who,
          e.t?.identity?.name,
          e.kind === "spend"
            ? categoryOf(d, e.cat).name
            : outside.find((o) => o.id === e.kind)?.name,
          Math.abs(e.amount),
          Math.round(Math.abs(e.usd * rate)),
        ]
          .join(" ")
          .toLowerCase();
        return words.every((w) => about.includes(w));
      }),
    total = list
      .filter((e) => e.kind === "spend")
      .reduce((s, e) => s + e.usd, 0);
  return (
    <>
      <h2>Search payments</h2>
      <input
        type="search"
        className="find"
        autoFocus
        aria-label="Search payments"
        placeholder="Shop, category or amount"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <div className="tabs">
        {["All dates", spanName(view)].map((t, i) => (
          <button
            key={i}
            className={(scope === "All dates") === !i ? "on" : ""}
            onClick={() => setScope(i ? "These" : "All dates")}
          >
            {t}
          </button>
        ))}
      </div>
      {list.length ? (
        <small>
          {plural(list.length, "payment")} · {usd(total)} spent
        </small>
      ) : (
        <p>Nothing found.</p>
      )}
      <Payments key={text + scope} {...{ list, ctx }} />
    </>
  );
}
function CategoryPage({ modal, ctx }) {
  const { d, spent, view, setView, today, show, open, rate } = ctx,
    cat = categoryOf(d, modal.cid),
    mine = spent.filter((e) => e.kind === "spend" && e.cat === modal.cid),
    // Unticking it on the Expenses page does not empty its own page.
    own = { ...view, off: null },
    f = figures(d, mine, own, today, rate),
    list = mine.filter(inside(view)).filter(eligible(view));
  return (
    <>
      <div className="center">
        <CategoryIcon cat={cat} size={56} />
        <h2 className="title">{cat.name}</h2>
        <h1>{show(f.total)}</h1>
        <small>{spanName(view)}</small>
        <small>
          {plural(f.n, "payment")}
          {f.n > 1 ? " · Average " + show(f.total / f.n) : ""}
        </small>
        <Change {...{ f, view, today, show }} />
      </div>
      <section>
        <Bars
          {...{
            list: mine,
            view: own,
            setView: (v) => setView({ ...v, off: view.off }),
            show,
            ctx,
          }}
        />
      </section>
      {modal.cid === "subs" && (
        <button className="add" onClick={() => open({ kind: "x-subs" })}>
          <Repeat /> See how often each repeats
        </button>
      )}
      {f.shops.length > 0 && (
        <>
          <h2>Shops</h2>
          <section>
            {f.shops.map((s) => (
              <Rank
                key={s.key}
                {...{ cat, show }}
                name={s.name}
                total={s.total}
                max={Math.max(f.shops[0].total, 1)}
                share={
                  f.total > 0
                    ? Math.round((100 * Math.max(0, s.total)) / f.total)
                    : null
                }
                note={plural(s.n, "payment")}
                onClick={() => open({ kind: "x-shop", shop: s.key })}
              />
            ))}
          </section>
        </>
      )}
      <Payments {...{ list, ctx }} />
    </>
  );
}
function ShopPage({ modal, ctx }) {
  const { d, spent, view, setView, today, show, open, change, rate, back } =
      ctx,
    mine = spent.filter((e) => e.shop === modal.shop),
    [moving, setMoving] = useState(false);
  if (!mine.length) return <p>No payments here any more.</p>;
  const pays = mine.filter((e) => e.kind === "spend"),
    own = { ...view, off: null },
    f = figures(d, pays, own, today, rate),
    list = mine.filter(inside(view)),
    saved = money(d).shops?.[modal.shop],
    first = mine.find((e) => !e.alone && !e.part) || mine[0],
    different = mine.filter((e) => e.alone),
    name = first.shopName,
    kind = outside.find((o) => o.id === saved?.kind),
    others = [
      ...new Map(
        spent
          .filter((e) => e.shop && e.shop !== modal.shop)
          .map((e) => [e.shop, e.shopName]),
      ),
    ].sort((a, b) => a[1].localeCompare(b[1]));
  return (
    <>
      <div className="center">
        <CategoryIcon cat={kind || categoryOf(d, first.cat)} size={56} />
        <h2 className="title">
          {name}
          <button
            aria-label="Rename"
            onClick={async () => {
              const next = await ask({
                title: "Rename " + name,
                text: "Leave it empty to use the bank's name.",
                input: name,
                optional: true,
                action: "Save",
              });
              if (next !== false)
                change((d) =>
                  chooseShop(d, modal.shop, { name: next || undefined }),
                );
            }}
          >
            <PenLine />
          </button>
        </h2>
        <h1>{show(f.total)}</h1>
        <small>{spanName(view)}</small>
        <small>
          {plural(f.n, "payment")}
          {f.n > 1 ? " · Average " + show(f.total / f.n) : ""} ·{" "}
          {new Set(pays.filter((e) => !e.refund).map((e) => e.of || e.id)).size}{" "}
          in total
        </small>
      </div>
      <section>
        <Bars
          {...{
            list: pays,
            view: own,
            setView: (v) => setView({ ...v, off: view.off }),
            show,
            ctx,
          }}
        />
      </section>
      <section>
        <button className="entry" onClick={() => setMoving(!moving)}>
          Category<b>{kind?.name || categoryOf(d, first.cat).name}</b>
          <ChevronRight />
        </button>
        {moving && (
          <Sorter whole e={first} ctx={ctx} done={() => setMoving(false)} />
        )}
        {different.length > 0 && different.length < mine.length && (
          <div className="entry">
            <div className="grow">
              {plural(different.length, "payment")} with{" "}
              {different.length === 1 ? "its" : "their"} own category
              <small>Chosen for that payment only</small>
            </div>
            <button
              onClick={async () =>
                (await ask({
                  title: "Use one category for all?",
                  text:
                    "Every payment from " +
                    name +
                    " then follows the shop's category.",
                  action: "Use for all",
                })) && change((d) => followShop(d, different))
              }
            >
              Use one for all
            </button>
          </div>
        )}
        <button
          className="entry"
          onClick={() => open({ kind: "x-sub", shop: modal.shop })}
        >
          <Repeat />
          Repeats regularly
          <ChevronRight />
        </button>
        {others.length > 0 && (
          <label>
            Same shop as
            <select
              value=""
              onChange={async (e) => {
                const into = e.target.value,
                  other = others.find(([k]) => k === into)[1];
                if (
                  await ask({
                    title: "Join " + name + " with " + other + "?",
                    text:
                      "They count as one shop from now on, in the category of " +
                      other +
                      ".",
                    action: "Join",
                  })
                ) {
                  change((d) => joinShop(d, modal.shop, into));
                  back();
                }
              }}
            >
              <option value="" disabled>
                Choose a shop to join
              </option>
              {others.map(([k, n]) => (
                <option key={k} value={k}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        )}
      </section>
      <Payments {...{ list, ctx }} />
    </>
  );
}
function PaymentPage({ modal, ctx }) {
  const { d, spent, fmt, usd, change, open } = ctx,
    e =
      spent.find((e) => e.id === modal.eid) ||
      spent.find((e) => e.of === modal.eid),
    item = d.items.find((i) => i.id === e?.item),
    [moving, setMoving] = useState(!!e && needsAnswer(e));
  if (!e) return <p>This payment changed. Go back to see the current list.</p>;
  const key = e.of || e.id,
    parts = e.of ? spent.filter((v) => v.of === e.of) : [],
    edit = async () => {
      const answer = await ask({
        title: "Rename payment",
        text:
          (e.note
            ? "This is the name of this part."
            : "Leave it empty to use the " +
              (e.t ? "bank's" : "usual") +
              " name.") + " You can change it again any time.",
        input: e.label || e.name,
        optional: true,
        action: "Save",
        check: {
          label: e.shop ? "Use for every payment from " + e.shopName : "",
          on: false,
          hidden: !e.shop || !!e.part,
        },
      });
      if (answer) change((d) => rename(d, e, answer.text, answer.check));
    };
  const cash = e.cash != null;
  return (
    <>
      <div className="center">
        <CategoryIcon
          cat={outside.find((o) => o.id === e.kind) || categoryOf(d, e.cat)}
          size={56}
        />
        <h2 className="title">
          {e.name || "No name"}
          <button aria-label="Rename" onClick={edit}>
            <PenLine />
          </button>
        </h2>
        <h1>{fmt(e.amount, e.cur)}</h1>
        {e.of && (
          <small>
            Part of a payment of {fmt(Math.abs(e.whole.amount), e.cur)}
          </small>
        )}
        {e.cur !== d.base && <small>About {usd(e.usd)}</small>}
        <small>
          {dayText(e.day)} · {item?.name}
        </small>
        {e.t?.identity && e.t.identity.name !== e.name && (
          <small>Identified as {e.t.identity.name}</small>
        )}
        {e.t?.who && e.t.who !== e.name && <small>Bank text: {e.t.who}</small>}
        {e.t?.copy && (
          <button
            className="entry"
            onClick={() => open({ kind: "repairs", eid: e.t.id })}
          >
            Fix payment details
            <ChevronRight />
          </button>
        )}
        {e.refund && <small>Money back. It lowers this category.</small>}
        {e.refunded && <small>This payment was refunded.</small>}
        {kindText[e.kind] && <small>{kindText[e.kind]}</small>}
        {e.kind === "ask" && (
          <small>
            Your balance went down between {dayText(e.since)} and{" "}
            {dayText(e.day)}. Choose what it was.
          </small>
        )}
        {e.left && <small className="warn">Left out of your totals</small>}
      </div>
      {!cash && e.kind !== "cash" && (
        <section>
          {!e.part && (
            <button
              className="entry"
              aria-expanded={moving}
              onClick={() => setMoving(!moving)}
            >
              Category
              <b>
                {
                  (outside.find((o) => o.id === e.kind) || categoryOf(d, e.cat))
                    .name
                }
              </b>
              <ChevronDown />
            </button>
          )}
          {!e.part && moving && (
            <Sorter
              key={e.shop + e.id}
              e={e}
              ctx={ctx}
              done={() => setMoving(false)}
            />
          )}
          {e.kind === "spend" && e.t && !e.refund && (
            <button
              className="entry"
              onClick={() => open({ kind: "x-split", eid: key })}
            >
              <Split />
              <div className="grow">
                {parts.length ? "Change the split" : "Split over categories"}
                <small>
                  {parts.length
                    ? parts
                        .map(
                          (v) =>
                            (v.kind === "skip"
                              ? "Not spending"
                              : categoryOf(d, v.cat).name) +
                            " " +
                            fmt(v.amount, v.cur),
                        )
                        .join(" · ")
                    : "When one payment was for different things"}
                </small>
              </div>
              <ChevronRight />
            </button>
          )}
        </section>
      )}
      {e.kind === "spend" && (
        <section>
          <label className="entry">
            <div className="grow">
              Count in totals
              <small>Turn off to leave it out of every month and report</small>
            </div>
            <input
              type="checkbox"
              checked={!e.left}
              onChange={() => change((d) => chooseTx(d, key, { out: !e.left }))}
            />
          </label>
        </section>
      )}
      {cash ? (
        <section>
          <p>
            You spent {fmt(e.cash, e.cur)} in cash between {dayText(e.since)}{" "}
            and {dayText(e.day)}.
          </p>
          <button
            className="primary"
            onClick={() =>
              open({ kind: "x-split", eid: e.split || e.id.split("#")[0] })
            }
          >
            Say what it was spent on
          </button>
        </section>
      ) : e.kind === "cash" ? (
        <p>
          {e.pending
            ? "Update your cash balance to count what you spent."
            : "Already part of a later cash update."}
        </p>
      ) : (
        <>
          <section>
            <label className="entry">
              <div className="grow">
                One-time cost
                <small>Kept apart from your usual spending</small>
              </div>
              <input
                type="checkbox"
                checked={e.once}
                onChange={() =>
                  change((d) => chooseTx(d, key, { once: !e.once }))
                }
              />
            </label>
            {e.shop && (
              <button
                className="entry"
                onClick={() => open({ kind: "x-shop", shop: e.shop })}
              >
                All payments here
                <ChevronRight />
              </button>
            )}
            {e.shop && e.kind === "spend" && (
              <button
                className="entry"
                onClick={() => open({ kind: "x-sub", shop: e.shop })}
              >
                <Repeat />
                Repeats regularly
                <ChevronRight />
              </button>
            )}
          </section>
        </>
      )}
    </>
  );
}

function SplitPage({ modal, ctx }) {
  const { d, spent, fmt, change, back, toast } = ctx,
    e = spent.find(
      (e) => e.id === modal.eid || e.split === modal.eid || e.of === modal.eid,
    ),
    [lines, setLines] = useState(() =>
      (money(d).splits?.[modal.eid] || []).map((p) => ({
        ...p,
        amount: String(p.amount),
      })),
    );
  if (!e) return <p>This payment changed. Go back and open it again.</p>;
  const cash = e.cash != null,
    whole = cash ? e.cash : (e.whole?.amount ?? e.amount),
    used = lines.reduce((s, l) => s + (+l.amount || 0), 0),
    rest = Math.round((whole - used) * 100) / 100,
    set = (i, part) =>
      setLines(lines.map((l, n) => (n === i ? { ...l, ...part } : l))),
    look = (id) =>
      id === "skip" ? outside.find((o) => o.id === "skip") : categoryOf(d, id);
  function save(ev) {
    ev.preventDefault();
    change((d) =>
      setSplit(
        d,
        modal.eid,
        lines
          .filter((l) => +l.amount > 0)
          .map((l) => ({
            ...l,
            amount: +l.amount,
            note: (l.note || "").trim(),
          })),
      ),
    );
    back();
    toast(cash ? "Cash spending saved" : "Split saved");
  }
  return (
    <form onSubmit={save}>
      <h2>What was it spent on?</h2>
      <section>
        <small>
          {cash
            ? "Cash spent, " + dayText(e.since) + " to " + dayText(e.day)
            : (e.shopName || "Payment") + ", " + dayText(e.day)}
        </small>
        <h1>{fmt(whole, e.cur)}</h1>
      </section>
      {lines.map((l, i) => (
        <section key={i} className="split">
          <div className="row">
            <CategoryIcon cat={look(l.cat)} />
            <strong className="grow">{look(l.cat).name}</strong>
            <button
              type="button"
              aria-label={"Remove " + look(l.cat).name}
              onClick={() => setLines(lines.filter((_, n) => n !== i))}
            >
              <X />
            </button>
          </div>
          <div className="answers">
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              required
              autoFocus={!l.amount}
              aria-label={look(l.cat).name + " amount"}
              placeholder="0"
              value={l.amount}
              onChange={(ev) => set(i, { amount: ev.target.value })}
            />
            <input
              aria-label="Note"
              placeholder="Note · optional"
              maxLength={60}
              value={l.note || ""}
              onChange={(ev) => set(i, { note: ev.target.value })}
            />
          </div>
        </section>
      ))}
      <h4>{lines.length ? "Add another" : "Choose a category"}</h4>
      <section>
        <CategoryGrid
          {...{ d, spent }}
          pick={(cat) => setLines([...lines, { cat, amount: "", note: "" }])}
          more={[outside[2]]}
        />
      </section>
      <div className="actions">
        <div className="row">
          <span>
            {rest < 0
              ? "Too much by"
              : cash
                ? "Stays as Cash spending"
                : "Stays in " + categoryOf(d, e.main ?? e.cat).name}
          </span>
          <b className={rest < 0 ? "neg" : ""}>{fmt(Math.abs(rest), e.cur)}</b>
        </div>
        <button className="primary" disabled={rest < 0}>
          Save
        </button>
        <button type="button" onClick={back}>
          {modal.asked ? "Skip" : "Cancel"}
        </button>
      </div>
    </form>
  );
}

function Subscriptions({ ctx }) {
  const { d, spent, today, rate, show, open } = ctx,
    list = subscriptions(d, spent, today),
    active = list.filter((s) => !s.ended && s.every),
    month = active.reduce((s, v) => s + (v.usd * rate) / v.every, 0);
  return (
    <>
      <h2>Subscriptions</h2>
      {!list.length && (
        <p>
          Nothing here yet. Put a payment in Subscriptions, or open any shop and
          tap Repeats regularly.
        </p>
      )}
      {active.length > 0 && (
        <section>
          <small>About</small>
          <h1>{show(month)} a month</h1>
          <small>
            {show(month * 12)} a year · {active.length} active
          </small>
        </section>
      )}
      {list.length > 0 && (
        <section>
          {list.map((s) => (
            <button
              key={s.id}
              className="entry"
              onClick={() => open({ kind: "x-sub", sid: s.id, shop: s.shop })}
            >
              <CategoryIcon cat={categoryOf(d, s.list[0]?.cat || "subs")} />
              <div className="grow">
                {s.name}
                <small
                  className={!s.ended && (!s.every || s.late) ? "warn" : ""}
                >
                  {s.ended
                    ? "Ended"
                    : !s.every
                      ? "How often? " +
                        (s.hint
                          ? "Looks " + everyText(s.hint).toLowerCase()
                          : "")
                      : s.late
                        ? "Not seen since " +
                          (s.last ? dayText(s.last) : "added")
                        : everyText(s.every) +
                          (s.next ? " · Next " + dayText(s.next) : "")}
                </small>
              </div>
              <div className="right">
                {show(s.usd * rate)}
                {s.every > 1 && !s.ended && (
                  <small>{show((s.usd * rate) / s.every)} a month</small>
                )}
              </div>
            </button>
          ))}
        </section>
      )}
      <small>
        Your spending counts each payment in full on the day you pay it.
      </small>
    </>
  );
}
function SubscriptionPage({ modal, ctx }) {
  const { d, spent, today, fmt, change, toast, back } = ctx,
    all = subscriptions(d, spent, today, modal.shop),
    s =
      all.find((v) => v.id === modal.sid) ||
      all.find((v) => v.shop === modal.shop);
  if (!s) return <p>This subscription was removed.</p>;
  const set = (part) => change((d) => setPlan(d, s, part)),
    usual = [1, 3, 6, 12];
  return (
    <>
      <div className="center">
        <CategoryIcon cat={categoryOf(d, s.list[0]?.cat || "subs")} size={56} />
        <h2 className="title">
          {s.name}
          <button
            aria-label="Rename"
            onClick={async () => {
              const name = await ask({
                title: "Rename " + s.name,
                input: s.name,
                action: "Save",
              });
              if (name) set({ name });
            }}
          >
            <PenLine />
          </button>
        </h2>
        <h1>{fmt(s.amount, s.cur)}</h1>
        {s.every > 1 && <small>{fmt(s.amount / s.every, s.cur)} a month</small>}
        {s.was != null && (
          <small className="warn">
            {s.amount > s.was ? "Went up" : "Went down"} from{" "}
            {fmt(s.was, s.cur)}
          </small>
        )}
      </div>
      <h4>How often do you pay?</h4>
      <section>
        {s.hint && (
          <p>
            Your payments look{" "}
            <button
              className="inline"
              onClick={() => set({ every: s.hint, next: undefined })}
            >
              {everyText(s.hint).toLowerCase()}. Use this
            </button>
          </p>
        )}
        <div className="filters">
          {usual.map((n) => (
            <button
              key={n}
              className={s.every === n ? "on" : ""}
              onClick={() => set({ every: n, next: undefined })}
            >
              {everyText(n)}
            </button>
          ))}
          <button
            className={s.every && !usual.includes(s.every) ? "on" : ""}
            onClick={async () => {
              const n = await ask({
                title: "How many months between payments?",
                input: s.every ? String(s.every) : "",
                action: "Save",
              });
              if (n === false) return;
              if (/^\d+$/.test(n) && +n >= 1 && +n <= 60)
                set({ every: +n, next: undefined });
              else toast("Enter a number of months from 1 to 60.");
            }}
          >
            {s.every && !usual.includes(s.every) ? everyText(s.every) : "Other"}
          </button>
        </div>
      </section>
      {s.every && (
        <section>
          <label>
            Next payment expected
            <input
              type="date"
              value={s.next || ""}
              min={s.last}
              onChange={(e) => e.target.value && set({ next: e.target.value })}
            />
          </label>
          <label className="entry">
            <div className="grow">
              Ended
              <small>No longer counted in your monthly cost</small>
            </div>
            <input
              type="checkbox"
              checked={!!s.ended}
              onChange={() => set({ ended: !s.ended })}
            />
          </label>
          <button
            className="entry"
            onClick={async () => {
              const v = await ask({
                title: "Price of the other one",
                text: "Each payment then goes to the subscription with the nearest price.",
                input: "",
                action: "Add",
              });
              if (v === false) return;
              if (!(+v > 0)) return toast("Enter an amount.");
              change((d) => splitPlan(d, s, +v));
              back();
            }}
          >
            <Plus />I pay for two here
          </button>
        </section>
      )}
      <Payments {...{ list: s.list, ctx }} />
      {s.saved && (
        <button
          className="neg"
          onClick={async () => {
            if (
              await ask({
                title: "Stop tracking " + s.name + "?",
                text: "Its payments stay. Only the repeat setting is removed.",
                action: "Remove",
                danger: true,
              })
            ) {
              back();
              change((d) => removePlan(d, s.id));
            }
          }}
        >
          <Trash2 /> Remove repeat setting
        </button>
      )}
    </>
  );
}

function Choices({ ctx }) {
  const { d, change, open, spent } = ctx,
    { names = [], shops = {} } = money(d),
    cats = (money(d).cats || []).filter((c) => !isBuiltIn(c.id)),
    set = (part) => change((d) => ({ ...d, money: { ...d.money, ...part } })),
    people = Object.entries(shops).filter(
      ([, s]) => s.kind && s.kind !== "spend",
    );
  return (
    <>
      <h2>Categories & names</h2>
      <h4>My names</h4>
      <section>
        {names.map((n) => (
          <div className="entry" key={n}>
            <div className="grow">{n}</div>
            <button
              aria-label={"Remove " + n}
              onClick={async () =>
                (await ask({
                  title: "Remove " + n + "?",
                  text: "Money sent to this name counts as spending again.",
                  action: "Remove",
                  danger: true,
                })) && set({ names: names.filter((v) => v !== n) })
              }
            >
              <X />
            </button>
          </div>
        ))}
        <button
          onClick={async () => {
            const n = await ask({
              title: "Your name on bank transfers",
              text: "Write your first and last name. Initials in bank texts are matched too.",
              input: "",
              action: "Add",
            });
            if (n) set({ names: [...new Set([...names, n])] });
          }}
        >
          <Plus /> Add a name
        </button>
      </section>
      {people.length > 0 && (
        <>
          <h4>Not counted as spending</h4>
          <section>
            {people.map(([key, s]) => (
              <button
                className="entry"
                key={key}
                onClick={() => open({ kind: "x-shop", shop: key })}
              >
                <CategoryIcon cat={outside.find((o) => o.id === s.kind)} />
                <div className="grow">
                  {spent.find((e) => e.shop === key)?.shopName || key}
                  <small>{outside.find((o) => o.id === s.kind).name}</small>
                </div>
                <ChevronRight />
              </button>
            ))}
          </section>
        </>
      )}
      <h4>My categories</h4>
      <section>
        {cats.map((c) => (
          <button
            className="entry"
            key={c.id}
            onClick={() => open({ kind: "x-category", cid: c.id })}
          >
            <CategoryIcon cat={c} />
            {c.name}
            <ChevronRight />
          </button>
        ))}
        <button onClick={() => open({ kind: "x-category" })}>
          <Plus /> New category
        </button>
      </section>
      <h4>Built in · tap one to rename it</h4>
      <section className="cat-grid">
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            onClick={() => open({ kind: "x-category", cid: c.id })}
          >
            <CategoryIcon cat={categoryOf(d, c.id)} size={44} />
            {categoryOf(d, c.id).name}
          </button>
        ))}
      </section>
    </>
  );
}
function CategoryForm({ modal, ctx }) {
  const { d, change, back, toast } = ctx,
    saved = money(d).cats?.find((c) => c.id === modal.cid),
    builtIn = isBuiltIn(modal.cid),
    old = saved || (builtIn ? categoryOf(d, modal.cid) : undefined),
    [icon, setIcon] = useState(old?.icon || "star"),
    [color, setColor] = useState(old?.color || "#6cc5ff");
  function save(e) {
    e.preventDefault();
    const name = new FormData(e.target).get("name").trim();
    if (
      categoriesOf(d).some(
        (c) => c !== old && c.name.toLowerCase() === name.toLowerCase(),
      )
    )
      return toast("There is already a category with this name.");
    const next = {
      id: old?.id || "own-" + crypto.randomUUID(),
      name,
      icon,
      color,
    };
    change((d) => ({
      ...d,
      money: {
        ...d.money,
        cats: saved
          ? d.money.cats.map((c) => (c.id === old.id ? next : c))
          : [...(d.money?.cats || []), next],
      },
    }));
    back();
  }
  return (
    <form onSubmit={save}>
      <h2>{old ? "Edit category" : "New category"}</h2>
      <label>
        Name
        <input
          name="name"
          required
          pattern=".*\S.*"
          maxLength={30}
          defaultValue={old?.name}
        />
      </label>
      <label className="entry">
        Color
        <input
          type="color"
          value={color}
          onChange={(e) => setColor(e.target.value)}
        />
      </label>
      <h4>Icon</h4>
      <section className="cat-grid">
        {ICONS.map((k) => (
          <button
            key={k}
            type="button"
            aria-label={k}
            aria-pressed={icon === k}
            onClick={() => setIcon(k)}
          >
            <CategoryIcon cat={{ icon: k, color }} size={44} />
          </button>
        ))}
      </section>
      <button className="primary">Save category</button>
      {saved && builtIn && (
        <button
          type="button"
          onClick={() => {
            back();
            change((d) => deleteCategory(d, old.id));
          }}
        >
          Use the original name and icon
        </button>
      )}
      {saved && !builtIn && (
        <button
          type="button"
          className="neg"
          onClick={async () => {
            if (
              await ask({
                title: "Delete " + old.name + "?",
                text: "Its payments go back to their automatic category.",
                action: "Delete",
                danger: true,
              })
            ) {
              back();
              change((d) => deleteCategory(d, old.id));
            }
          }}
        >
          <Trash2 /> Delete category
        </button>
      )}
    </form>
  );
}
const pages = {
  "x-sort": SortList,
  "x-find": Find,
  "x-when": When,
  "x-cat": CategoryPage,
  "x-shop": ShopPage,
  "x-pay": PaymentPage,
  "x-split": SplitPage,
  "x-subs": Subscriptions,
  "x-sub": SubscriptionPage,
  "x-set": Choices,
  "x-category": CategoryForm,
  "x-accounts": ({ ctx }) => (
    <>
      <h2>Accounts to include</h2>
      <AccountPicks
        d={ctx.d}
        spent={ctx.spent}
        ids={ctx.view.ids}
        set={(ids) => ctx.setView({ ...ctx.view, ids })}
      />
      <button className="primary" onClick={ctx.back}>
        Done
      </button>
    </>
  ),
};
export function SpendingPage({ modal, ctx }) {
  const Page = pages[modal.kind],
    // Knows what a usual payment looks like across everything.
    odd = useMemo(() => unusual(ctx.spent), [ctx.spent]);
  return Page ? (
    <Page
      key={modal.kind + (modal.cid ?? modal.shop ?? modal.eid ?? "")}
      modal={modal}
      ctx={{ ...ctx, unusual: odd }}
    />
  ) : null;
}
