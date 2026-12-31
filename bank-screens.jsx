import { PaymentIcon } from "./payment-icon";
import { paymentFlow } from "./payment-flow";
import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowLeftRight,
  Check,
  ChevronRight,
  CircleAlert,
  Inbox,
  Plus,
  Trash2,
  MessageSquareText,
  ReceiptText,
  RefreshCw,
  Scale,
  Undo2,
  X,
  PenLine,
  Tag,
} from "lucide-react";
import { Sms } from "./services";
import { readAlert } from "./bank.js";
import { position } from "./ledger.js";
import { chooseTx, nameOf } from "./spending.js";
import { ask } from "./sheet";
import {
  addManual,
  dayOf,
  decide,
  drop,
  extend,
  fingerprint,
  forget,
  hasChats,
  ingest,
  link,
  linked,
  pairs,
  preview,
  reconcile,
  removeTx,
  setOwn,
  similar,
  single,
  tally,
  txOf,
  undoReconcile,
} from "./bank.js";
const DAY = 86400000;
const when = (at) =>
  new Date(at).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
const startOf = (day) => new Date(day + "T00:00").getTime();
const dayLabel = (at) =>
  new Date(at).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
// Green for money in, red for money out.
const flow = (dir) => (dir > 0 ? " in" : dir < 0 ? " out" : "");
const plural = (n, word) => n + " " + word + (n === 1 ? "" : "s");

export const canLink = (x) => !x.sym && !x.investment && !x.debt;

/** Entry points on an account's page. */
export function BankSection({ x, ctx }) {
  const { open, change, toast } = ctx;
  if (!canLink(x)) return null;
  const chats = hasChats(x),
    waiting = x.sms?.waiting.length;
  return (
    <>
      {x.sms?.low && (
        <section className="notice">
          <strong>This balance needs reconciling</strong>
          <p>
            Your transactions take it below zero, so one is probably missing.
            The last valid balance is shown.
          </p>
        </section>
      )}
      <section>
        {waiting > 0 && (
          <button
            className="entry"
            onClick={() => open({ kind: "smsreview", id: x.id })}
          >
            <Inbox />
            <div className="grow">Review messages</div>
            <span className="badge">{waiting}</span>
            <ChevronRight />
          </button>
        )}
        <button
          className="entry"
          onClick={() => open({ kind: "smstx", id: x.id })}
        >
          <ReceiptText />
          Transactions
          <ChevronRight />
        </button>
        {x.sms && (
          <button
            className="entry"
            onClick={() => open({ kind: "reconcile", id: x.id, step: 1 })}
          >
            <Scale />
            Reconcile balance
            <ChevronRight />
          </button>
        )}
        {x.sms?.undo && (
          <button
            className="entry"
            onClick={async () => {
              if (
                !(await ask({
                  title: "Undo last reconcile?",
                  text: "The balances from before it are restored.",
                  action: "Undo",
                }))
              )
                return;
              change((d) => undoReconcile(d, x.id));
              toast("Previous balances restored");
            }}
          >
            <Undo2 />
            Undo last reconcile
          </button>
        )}
        <button
          className="entry"
          onClick={() =>
            open({ kind: "smslink", id: x.id, step: chats ? 0 : 1 })
          }
        >
          <MessageSquareText />
          <div className="grow">
            {chats ? "SMS updates" : "Auto-update from SMS"}
            <small>
              {chats ? x.sms.from.join(", ") : "Use your bank's text alerts"}
            </small>
          </div>
          <ChevronRight />
        </button>
      </section>
    </>
  );
}

export function SmsHelp({ retry }) {
  return (
    <section>
      <strong>SMS access is off</strong>
      <p>
        Open app settings, then Permissions, SMS, Allow. If Android refuses, tap
        the three dots at the top right and choose Allow restricted settings
        first.
      </p>
      <div className="row">
        <button onClick={() => Sms.settings()}>Open app settings</button>
        <button onClick={retry}>Try again</button>
      </div>
    </section>
  );
}

function Payment({ t, fmt }) {
  return (
    <div className={"entry flow" + flow(t.dir)}>
      <div className="grow">
        {t.who || t.type}
        <small>
          {t.type} · {when(t.at)}
        </small>
      </div>
      <div className="right amount">
        {t.dir > 0 ? "+" : "−"}
        {fmt(t.amount, t.cur)}
      </div>
    </div>
  );
}

export function LinkSms({ x, modal, ctx }) {
  const { d, rates, go, back, change, toast, fmt, refresh } = ctx,
    { step } = modal;
  const [chats, setChats] = useState(null),
    [denied, setDenied] = useState(false),
    [search, setSearch] = useState(""),
    [from, setFrom] = useState(x.sms?.from || []),
    [found, setFound] = useState([]),
    [range, setRange] = useState("90"),
    [day, setDay] = useState(dayOf(Date.now() - 365 * DAY)),
    [atStart, setAtStart] = useState(false),
    [busy, setBusy] = useState(false);
  async function load() {
    setBusy(true);
    try {
      const { sms } = await Sms.requestPermissions();
      setDenied(sms !== "granted");
      if (sms === "granted") setChats((await Sms.chats()).chats);
    } catch (e) {
      toast(e.message || "Could not read message senders");
    }
    setBusy(false);
  }
  useEffect(() => {
    if (step && !chats) load();
  }, [step]);
  const since = useMemo(
      () =>
        startOf(
          range === "date"
            ? day
            : dayOf(
                range === "all"
                  ? found.reduce(
                      (first, m) => Math.min(first, m.at),
                      Date.now(),
                    )
                  : Date.now() - range * DAY,
              ),
        ),
      [range, day, found],
    ),
    read = useMemo(() => {
      const codes = new Set(Object.keys(rates));
      return found
        .filter((m) => m.at >= since)
        .map((m) => ({ ...m, r: readAlert(d, x, m, codes) }));
    }, [found, since, rates]);
  async function older(e) {
    e.preventDefault();
    const at = startOf(new FormData(e.target).get("day"));
    setBusy(true);
    try {
      const { messages } = await Sms.read({ from: x.sms.from, since: at }),
        { added } = ingest(d, x.id, messages, rates);
      change((d) => extend(ingest(d, x.id, messages, rates).d, x.id, at));
      setDenied(false);
      toast(
        added
          ? plural(added, "transaction") + " added"
          : "No older transactions found",
      );
    } catch (e) {
      setDenied(e.code === "DENIED");
      if (e.code !== "DENIED") toast(e.message || "Could not read messages");
    }
    setBusy(false);
  }
  if (!step)
    return (
      <>
        <h2>SMS updates</h2>
        <section>
          <div className="entry">
            Linked chats<b>{x.sms.from.join(", ")}</b>
          </div>
          {x.sms.ends.length > 0 && (
            <div className="entry">
              Account and card endings<b>{x.sms.ends.join(", ")}</b>
            </div>
          )}
          <div className="entry">
            Counting from<b>{when(x.sms.known.at)}</b>
          </div>
          <div className="entry">
            Transactions saved from<b>{dayLabel(x.sms.since + 1)}</b>
          </div>
        </section>
        {denied && <SmsHelp retry={() => setDenied(false)} />}
        <form onSubmit={older}>
          <label>
            Add older transactions from
            <input
              type="date"
              name="day"
              required
              max={dayOf(x.sms.since + 1)}
              defaultValue={dayOf(x.sms.since + 1)}
              key={x.sms.since}
            />
            <small>Your balance and answers stay as they are.</small>
          </label>
          <button disabled={busy}>
            {busy ? "Reading messages…" : "Add transactions"}
          </button>
        </form>
        <button className="entry" onClick={() => go({ ...modal, step: 1 })}>
          Change chats <ChevronRight />
        </button>
        <button
          className="neg"
          onClick={async () => {
            if (
              !(await ask({
                title: "Stop SMS updates?",
                text: "Transactions from messages are removed. Balances and transactions you added stay.",
                action: "Stop",
                danger: true,
              }))
            )
              return;
            change((d) => forget(d, x.id));
            back();
            toast("SMS updates stopped");
          }}
        >
          Stop SMS updates
        </button>
      </>
    );
  async function next() {
    setBusy(true);
    try {
      const { messages } = await Sms.read({
        from,
        since: 0,
      });
      setFound(messages);
      go({ ...modal, step: 2 });
    } catch (e) {
      toast(e.message || "Could not read messages");
    }
    setBusy(false);
  }
  const sharing = linked(d).filter(
    (i) => i.id !== x.id && i.sms.from.some((f) => from.includes(f)),
  );
  if (step === 1)
    return (
      <>
        <h2>Choose your bank's chats</h2>
        <p>
          Pick every chat that texts you about {x.name}. Peng Ledger reads only
          these, and nothing leaves your phone.
        </p>
        {denied && <SmsHelp retry={load} />}
        {!chats && !denied && <p>Looking for chats…</p>}
        {chats && (
          <>
            <input
              type="search"
              placeholder="Find a chat or enter a bank number"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <section>
              {[
                ...chats,
                ...from
                  .filter((f) => !chats.some((c) => c.from === f))
                  .map((from) => ({ from, count: 0 })),
              ]
                .filter((c) =>
                  c.from.toLowerCase().includes(search.toLowerCase()),
                )
                // Chosen chats stay easy to find.
                .sort((a, b) => from.includes(b.from) - from.includes(a.from))
                .map((c) => (
                  <label key={c.from} className="entry">
                    <div className="grow">
                      {c.from}
                      <small>{plural(c.count, "message")}</small>
                    </div>
                    <input
                      type="checkbox"
                      checked={from.includes(c.from)}
                      onChange={() =>
                        setFrom(
                          from.includes(c.from)
                            ? from.filter((f) => f !== c.from)
                            : [...from, c.from],
                        )
                      }
                    />
                  </label>
                ))}
              {!chats.length && <p>No bank chats found on this phone.</p>}
              {/^\+?\d{7,18}$/.test(search.trim()) &&
                !from.includes(search.trim()) && (
                  <button
                    className="entry"
                    onClick={() => {
                      setFrom([...from, search.trim()]);
                      setSearch("");
                    }}
                  >
                    Link exact number {search.trim()}
                  </button>
                )}
            </section>
            <button
              className="primary"
              disabled={!from.length || busy}
              onClick={next}
            >
              {from.length
                ? "Continue with " + plural(from.length, "chat")
                : "Choose a chat"}
            </button>
          </>
        )}
      </>
    );
  const payments = read.filter((m) => m.r.kind === "payment"),
    unclear = read.filter((m) => m.r.kind === "review").length;
  async function save(e) {
    e.preventDefault();
    const data = new FormData(e.target),
      ends = String(data.get("ends") || "").match(/\d{3,4}\b/g) || [];
    if (sharing.length && !ends.length)
      return toast("Enter the last digits for this account");
    if (
      hasChats(x) &&
      !(await ask({
        title: "Read these chats again?",
        text: "Your answers, deleted messages and reconcile history for this account start over. Transactions you added stay.",
        action: "Read again",
      }))
    )
      return;
    const amount = +data.get("amount");
    // A starting balance is previewed first, so keep the current one until then.
    const { q, p } = position(x, dayOf(Date.now()), {}),
      now = atStart ? q * p : amount;
    change(
      (d) =>
        ingest(
          link(d, x.id, { from, ends, amount: now, since }),
          x.id,
          found.filter((m) => m.at >= since),
          rates,
        ).d,
    );
    if (atStart)
      return go({
        kind: "reconcile",
        id: x.id,
        step: 2,
        at: since - 1,
        day: dayOf(since - 1),
        amount,
        off: null,
        previous: modal.previous,
      });
    back();
    refresh();
  }
  return (
    <form onSubmit={save}>
      <h2>Check and start</h2>
      {sharing.length > 0 && (
        <label>
          Last digits of this account and its cards
          <input name="ends" inputMode="text" placeholder="1234, 5678" />
          <small>
            {sharing.map((i) => i.name).join(", ")} uses the same chat, so
            alerts are matched by these digits.
          </small>
        </label>
      )}
      <label>
        Save past transactions from
        <select value={range} onChange={(e) => setRange(e.target.value)}>
          <option value={30}>The last 30 days</option>
          <option value={90}>The last 90 days</option>
          <option value={365}>The last year</option>
          <option value="all">All messages on this phone</option>
          <option value="date">Choose a date…</option>
        </select>
      </label>
      {range === "date" && (
        <label>
          Start date
          <input
            type="date"
            required
            max={dayOf(Date.now())}
            value={day}
            onChange={(e) => setDay(e.target.value)}
          />
        </label>
      )}
      <label htmlFor="known">
        {atStart
          ? "Balance at the start of " + (since ? dayLabel(since) : "that day")
          : "Real balance now"}{" "}
        · {x.cur}
      </label>
      <div className="tabs">
        {[false, true].map((start) => (
          <button
            key={String(start)}
            type="button"
            className={atStart === start ? "on" : ""}
            aria-pressed={atStart === start}
            onClick={() => setAtStart(start)}
          >
            {start ? "On the start date" : "Today"}
          </button>
        ))}
      </div>
      <input
        key={String(atStart)}
        id="known"
        required
        type="number"
        inputMode="decimal"
        min="0"
        step="any"
        name="amount"
        placeholder={
          atStart ? "Before that day's payments" : "Check your bank app"
        }
      />
      <p>
        {atStart
          ? "Every payment since then is added up. You'll check today's balance before it replaces anything."
          : "New alerts add to or subtract from this balance."}
      </p>
      <h4>
        {plural(payments.length, "payment")} found
        {unclear ? " · " + unclear + " to review" : ""}
      </h4>
      <section>
        {payments.slice(0, 4).map((m) => (
          <Payment
            key={m.id}
            t={{ ...m.r, at: m.at }}
            fmt={(v, c) => fmt(v, c)}
          />
        ))}
        {!payments.length && <p>No payments in this period.</p>}
      </section>
      <button className="primary">
        {atStart ? "Continue" : "Start SMS updates"}
      </button>
    </form>
  );
}

export function Review({ x, ctx }) {
  const { d, change, rates, toast, back } = ctx,
    { waiting } = x.sms;
  const [bodies, setBodies] = useState(null),
    [denied, setDenied] = useState(false);
  async function load() {
    try {
      const { messages } = await Sms.read({
        from: x.sms.from,
        since: Math.min(...waiting.map((w) => w.at)),
      });
      setBodies(new Map(messages.map((m) => [fingerprint(m), m])));
      // Newer versions can read alerts that older ones could not.
      const { added } = ingest(d, x.id, messages, rates);
      change((d) => ingest(d, x.id, messages, rates).d);
      if (added) toast(plural(added, "message") + " recognized and added");
      setDenied(false);
    } catch (e) {
      setDenied(e.code === "DENIED");
      if (e.code !== "DENIED") toast(e.message || "Could not read messages");
    }
  }
  useEffect(() => {
    if (waiting.length) load();
  }, []);
  const answer = (w, form, choice) => {
    const m = bodies.get(w.id),
      amount = +form.amount.value;
    if (choice !== "ignore" && !(amount > 0)) return toast("Enter the amount");
    const detected = readAlert(d, x, m, new Set(Object.keys(rates)));
    const remember =
        !!form.remember?.checked &&
        form.cur.value === (detected.cur || x.cur) &&
        amount === detected.amount,
      settle = (d) => {
        const next = decide(
          d,
          x.id,
          m,
          choice,
          amount,
          form.cur.value,
          rates,
          remember,
        );
        return remember
          ? ingest(next, x.id, [...bodies.values()], rates).d
          : next;
      };
    const left = settle(d).items.find((i) => i.id === x.id).sms.waiting;
    change(settle);
    if (!left.length) {
      back();
      toast("All messages reviewed");
    }
  };
  return (
    <>
      <h2>Review messages</h2>
      <p>These don't count until you decide.</p>
      {denied && <SmsHelp retry={load} />}
      {!waiting.length && <p>Nothing to review.</p>}
      {bodies &&
        [...waiting]
          .sort((a, b) => b.at - a.at)
          .map((w) => {
            const m = bodies.get(w.id),
              shared = w.why === "Which account?";
            if (!m)
              return (
                <section key={w.id}>
                  <strong>Message no longer on this phone</strong>
                  <p>
                    {w.from} · {when(w.at)}
                  </p>
                  <button
                    onClick={async () =>
                      (await ask({
                        title: "Remove this from Review?",
                        text: "If it was a payment, add it under Transactions.",
                        action: "Remove",
                        danger: true,
                      })) && change((d) => drop(d, x.id, w.id))
                    }
                  >
                    Remove
                  </button>
                </section>
              );
            const r = readAlert(d, x, m, new Set(Object.keys(rates)));
            return (
              <section key={w.id} className={"flow" + flow(r.dir || r.likely)}>
                <form onSubmit={(e) => e.preventDefault()}>
                  <strong>
                    {shared
                      ? "Is this for " + x.name + "?"
                      : w.why === "Sent twice?"
                        ? "Same text again. A second payment?"
                        : w.why === "Already added?"
                          ? "You added one like this. A second payment?"
                          : w.why}
                  </strong>
                  <small>
                    {w.from} · {when(w.at)}
                  </small>
                  <details>
                    <summary>Show original message</summary>
                    <p className="message">{m.body}</p>
                  </details>
                  {r.who && <small>Detected name · {r.who}</small>}{" "}
                  {r.fields?.length > 1 &&
                    r.fields.map((field, i) => (
                      <small key={i}>
                        {field.role} · {field.amount ?? "Check value"}{" "}
                        {field.cur}
                      </small>
                    ))}
                  <label>
                    Currency
                    <select name="cur" defaultValue={r.cur || x.cur}>
                      {Object.keys(rates)
                        .sort()
                        .map((c) => (
                          <option key={c}>{c}</option>
                        ))}
                    </select>
                  </label>
                  <label>
                    Amount
                    <input
                      type="number"
                      name="amount"
                      min="0"
                      step="any"
                      inputMode="decimal"
                      defaultValue={r.amount}
                    />
                  </label>
                  {!single(w.why) &&
                    r.single &&
                    ["Unknown type", "Check the amount"].includes(r.reason) && (
                      <label className="entry">
                        Do the same for similar messages
                        <input type="checkbox" name="remember" />
                      </label>
                    )}
                  <div className="answers">
                    {[
                      ["in", "Money in", "pos"],
                      ["out", "Money out", "neg"],
                      ["ignore", shared ? "Not this one" : "Ignore", ""],
                    ].map(([k, label, tone]) => (
                      <button
                        key={k}
                        type="button"
                        className={tone}
                        onClick={(e) => answer(w, e.currentTarget.form, k)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </form>
              </section>
            );
          })}
    </>
  );
}

/** What adding or deleting would do to the balance, in words. */
const effect = (before, after, fmt, cur) =>
  after.low
    ? "The balance would go below zero, so the last valid one stays until you reconcile."
    : after.balance === before.balance
      ? "The balance stays at " + fmt(after.balance, cur) + "."
      : "The balance changes from " +
        fmt(before.balance, cur) +
        " to " +
        fmt(after.balance, cur) +
        ".";
export function AddTransaction({ x, ctx }) {
  const { d, change, fmt, toast, back } = ctx,
    [opened] = useState(() => {
      const now = Date.now();
      return {
        day: dayOf(now),
        time: new Date(now).toTimeString().slice(0, 5),
      };
    }),
    [dir, setDir] = useState(-1),
    [day, setDay] = useState(opened.day),
    [time, setTime] = useState(opened.time),
    [amount, setAmount] = useState("");
  const at =
      day === opened.day && time === opened.time
        ? Date.now()
        : new Date(day + "T" + (time || "12:00")).getTime(),
    entry = { at, dir, amount: +amount, who: "" },
    ready = +amount > 0 && at <= Date.now(),
    before = tally(d, x.id),
    after = ready && tally(addManual(d, x.id, entry), x.id);
  async function save(e) {
    e.preventDefault();
    if (!(+amount > 0)) return toast("Enter the amount");
    if (!(at <= Date.now())) return toast("Choose a time in the past");
    const who = new FormData(e.target).get("who").trim();
    if (after.low && !before.low)
      return toast("That takes the balance below zero. Check it first.");
    const [same] = similar(d, x.id, entry);
    if (
      same &&
      !(await ask({
        title: "Add it again?",
        text:
          "You already have " +
          fmt(same.amount, same.cur) +
          (nameOf(d, same) ? " · " + nameOf(d, same) : "") +
          " on " +
          when(same.at) +
          ".",
        action: "Add anyway",
      }))
    )
      return;
    change((d) => addManual(d, x.id, { ...entry, who }));
    back();
    toast("Transaction added");
  }
  return (
    <form onSubmit={save}>
      <h2>Add transaction</h2>
      <div className="tabs">
        {[
          [-1, "Money out"],
          [1, "Money in"],
        ].map(([v, label]) => (
          <button
            key={v}
            type="button"
            className={dir === v ? "on" : ""}
            aria-pressed={dir === v}
            onClick={() => setDir(v)}
          >
            {label}
          </button>
        ))}
      </div>
      <label>
        Amount · {x.cur}
        <input
          required
          type="number"
          inputMode="decimal"
          min="0"
          step="any"
          placeholder="0"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
      </label>
      <label>
        {dir > 0 ? "From" : "Paid to"} · optional
        <input name="who" maxLength={60} autoComplete="off" />
      </label>
      <div className="answers">
        <label className="grow">
          Date
          <input
            type="date"
            required
            max={opened.day}
            value={day}
            onChange={(e) => setDay(e.target.value)}
          />
        </label>
        <label className="grow">
          Time
          <input
            type="time"
            required
            value={time}
            onChange={(e) => setTime(e.target.value)}
          />
        </label>
      </div>
      {after && (
        <p>
          {effect(before, after, fmt, x.cur)}
          {after.balance === before.balance &&
            !after.low &&
            " You entered that balance after this date, so it already counts."}
        </p>
      )}
      <button className="primary">Add transaction</button>
    </form>
  );
}

export function Transactions({ x, ctx }) {
  const { d, change, fmt, open, toast, spent } = ctx,
    [shown, setShown] = useState(60),
    [picked, setPicked] = useState(ctx.selectedTx || null);
  const list = txOf(d, x.id)
      .filter((t) => !ctx.selectedTx || t.id === ctx.selectedTx)
      .sort((a, b) => b.at - a.at),
    suggested = ctx.selectedTx
      ? []
      : pairs(d).filter((p) => p.some((t) => t.item === x.id)),
    name = (t) => d.items.find((i) => i.id === t.item)?.name;
  const remove = async (t) => {
    if (
      !(await ask({
        title: "Delete this transaction?",
        text:
          (t.dir > 0 ? "+" : "−") +
          fmt(t.amount, t.cur) +
          (nameOf(d, t) ? " · " + nameOf(d, t) : "") +
          ". " +
          effect(
            tally(d, x.id),
            tally(removeTx(d, x.id, t.id), x.id),
            fmt,
            x.cur,
          ) +
          (t.copy ? " Its message won't be counted again." : ""),
        action: "Delete",
        danger: true,
      }))
    )
      return;
    change((d) => removeTx(d, x.id, t.id));
    toast("Transaction deleted");
  };
  const edit = async (t) => {
    const next = await ask({
      title: "Rename transaction",
      text: "Leave it empty to use the bank's name. You can change it again any time.",
      input: nameOf(d, t),
      optional: true,
      action: "Save",
    });
    if (next !== false)
      change((d) => chooseTx(d, t.id, { name: next || undefined }));
  };
  let day;
  return (
    <>
      <div className="row">
        <h2>Transactions</h2>
        <button onClick={() => open({ kind: "addtx", id: x.id })}>
          <Plus /> Add
        </button>
      </div>
      {suggested.map(([out, into]) => (
        <section key={out.id} className="notice">
          <strong>Moved between your accounts?</strong>
          <p>
            {fmt(into.amount, into.cur)} from {name(out)} to {name(into)} on{" "}
            {when(out.at)}
          </p>
          <div className="row">
            <button
              onClick={() => change((d) => setOwn(d, [out.id, into.id], false))}
            >
              No
            </button>
            <button
              onClick={() => change((d) => setOwn(d, [out.id, into.id], true))}
            >
              <Check /> Yes, my own transfer
            </button>
          </div>
        </section>
      ))}
      {!list.length && (
        <p>No transactions yet. Add one, or link your bank's text alerts.</p>
      )}
      {list.slice(0, shown).map((t) => {
        const e = ctx.paymentById.get(t.id),
          tone = paymentFlow(t, e);
        const heading = dayOf(t.at) !== day && (day = dayOf(t.at));
        return (
          <React.Fragment key={t.id}>
            {heading && (
              <h4>
                {new Date(t.at).toLocaleDateString("en-GB", {
                  weekday: "short",
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}
              </h4>
            )}
            <section className={"tx payment " + tone}>
              <button
                className="entry"
                aria-expanded={picked === t.id}
                onClick={() => setPicked(picked === t.id ? null : t.id)}
              >
                <PaymentIcon
                  flow={tone}
                  e={e?.part ? { part: true } : e}
                  d={d}
                />
                <div className="grow">
                  {nameOf(d, t) || t.type}
                  <small>
                    {nameOf(d, t) ? t.type + " · " : ""}
                    {when(t.at).slice(-5)}
                    {t.man ? " · Added by you" : ""}
                    {tone === "own" ? " · Own transfer" : ""}
                    {tone === "excluded" ? " · Left out" : ""}
                    {t.est ? " · Estimated " + fmt(t.value, x.cur) : ""}
                  </small>
                </div>
                <div className={"right " + (t.dir > 0 ? "pos" : "neg")}>
                  {t.dir > 0 ? "+" : "−"}
                  {fmt(t.amount, t.cur)}
                </div>
              </button>
              {picked === t.id && (
                <>
                  <p>
                    {when(t.at)}
                    {t.end ? " · Ending " + t.end : ""}
                    {t.ref ? " · ID " + t.ref : ""}
                    {t.who && t.who !== nameOf(d, t)
                      ? " · Bank text: " + t.who
                      : ""}
                  </p>
                  {t.copy && (
                    <button
                      className="entry"
                      onClick={() => open({ kind: "repairs", eid: t.id })}
                    >
                      <MessageSquareText /> Fix payment details
                    </button>
                  )}
                  <button className="entry" onClick={() => edit(t)}>
                    <PenLine />
                    <span className="grow">Rename</span>
                  </button>
                  {spent.some((e) => e.id === t.id || e.of === t.id) && (
                    <button
                      className="entry"
                      onClick={() => open({ kind: "x-pay", eid: t.id })}
                    >
                      <Tag />
                      Category and details
                      <ChevronRight />
                    </button>
                  )}
                  <label className="entry">
                    <ArrowLeftRight />
                    Between my own accounts
                    <input
                      type="checkbox"
                      checked={!!t.own}
                      onChange={() => change((d) => setOwn(d, [t.id], !t.own))}
                    />
                  </label>
                  <button className="entry neg" onClick={() => remove(t)}>
                    <Trash2 />
                    <span className="grow">Delete transaction</span>
                  </button>
                </>
              )}
            </section>
          </React.Fragment>
        );
      })}
      {list.length > shown && (
        <button onClick={() => setShown(shown + 60)}>Show more</button>
      )}
    </>
  );
}

export function Reconcile({ x, modal, ctx }) {
  const { d, rates, go, open, back, change, fmt, toast } = ctx,
    { step, at, amount, off } = modal;
  const [busy, setBusy] = useState(false),
    [denied, setDenied] = useState(false),
    [real, setReal] = useState(null);
  async function check(e) {
    e.preventDefault();
    const data = new FormData(e.target),
      time = data.get("time"),
      moment = time
        ? new Date(data.get("day") + "T" + time).getTime()
        : new Date(data.get("day") + "T23:59:59.999").getTime();
    if (!(moment < Date.now()))
      return toast("Choose a moment in the past. For today, add a time.");
    setBusy(true);
    try {
      const { messages } = hasChats(x)
        ? await Sms.read({ from: x.sms.from, since: moment })
        : { messages: [] };
      // Older alerts only add to the saved list here. Balances wait for Yes.
      change((d) => extend(ingest(d, x.id, messages, rates).d, x.id, moment));
      go({
        ...modal,
        step: 2,
        at: moment,
        amount: +data.get("amount"),
        day: data.get("day"),
        time,
        off: null,
      });
    } catch (e) {
      setDenied(e.code === "DENIED");
      if (e.code !== "DENIED") toast(e.message || "Could not read messages");
    }
    setBusy(false);
  }
  if (step === 1)
    return (
      <form onSubmit={check}>
        <h2>Reconcile balance</h2>
        <p>
          Enter a balance you know was right. Every transaction since then is
          added up to work out today's balance.
        </p>
        {denied && <SmsHelp retry={() => setDenied(false)} />}
        <label>
          Date
          <input
            type="date"
            name="day"
            required
            max={dayOf(Date.now())}
            defaultValue={modal.day}
          />
        </label>
        <label>
          Time · optional
          <input type="time" name="time" defaultValue={modal.time} />
          <small>Leave empty to use the end of that day.</small>
        </label>
        <label>
          Balance then · {x.cur}
          <input
            required
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            name="amount"
            placeholder="0"
            defaultValue={modal.amount}
          />
        </label>
        <button className="primary" disabled={busy}>
          {busy ? "Adding up…" : "Continue"}
        </button>
      </form>
    );
  const left =
      off ||
      new Set(
        txOf(d, x.id)
          .filter((t) => t.off)
          .map((t) => t.id),
      ),
    p = preview(d, x.id, at, amount, left),
    waiting = x.sms.waiting.filter((w) => w.at > at).length,
    gap = real === null || real === "" ? 0 : +real - p.balance,
    blocked = waiting > 0 || p.low || (real !== null && real === "");
  const confirmIt = () => {
    change((d) =>
      reconcile(d, x.id, at, amount, left, real === null ? undefined : +real),
    );
    back();
    toast("Balances updated");
  };
  return (
    <>
      <h2>Does this look right?</h2>
      <section>
        <div className="entry">
          <div className="grow">
            Balance then<small>{when(at)}</small>
          </div>
          {fmt(amount, x.cur)}
        </div>
        <div className="entry">
          Money in<b className="pos">+{fmt(p.in, x.cur)}</b>
        </div>
        <div className="entry">
          Money out<b className="neg">−{fmt(p.out, x.cur)}</b>
        </div>
        <div className="entry">
          <div className="grow">Balance now</div>
          <h3>{fmt(p.balance, x.cur)}</h3>
        </div>
      </section>
      {waiting > 0 && (
        <section className="notice">
          <strong>{plural(waiting, "message")} to review first</strong>
          <p>They could change this result.</p>
          <button onClick={() => open({ kind: "smsreview", id: x.id })}>
            Review messages <ChevronRight />
          </button>
        </section>
      )}
      {p.low && (
        <section className="notice">
          <strong>This goes below zero</strong>
          <p>
            Check the date and starting balance, or leave out a transaction that
            isn't yours.
          </p>
        </section>
      )}
      <details>
        <summary>{plural(p.list.length, "transaction")}</summary>
        {p.list.map((t) => (
          <label
            key={t.id}
            className={"entry flow" + (left.has(t.id) ? "" : flow(t.dir))}
          >
            <div className="grow">
              {nameOf(d, t) || t.type}
              <small>
                <span className={t.dir > 0 ? "pos" : "neg"}>
                  {t.dir > 0 ? "+" : "−"}
                  {fmt(t.value, x.cur)}
                </span>{" "}
                · {when(t.at)}
              </small>
            </div>
            <input
              type="checkbox"
              checked={!left.has(t.id)}
              onChange={() => {
                const next = new Set(left);
                next.delete(t.id) || next.add(t.id);
                go({ ...modal, off: next });
              }}
            />
          </label>
        ))}
      </details>
      <p>
        {hasChats(x) && "Alerts deleted from this phone can't be found. "}
        Balances before {when(at)} won't change.
      </p>
      {real !== null && (
        <label>
          Real balance now · {x.cur}
          <input
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            autoFocus
            value={real}
            onChange={(e) => setReal(e.target.value)}
          />
          {Math.abs(gap) >= 0.005 && (
            <small>
              {fmt(Math.abs(gap), x.cur)} {gap > 0 ? "more" : "less"} than your
              transactions. It will be saved as an unlisted difference.
            </small>
          )}
        </label>
      )}
      <div className="actions">
        <button className="primary" disabled={blocked} onClick={confirmIt}>
          {real === null ? "Yes, update balances" : "Update to real balance"}
        </button>
        <div className="row">
          <button onClick={() => go({ ...modal, step: 1 })}>Change date</button>
          {real === null ? (
            <button onClick={() => setReal("")}>Enter real balance</button>
          ) : (
            <button onClick={() => setReal(null)}>Use calculated</button>
          )}
        </div>
      </div>
    </>
  );
}

const icons = {
  run: <RefreshCw className="spin" />,
  ok: <Check className="pos" />,
  bad: <CircleAlert className="neg" />,
};
/** Progress while messages and prices refresh. */
export function Refreshing({ sync, close, fix }) {
  const rows = [
      ["Bank messages", sync.sms],
      ["Prices and rates", sync.prices],
    ].filter(([, s]) => s),
    running = rows.some(([, s]) => s.state === "run");
  return (
    <div className="sync" role="status">
      <div className="row">
        <strong>
          {running
            ? "Refreshing your balances"
            : rows.some(([, s]) => s.state === "bad")
              ? "Refresh incomplete"
              : "Balances are up to date"}
        </strong>
        {!running && (
          <button aria-label="Close" onClick={close}>
            <X />
          </button>
        )}
      </div>
      {rows.map(([label, s]) => (
        <div className="sync-row" key={label}>
          {icons[s.state]}
          <span>{label}</span>
          <small>{s.text}</small>
        </div>
      ))}
      {sync.sms?.denied && <button onClick={fix}>Allow SMS access</button>}
      <div className={"bar" + (running ? " on" : "")} />
    </div>
  );
}
