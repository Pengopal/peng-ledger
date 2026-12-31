import { PaymentIcon } from "./payment-icon";
import { paymentFlow } from "./payment-flow";
import { CategoryPicker } from "./category-picker";
import React, { useState, useMemo, useRef, useEffect } from "react";
import {
  ArrowLeftRight,
  ScanText,
  ChevronRight,
  Receipt,
  Wallet,
  Landmark,
  Inbox,
  Tag,
} from "lucide-react";
import { nameOf, partyOf, dayText, chooseTx } from "./spending";
import { categoriesOf, categoryOf } from "./categories";
import { dayOf, addManual, similar, setOwn, tally } from "./bank";
import { ask } from "./sheet";

export function QuickAdd({ modal, ctx }) {
  const { d, go, back, change, toast, fmt } = ctx;
  const items = d.items.filter(
    (i) =>
      !i.archived &&
      !i.sym &&
      !i.investment &&
      !i.debt &&
      !d.demo &&
      (i.sms ||
        /bank|cash|savings?|checking|current account|wallet/i.test(i.cat)),
  );
  const [a, A] = useState(items[0]?.id),
    [b, B] = useState(items[1]?.id);
  const source = items.find((i) => i.id === a),
    dest = items.find((i) => i.id === b);
  const pick = (k) => go({ kind: k, previous: modal.previous });
  const options = items.map((i) => (
    <option key={i.id} value={i.id}>
      {i.name} · {i.cur}
    </option>
  ));
  if (modal.kind === "transfer" && source && dest)
    return (
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.target),
            amount = +f.get("amount"),
            received =
              a === b
                ? 0
                : source.cur === dest.cur
                  ? amount
                  : +f.get("received"),
            at = Date.now();
          if (!(amount > 0 && received > 0))
            return toast("Choose two accounts and positive amounts");
          const out = { amount, at, dir: -1, who: dest.name },
            into = { amount: received, at, dir: 1, who: source.name };
          const duplicate =
            similar(d, a, out).length || similar(d, b, into).length;
          let next = addManual(addManual(d, a, out), b, into);
          if (tally(next, a).low || tally(next, b).low)
            return toast("Check both account balances before transferring");
          next = setOwn(
            next,
            next.tx.slice(-2).map((t) => t.id),
            true,
          );
          if (
            !(await ask({
              title: duplicate
                ? "Possible duplicate. Add both sides?"
                : "Record transfer?",
              text:
                source.name +
                " → " +
                dest.name +
                "\n" +
                fmt(amount, source.cur) +
                " → " +
                fmt(received, dest.cur) +
                "\nBoth balances will update. Check for existing bank alerts first.",
              action: "Record",
            }))
          )
            return;
          let ok = false;
          change((now) => {
            if (d !== now) return now;
            ok = true;
            return next;
          });
          if (ok) back();
          else toast("Balances changed. Try again.");
        }}
      >
        <h2>Transfer</h2>
        <label>
          From
          <select value={a} onChange={(e) => A(e.target.value)}>
            {options}
          </select>
        </label>
        <label>
          To
          <select value={b} onChange={(e) => B(e.target.value)}>
            {options}
          </select>
        </label>
        <label>
          Amount · {source.cur}
          <input
            required
            type="number"
            inputMode="decimal"
            step="any"
            min="0"
            name="amount"
          />
        </label>
        {source.cur !== dest.cur && (
          <label>
            Received · {dest.cur}
            <input
              required
              type="number"
              inputMode="decimal"
              step="any"
              min="0"
              name="received"
            />
          </label>
        )}
        <button className="primary" disabled={a === b}>
          Review transfer
        </button>
      </form>
    );
  if (modal.kind !== "quick") {
    const cash = modal.kind === "cashpick";
    return (
      <>
        <h2>{cash ? "Update cash" : "Payment or income"}</h2>
        <section>
          {items
            .filter((i) => !cash || i.cat === "Cash")
            .map((i) => (
              <button
                className="entry"
                key={i.id}
                onClick={() =>
                  go({
                    kind: cash ? "edit" : "addtx",
                    id: i.id,
                    previous: modal.previous,
                  })
                }
              >
                {i.name}
                <b>{i.cur}</b>
              </button>
            ))}
        </section>
        <button className="add" onClick={() => pick("choose")}>
          Add account or cash
        </button>
      </>
    );
  }
  return (
    <>
      <h2>Add to ledger</h2>
      <section>
        <button className="entry" onClick={() => pick("paypick")}>
          <Receipt />
          Payment or income
          <ChevronRight />
        </button>
        <button className="entry" onClick={() => pick("cashpick")}>
          <Wallet />
          Update cash
          <ChevronRight />
        </button>
        <button
          className="entry"
          disabled={items.length < 2}
          onClick={() => pick("transfer")}
        >
          <ArrowLeftRight />
          <div>
            Transfer{items.length < 2 && <small>Add two accounts first</small>}
          </div>
          <ChevronRight />
        </button>
        <button className="entry add-account" onClick={() => pick("choose")}>
          <Landmark />
          Account or asset
          <ChevronRight />
        </button>
      </section>
    </>
  );
}
function ActivityRow({ row, ctx, selection, toggle }) {
  const { open, fmt } = ctx,
    { t, e, title, item, at, id } = row;
  const tone = paymentFlow(t, ctx.paymentById.get(id) || e);
  const [actions, S] = useState(false),
    start = useRef(),
    held = useRef(false),
    timer = useRef();
  const details = () =>
    t
      ? open({ kind: "smstx", id: t.item, eid: t.id })
      : open({ kind: "x-pay", eid: e.id });
  const category = () => open({ kind: "x-pay", eid: e.id });
  const selectable =
    !!t && e?.kind === "spend" && !e.part && !e.refund && !e.split;
  const cancel = () => clearTimeout(timer.current);
  useEffect(() => cancel, []);
  return (
    <div className={"activity-row payment " + tone}>
      <button
        className="entry"
        aria-expanded={actions}
        onPointerDown={(ev) => {
          start.current = [ev.clientX, ev.clientY];
          held.current = false;
          if (selectable)
            timer.current = setTimeout(() => {
              held.current = true;
              toggle(id);
            }, 520);
        }}
        onPointerMove={(ev) => {
          if (
            start.current &&
            Math.hypot(
              ev.clientX - start.current[0],
              ev.clientY - start.current[1],
            ) > 10
          )
            cancel();
        }}
        onPointerCancel={cancel}
        onPointerUp={(ev) => {
          cancel();
          if (!start.current) return;
          const dx = ev.clientX - start.current[0],
            dy = ev.clientY - start.current[1];
          if (Math.abs(dx) > 52 && Math.abs(dx) > Math.abs(dy) * 2) {
            held.current = true;
            S(dx < 0);
          }
          start.current = null;
        }}
        onClick={() => {
          if (held.current) {
            held.current = false;
            return;
          }
          if (selection.length && selectable) toggle(id);
          else S(!actions);
        }}
      >
        <PaymentIcon
          flow={tone}
          e={e?.part ? { part: true } : e}
          d={ctx.d}
          selected={selection.includes(id)}
        />
        <div className="grow">
          {title}
          <small>
            {item.name} ·{" "}
            {tone === "own"
              ? "Own transfer"
              : tone === "excluded"
                ? "Left out"
                : e?.part
                  ? "Split"
                  : e?.cat
                    ? categoryOf(ctx.d, e.cat).name
                    : t?.type || "Cash"}
          </small>
        </div>
        <b className="right amount">
          {(t ? t.dir > 0 : e.amount < 0) ? "+" : "−"}
          {fmt(t?.amount ?? Math.abs(e.amount), t?.cur || e.cur)}
        </b>
      </button>
      {actions && (
        <div className="answers">
          <button onClick={details}>Details</button>
          {e && <button onClick={category}>Category</button>}
          {selectable && <button onClick={() => toggle(id)}>Select</button>}
        </div>
      )}
    </div>
  );
}
export function Activity({ ctx, filters, setFilters }) {
  const { d, spent, open, change, hidden } = ctx,
    [selection, S] = useState([]),
    [category, C] = useState("");
  const {
    q = "",
    account = "",
    from = "",
    to = "",
    cat = "",
    limit = 60,
  } = filters;
  const put = (key, v) => {
    setFilters({ ...filters, limit: 60, [key]: v });
    S([]);
  };
  const rows = useMemo(() => {
    const byTx = new Map(),
      items = new Map(d.items.map((i) => [i.id, i])),
      all = [];
    for (const e of spent)
      if (e.t) {
        if (!byTx.has(e.t.id)) byTx.set(e.t.id, []);
        byTx.get(e.t.id).push(e);
      } else if (items.has(e.item))
        all.push({
          e,
          item: items.get(e.item),
          title: e.name,
          id: e.id,
          at: e.at,
          cats: [e.cat],
        });
    for (const t of d.tx || []) {
      if (!items.has(t.item) || t.id.startsWith("gap-")) continue;
      const parts = byTx.get(t.id) || [],
        e = parts[0];
      all.push({
        id: t.id,
        t,
        e,
        item: items.get(t.item),
        title: nameOf(d, t) || e?.name || t.type,
        at: t.at,
        cats: parts.map((p) => p.cat),
      });
    }
    const needle = q.toLowerCase().trim();
    return all
      .sort((a, b) => b.at - a.at)
      .filter(
        ({ t, e, item, title, at, cats }) =>
          (!account || item.id === account) &&
          (!from || dayOf(at) >= from) &&
          (!to || dayOf(at) <= to) &&
          (!cat || cats.includes(cat)) &&
          (!needle ||
            [
              title,
              item.name,
              t && partyOf(t),
              t?.type,
              ...cats.map((c) => categoryOf(d, c).name),
              !hidden && (t?.amount ?? e?.amount),
            ]
              .join(" ")
              .toLowerCase()
              .includes(needle)),
      );
  }, [d, spent, q, account, from, to, cat, hidden]);
  const options = categoriesOf(d).map((c) => (
    <option key={c.id} value={c.id}>
      {c.name}
    </option>
  ));
  return (
    <>
      <button className="choice" onClick={() => open({ kind: "repairs" })}>
        <ScanText />
        Fix payment details
        <ChevronRight />
      </button>
      {d.items
        .filter((i) => i.sms?.waiting.length && !i.archived)
        .map((i) => (
          <button
            key={i.id}
            className="entry"
            onClick={() => open({ kind: "smsreview", id: i.id })}
          >
            <Inbox />
            {i.name}
            <b>{i.sms.waiting.length} pending</b>
          </button>
        ))}
      <input
        type="search"
        aria-label="Search activity"
        placeholder="Name, amount or category"
        value={q}
        onChange={(e) => put("q", e.target.value)}
      />
      <details>
        <summary>Filters · {rows.length} results</summary>
        <select
          aria-label="Account"
          value={account}
          onChange={(e) => put("account", e.target.value)}
        >
          <option value="">All accounts</option>
          {d.items.map((i) => (
            <option key={i.id} value={i.id}>
              {i.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Category"
          value={cat}
          onChange={(e) => put("cat", e.target.value)}
        >
          <option value="">All categories</option>
          {options}
        </select>
        <div className="pair">
          {["from", "to"].map((k) => (
            <label key={k}>
              {k === "from" ? "From" : "Through"}
              <input
                type="date"
                value={filters[k] || ""}
                onChange={(e) => put(k, e.target.value)}
              />
            </label>
          ))}
        </div>
        <button
          onClick={() => {
            setFilters({});
            S([]);
          }}
        >
          Reset filters
        </button>
      </details>
      {!!selection.length && (
        <section className="bulk">
          <div className="row">
            <b>{selection.length} selected</b>
            <button onClick={() => S([])}>Cancel</button>
          </div>
          <CategoryPicker d={d} spent={spent} value={category} onChange={C} />
          <button
            disabled={!category}
            onClick={async () => {
              if (
                await ask({
                  title: "Change " + selection.length + " payments?",
                  text:
                    "Only the selected payments will move to " +
                    categoryOf(d, category).name +
                    ".",
                  action: "Apply",
                })
              ) {
                change((d) =>
                  selection.reduce(
                    (n, id) =>
                      chooseTx(n, id, { cat: category, kind: "spend" }),
                    d,
                  ),
                );
                S([]);
              }
            }}
          >
            <Tag /> Change category
          </button>
        </section>
      )}
      {!rows.length && (
        <p>
          {d.tx?.length || spent.length
            ? "No matching activity."
            : "Your payments and cash updates will appear here."}
        </p>
      )}
      {rows.slice(0, limit).map((r, i) => (
        <React.Fragment key={r.id}>
          {(!i || dayOf(r.at) !== dayOf(rows[i - 1].at)) && (
            <h4>{dayText(dayOf(r.at))}</h4>
          )}
          <ActivityRow
            row={r}
            ctx={ctx}
            selection={selection}
            toggle={(id) =>
              S((a) =>
                a.includes(id) ? a.filter((k) => k !== id) : [...a, id],
              )
            }
          />
        </React.Fragment>
      ))}
      {rows.length > limit && (
        <button onClick={() => setFilters({ ...filters, limit: limit + 60 })}>
          Show more
        </button>
      )}
    </>
  );
}
