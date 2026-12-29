import { parseSms } from "./sms.js";
const DAY = 86400000;
const SHARED = "Which account?",
  REPEAT = "Sent twice?";
export const dayOf = (ms) => {
  const d = new Date(ms);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
};
const round = (n) => Math.round(n * 100) / 100;
function hash(text) {
  let a = 0xdeadbeef,
    b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}
export const fingerprint = (m) => hash(m.from + "|" + m.at + "|" + m.body);
const copyOf = (m) => hash(m.from + "|" + m.body);
// Wording without amounts, dates or upper-case names, so similar alerts match.
const wording = (body) =>
  hash(
    body
      .replace(/\S*\d\S*/g, " ")
      .replace(/\b[A-Z][A-Z.&'-]+\b/g, " ")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim(),
  );

export const linked = (d) => d.items.filter((i) => i.sms && !i.archived);
export const txOf = (d, id) => (d.tx || []).filter((t) => t.item === id);
const counted = (d, item) =>
  txOf(d, item.id)
    .filter((t) => !t.off && t.at > item.sms.known.at)
    .sort((a, b) => a.at - b.at);
// Banks show three or four digits of the same account.
const endsMatch = (item, own) =>
  !!own && item.sms.ends.some((e) => e.endsWith(own) || own.endsWith(e));
const patch = (d, id, change) => ({
  ...d,
  items: d.items.map((i) => (i.id === id ? { ...i, ...change(i) } : i)),
});
// Raise this when sms.js learns to read more alerts. Every linked chat is then
// read once more from its start, because older versions passed those messages.
const READER = 3;
export const sinceMark = (item) =>
  item.sms.reader === READER
    ? Math.max(0, item.sms.mark - DAY)
    : item.sms.since;
export const caughtUp = (d, id) =>
  d.items.find((i) => i.id === id).sms.reader === READER
    ? d
    : patch(d, id, (i) => ({ sms: { ...i.sms, reader: READER } }));
/**
 * Adds transactions found late. The owner may already have covered one by
 * entering the real balance, so it comes out of that unlisted difference.
 */
function addTx(d, item, fresh) {
  let tx = d.tx || [];
  for (const t of fresh) {
    const gap = tx
      .filter(
        (g) =>
          g.item === item.id &&
          g.id.startsWith("gap-") &&
          !g.off &&
          t.at > item.sms.known.at &&
          g.at >= t.at,
      )
      .sort((a, b) => a.at - b.at)[0];
    if (!gap) continue;
    const left = round(gap.dir * gap.value - t.dir * t.value),
      value = Math.abs(left);
    tx = tx.flatMap((g) =>
      g !== gap
        ? [g]
        : left
          ? [{ ...g, dir: Math.sign(left), amount: value, value }]
          : [],
    );
  }
  return [...tx, ...fresh];
}

/** Daily closing balances from the known balance. Days before it stay as they are. */
function closings(d, item) {
  let v = item.sms.known.amount;
  const days = new Map([[dayOf(item.sms.known.at), v]]);
  for (const t of counted(d, item)) {
    v = round(v + t.dir * t.value);
    days.set(dayOf(t.at), v);
  }
  return { days, balance: v, low: [...days.values()].some((n) => n < 0) };
}
export function rebuild(d, id) {
  const item = d.items.find((i) => i.id === id),
    { days, low } = closings(d, item);
  // A negative result means an alert is missing: keep the last good balances.
  if (low) return patch(d, id, (i) => ({ sms: { ...i.sms, low: true } }));
  const first = dayOf(item.sms.known.at),
    today = dayOf(Date.now());
  return patch(d, id, (i) => ({
    sms: { ...i.sms, low: false },
    log: [
      ...i.log.filter((l) => l.day < first),
      ...[...days].map(([day, p]) => ({ day, q: 1, p, cost: 0 })),
      ...i.log.filter((l) => l.day > today && !days.has(l.day)),
    ],
  }));
}

function toTx(item, m, r, rates) {
  const same = r.cur === item.cur;
  return {
    id: fingerprint(m),
    item: item.id,
    at: m.at,
    dir: r.dir,
    amount: r.amount,
    cur: r.cur,
    value: same ? r.amount : round((r.amount * rates[item.cur]) / rates[r.cur]),
    type: r.type,
    who: r.who || "",
    end: r.own || "",
    ref: r.ref || "",
    copy: copyOf(m),
    ...(same ? {} : { est: true }),
  };
}
/**
 * Adds new messages to one account. Returns the same `d` when nothing is new.
 * Waiting messages that can now be read, or now have a remembered answer, are settled too.
 */
export function ingest(d, id, messages, rates) {
  const item = d.items.find((i) => i.id === id);
  if (!item?.sms) return { d, added: 0 };
  const codes = new Set(Object.keys(rates)),
    mine = txOf(d, id),
    seen = new Set([...mine.map((t) => t.id), ...item.sms.skipped]),
    asked = new Map(item.sms.waiting.map((w) => [w.id, w.why])),
    settled = new Set(),
    refs = new Set(
      mine.filter((t) => t.ref).map((t) => [t.ref, t.dir, t.amount].join()),
    ),
    sharing = linked(d).filter(
      (i) => i.id !== id && i.sms.from.some((f) => item.sms.from.includes(f)),
    );
  const fresh = [],
    waiting = [],
    copies = new Map();
  const remember = (t) =>
    copies.set(t.copy, [...(copies.get(t.copy) || []), t.at]);
  mine.forEach(remember);
  let mark = item.sms.mark;
  for (const m of messages) {
    if (!item.sms.from.includes(m.from)) continue;
    mark = Math.max(mark, m.at);
    const key = fingerprint(m);
    if (seen.has(key) || [SHARED, REPEAT].includes(asked.get(key))) continue;
    seen.add(key);
    if (asked.has(key)) settled.add(key);
    let r = parseSms(m.body, codes);
    if (r.kind === "ignore") continue;
    if (r.kind === "review") {
      if (!r.cur) r = { ...r, cur: item.cur };
      const rule = d.smsRules?.[wording(m.body)];
      if (rule === "ignore") continue;
      if (rule && r.single)
        r = {
          ...r,
          kind: "payment",
          dir: rule === "in" ? 1 : -1,
          type: rule === "in" ? "Transfer in" : "Transfer out",
        };
    }
    const others = sharing.filter((i) => i.sms.from.includes(m.from));
    if (others.length && !endsMatch(item, r.own)) {
      if (
        others.some(
          (i) => endsMatch(i, r.own) || txOf(d, i.id).some((t) => t.id === key),
        )
      )
        continue;
      waiting.push({ id: key, at: m.at, from: m.from, why: SHARED });
      continue;
    }
    if (r.kind === "review") {
      waiting.push({ id: key, at: m.at, from: m.from, why: r.reason });
      continue;
    }
    const ref = [r.ref, r.dir, r.amount].join();
    if (r.ref && refs.has(ref)) continue;
    if (r.ref) refs.add(ref);
    // Networks sometimes deliver one text twice.
    if (copies.get(copyOf(m))?.some((at) => Math.abs(at - m.at) < 3600000)) {
      waiting.push({ id: key, at: m.at, from: m.from, why: REPEAT });
      continue;
    }
    const t = toTx(item, m, r, rates);
    fresh.push(t);
    remember(t);
  }
  const left = [
    ...item.sms.waiting.filter((w) => !settled.has(w.id)),
    ...waiting,
  ];
  if (
    !fresh.length &&
    left.length === asked.size &&
    left.every((w) => asked.get(w.id) === w.why)
  )
    return { d, added: 0 };
  const next = patch({ ...d, tx: addTx(d, item, fresh) }, id, (i) => ({
    sms: { ...i.sms, mark, waiting: left },
  }));
  return { d: rebuild(next, id), added: fresh.length };
}

/** The owner's answer for a waiting message: "in", "out" or "ignore". */
export function decide(d, id, m, answer, amount, cur, rates, remember) {
  const item = d.items.find((i) => i.id === id),
    key = fingerprint(m),
    why = item.sms.waiting.find((w) => w.id === key)?.why;
  // Already answered, for example by a double tap.
  if (!why) return d;
  // The answer settles this message for every account that shares the chat,
  // except "not this account", which leaves it waiting for the others.
  const only = answer === "ignore" && why === SHARED;
  let next = {
    ...d,
    items: d.items.map((i) =>
      (i.id === id || !only) && i.sms?.waiting.some((w) => w.id === key)
        ? {
            ...i,
            sms: {
              ...i.sms,
              waiting: i.sms.waiting.filter((w) => w.id !== key),
              skipped:
                answer === "ignore" || i.id !== id
                  ? [...i.sms.skipped, key]
                  : i.sms.skipped,
            },
          }
        : i,
    ),
  };
  if (remember && ![SHARED, REPEAT].includes(why))
    next.smsRules = { ...d.smsRules, [wording(m.body)]: answer };
  if (answer === "ignore") return next;
  const r = parseSms(m.body, new Set(Object.keys(rates))),
    dir = answer === "in" ? 1 : -1,
    type =
      r.kind === "payment" && r.dir === dir
        ? r.type
        : dir > 0
          ? "Transfer in"
          : "Transfer out";
  next.tx = addTx(d, item, [
    toTx(item, m, { ...r, dir, type, amount, cur }, rates),
  ]);
  return rebuild(next, id);
}

/** Forgets a waiting message that is no longer on the phone. */
export const drop = (d, id, key) =>
  patch(d, id, (i) => ({
    sms: { ...i.sms, waiting: i.sms.waiting.filter((w) => w.id !== key) },
  }));
export const extend = (d, id, at) =>
  patch(d, id, (i) => ({
    sms: { ...i.sms, since: Math.min(i.sms.since, at) },
  }));
export function link(d, id, { from, ends, amount, since }) {
  const now = Date.now();
  return rebuild(
    patch({ ...d, tx: (d.tx || []).filter((t) => t.item !== id) }, id, () => ({
      sms: {
        from,
        ends,
        known: { at: now, amount },
        since,
        mark: since,
        waiting: [],
        skipped: [],
      },
    })),
    id,
  );
}
export function setKnown(d, id, amount, at = Date.now()) {
  return rebuild(
    patch(d, id, (i) => ({
      sms: { ...i.sms, known: { at, amount }, undo: undefined },
    })),
    id,
  );
}

/** What a known balance at `at` gives today. `off` lists transactions left out. */
export function preview(d, id, at, amount, off) {
  const item = d.items.find((i) => i.id === id),
    list = txOf(d, id).filter((t) => t.at > at),
    draft = {
      ...d,
      tx: list.map((t) => ({ ...t, off: off.has(t.id) })),
    },
    result = closings(draft, {
      ...item,
      sms: { ...item.sms, known: { at, amount } },
    }),
    total = (dir) =>
      round(
        list
          .filter((t) => t.dir === dir && !off.has(t.id))
          .reduce((s, t) => s + t.value, 0),
      );
  return {
    list: list.sort((a, b) => b.at - a.at),
    in: total(1),
    out: total(-1),
    balance: result.balance,
    low: result.low,
  };
}
export function reconcile(d, id, at, amount, off, real) {
  const item = d.items.find((i) => i.id === id),
    before = txOf(d, id).filter((t) => t.at > at && !!t.off !== off.has(t.id)),
    { balance } = preview(d, id, at, amount, off),
    gap = real == null ? 0 : round(real - balance),
    diff = gap ? "gap-" + Date.now().toString(36) : undefined;
  let tx = (d.tx || []).map((t) =>
    t.item === id && t.at > at ? { ...t, off: off.has(t.id) } : t,
  );
  if (diff)
    tx = [
      ...tx,
      {
        id: diff,
        item: id,
        at: Date.now(),
        dir: Math.sign(gap),
        amount: Math.abs(gap),
        cur: item.cur,
        value: Math.abs(gap),
        type: "Unlisted difference",
        who: "",
        end: "",
        ref: "",
      },
    ];
  return rebuild(
    patch({ ...d, tx }, id, (i) => ({
      sms: {
        ...i.sms,
        since: Math.min(i.sms.since, at),
        known: { at, amount },
        undo: {
          known: i.sms.known,
          log: i.log,
          flip: before.map((t) => t.id),
          diff,
        },
      },
    })),
    id,
  );
}
export function undoReconcile(d, id) {
  const { undo } = d.items.find((i) => i.id === id).sms;
  if (!undo) return d;
  return rebuild(
    patch(
      {
        ...d,
        tx: d.tx
          .filter((t) => t.id !== undo.diff)
          .map((t) =>
            t.item === id && undo.flip.includes(t.id)
              ? { ...t, off: !t.off }
              : t,
          ),
      },
      id,
      (i) => ({
        log: undo.log,
        sms: { ...i.sms, known: undo.known, undo: undefined },
      }),
    ),
    id,
  );
}

/** Money that left one linked account and reached another within a day. */
export function pairs(d) {
  const open = (d.tx || []).filter((t) => t.own == null && !t.off),
    used = new Set(),
    found = [];
  for (const out of open.filter(
    (t) => t.dir < 0 && t.type === "Transfer out",
  )) {
    const into = open.find(
      (t) =>
        t.dir > 0 &&
        t.type === "Transfer in" &&
        t.item !== out.item &&
        t.cur === out.cur &&
        !used.has(t.id) &&
        Math.abs(t.at - out.at) <= DAY &&
        // The sender's alert can include a small fee.
        out.amount >= t.amount &&
        out.amount - t.amount <= t.amount * 0.01,
    );
    if (into) {
      used.add(into.id);
      found.push([out, into]);
    }
  }
  return found;
}
export const setOwn = (d, ids, own) => ({
  ...d,
  tx: d.tx.map((t) => (ids.includes(t.id) ? { ...t, own } : t)),
});
export function forget(d, id) {
  return {
    ...patch(d, id, () => ({ sms: undefined })),
    tx: (d.tx || []).filter((t) => t.item !== id),
  };
}
