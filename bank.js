import { parseSms } from "./sms.js";
const DAY = 86400000;
const SHARED = "Which account?",
  REPEAT = "Sent twice?",
  MANUAL = "Already added?";
// These ask about one message only, so an answer never applies to others.
export const single = (why) => [SHARED, REPEAT, MANUAL].includes(why);
export const dayOf = (ms) => {
  const d = new Date(ms);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
};
const round = (n, cur) => {
  const scale = /^(BHD|IQD|JOD|KWD|LYD|OMR|TND)$/.test(cur) ? 1000 : 100;
  return Math.round(n * scale) / scale;
};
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
export const copyOf = (m) => hash(m.from + "|" + m.body);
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

// An account with its own transactions but no chats has an empty `from`.
export const hasChats = (item) => !!item.sms?.from.length;
export const linked = (d) => d.items.filter((i) => hasChats(i) && !i.archived);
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
const READER = 4;
export const sinceMark = (item) =>
  item.sms.reader === READER
    ? Math.max(0, item.sms.mark - DAY)
    : item.sms.since;
export const caughtUp = (d, id) =>
  d.items.find((i) => i.id === id).sms.reader === READER
    ? d
    : patch(d, id, (i) => ({ sms: { ...i.sms, reader: READER } }));
/**
 * The owner once entered the real balance, which left an unlisted difference.
 * A transaction added before it comes out of that difference, and one deleted
 * goes back in, so the balance they entered stays right.
 */
function settleGap(tx, item, t, sign) {
  const gap = tx
    .filter(
      (g) =>
        g !== t &&
        g.item === item.id &&
        g.id.startsWith("gap-") &&
        !g.off &&
        t.at > item.sms.known.at &&
        g.at >= t.at,
    )
    .sort((a, b) => a.at - b.at)[0];
  if (!gap) return tx;
  const left = round(gap.dir * gap.value - sign * t.dir * t.value, item.cur),
    value = Math.abs(left);
  return tx.flatMap((g) =>
    g !== gap
      ? [g]
      : left
        ? [{ ...g, dir: Math.sign(left), amount: value, value }]
        : [],
  );
}
function addTx(d, item, fresh) {
  let tx = d.tx || [];
  for (const t of fresh) tx = settleGap(tx, item, t, 1);
  return [...tx, ...fresh];
}
const refKey = (t) => [t.ref, t.dir, t.amount].join();

/** Lets an account without chats keep transactions, from its last record on. */
function startBook(d, id) {
  const item = d.items.find((i) => i.id === id);
  if (item.sms) return d;
  const today = dayOf(Date.now()),
    record = item.log.findLast((l) => l.day <= today),
    at = new Date((record?.day || today) + "T00:00").getTime();
  return patch(d, id, () => ({
    sms: {
      from: [],
      ends: [],
      known: { at, amount: record ? round(record.q * record.p, item.cur) : 0 },
      since: at,
      mark: at,
      waiting: [],
      skipped: [],
    },
  }));
}
/** A transaction the owner enters. Before the known balance it is only history. */
export function addManual(d, id, { at, dir, amount, who }) {
  const next = startBook(d, id),
    item = next.items.find((i) => i.id === id);
  return rebuild(
    {
      ...next,
      tx: addTx(next, item, [
        {
          id: "own-" + crypto.randomUUID(),
          item: id,
          at: at + 1,
          dir,
          amount,
          cur: item.cur,
          value: amount,
          type: dir > 0 ? "Money in" : "Money out",
          who,
          end: "",
          ref: "",
          man: true,
        },
      ]),
    },
    id,
  );
}
/** Deletes a transaction for good: its message is not counted again. */
export function removeTx(d, id, key) {
  const item = d.items.find((i) => i.id === id),
    t = (d.tx || []).find((t) => t.item === id && t.id === key);
  if (!t) return d;
  const tx = (t.off ? d.tx : settleGap(d.tx, item, t, -1)).filter(
    (v) => v !== t,
  );
  return rebuild(
    patch({ ...d, tx }, id, (i) => ({
      sms: {
        ...i.sms,
        skipped: t.copy
          ? [
              ...i.sms.skipped,
              key,
              // Another chat may have reported the same payment.
              ...(t.ref ? ["ref:" + refKey(t)] : []),
            ]
          : i.sms.skipped,
      },
    })),
    id,
  );
}
/** Similar transactions already saved within a day. */
export const similar = (d, id, { at, dir, amount }) =>
  txOf(d, id).filter(
    (t) => t.dir === dir && t.value === amount && Math.abs(t.at - at) <= DAY,
  );
/** The balance from the known one and every counted transaction. */
export function tally(d, id) {
  const item = d.items.find((i) => i.id === id);
  if (item.sms) return closings(d, item);
  const l = item.log.findLast((l) => l.day <= dayOf(Date.now()));
  return { balance: l ? round(l.q * l.p, item.cur) : 0, low: false };
}

/** Daily closing balances from the known balance. Days before it stay as they are. */
function closings(d, item) {
  let v = item.sms.known.amount;
  const days = new Map([[dayOf(item.sms.known.at), v]]);
  for (const t of counted(d, item)) {
    v = round(v + t.dir * t.value, item.cur);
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

export const readAlert = (d, item, m, codes) =>
  parseSms(m.body, codes, {
    account: item.cur,
    from: m.from,
    rules: d.partyRules,
  });
function toTx(item, m, r, rates) {
  const same = r.cur === item.cur;
  return {
    id: fingerprint(m),
    item: item.id,
    at: m.at,
    dir: r.dir,
    amount: r.amount,
    cur: r.cur,
    value: same
      ? r.amount
      : round((r.amount * rates[item.cur]) / rates[r.cur], item.cur),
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
    refs = new Set([
      ...mine.filter((t) => t.ref).map(refKey),
      ...item.sms.skipped
        .filter((k) => k.startsWith("ref:"))
        .map((k) => k.slice(4)),
    ]),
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
    if (seen.has(key) || single(asked.get(key))) continue;
    seen.add(key);
    if (asked.has(key)) settled.add(key);
    let r = readAlert(d, item, m, codes);
    if (r.kind === "ignore") continue;
    if (r.kind === "review") {
      if (!r.cur) r = { ...r, cur: item.cur };
      const rule = d.smsRules?.[wording(m.body)];
      if (rule === "ignore") continue;
      if (
        rule &&
        r.single &&
        ["Unknown type", "Check the amount"].includes(r.reason)
      )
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
    const ref = refKey(r);
    if (r.ref && refs.has(ref)) continue;
    if (r.ref) refs.add(ref);
    // Networks sometimes deliver one text twice.
    if (copies.get(copyOf(m))?.some((at) => Math.abs(at - m.at) < 3600000)) {
      waiting.push({ id: key, at: m.at, from: m.from, why: REPEAT });
      continue;
    }
    // The owner may have entered this payment before its message was read.
    if (
      mine.some(
        (t) =>
          t.man &&
          t.dir === r.dir &&
          t.amount === r.amount &&
          t.cur === r.cur &&
          Math.abs(t.at - m.at) <= DAY,
      )
    ) {
      waiting.push({ id: key, at: m.at, from: m.from, why: MANUAL });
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
  if (remember && !single(why))
    next.smsRules = { ...d.smsRules, [wording(m.body)]: answer };
  if (answer === "ignore") return next;
  const r = readAlert(d, item, m, new Set(Object.keys(rates))),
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
// Reading chats again, or stopping, keeps what the owner entered.
const kept = (id) => (t) => t.item !== id || t.man;
export function link(d, id, { from, ends, amount, since }) {
  const now = Date.now();
  return rebuild(
    patch({ ...d, tx: (d.tx || []).filter(kept(id)) }, id, () => ({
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
        item.cur,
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
    gap = real == null ? 0 : round(real - balance, item.cur),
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
/** Stops reading chats. Balances and the owner's own transactions stay. */
export function forget(d, id) {
  const tx = (d.tx || []).filter(kept(id)),
    // The balance already includes all of them, even if a clock ran ahead.
    now = Math.max(Date.now(), ...txOf({ tx }, id).map((t) => t.at));
  return {
    ...patch(d, id, (i) => {
      if (!tx.some((t) => t.item === id)) return { sms: undefined };
      const l = i.log.findLast((l) => l.day <= dayOf(now));
      return {
        sms: {
          from: [],
          ends: [],
          known: { at: now, amount: l ? round(l.q * l.p, i.cur) : 0 },
          since: i.sms.since,
          mark: now,
          waiting: [],
          skipped: [],
        },
      };
    }),
    tx,
  };
}
export const deleteItem = (d, id) => ({
  ...d,
  items: d.items.filter((i) => i.id !== id),
  ...(d.tx && { tx: d.tx.filter((t) => t.item !== id) }),
});
