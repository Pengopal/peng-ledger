// Works out what was spent, from saved transactions and cash balances.
// Everything here is calculated when shown; only the owner's choices are saved.
import { dayOf } from "./bank.js";
import { withoutPhone } from "./sms-fields.js";
import { isBuiltIn, isName, tidy } from "./categories.js";
import { addMonths, subscriptions } from "./subscriptions.js";

const DAY = 86400000;
const round = (n) => Math.round(n * 100) / 100;
const add = (a) => round(a.reduce((s, v) => s + v, 0));
const at = (day) => new Date(day + "T12:00").getTime();
export const money = (d) => d.money || {};
const isCash = (i) => i.cat === "Cash" && !i.sym && !i.investment && !i.debt;
// A bank account the owner updates by hand.
const byHand = (i) =>
  !i.sym &&
  !i.investment &&
  !i.debt &&
  !i.sms?.from.length &&
  /bank|saving|checking|current account/i.test(i.cat);
const isGap = (t) => t.id.startsWith("gap-");
const isRefund = (t) =>
  t.dir > 0 && (t.type === "Refund" || (t.man && /\brefund/i.test(partyOf(t))));
const isWithdrawal = (t) => t.dir < 0 && t.type === "ATM withdrawal";
const isTransfer = (t) =>
  t.dir < 0
    ? /^(Transfer out|Money out|Fee)$/.test(t.type)
    : /^(Transfer in|Money in|Deposit)$/.test(t.type);

export const partyOf = (t) => t.identity?.name || t.who;
export const shopOf = (d, who) => {
  const shop = tidy(who),
    into = shop.key && money(d).shops?.[shop.key]?.into;
  return into ? { ...shop, key: into, joined: true } : shop;
};
/** The name the owner gave a transaction or its shop, or the bank's text. */
export const nameOf = (d, t) =>
  money(d).tx?.[t.id]?.name ||
  money(d).shops?.[shopOf(d, partyOf(t)).key]?.name ||
  withoutPhone(partyOf(t) || "");
const isMe = (d, shop) =>
  !!shop.person && (money(d).names || []).some((n) => isName(shop.person, n));

/** Money that left one tracked account and reached another, in any currency. */
export function transfers(d, rates) {
  const cur = new Map(d.items.map((i) => [i.id, i.cur])),
    usd = (t) => t.value / rates[cur.get(t.item)],
    mine = (t) => {
      const shop = tidy(partyOf(t));
      // A name that is not the owner's belongs to somebody else.
      return !shop.name || isMe(d, shop);
    },
    open = (d.tx || []).filter(
      (t) =>
        !t.off &&
        !isGap(t) &&
        t.own == null &&
        !["family", "skip"].includes(
          money(d).tx?.[t.id]?.kind ??
            money(d).shops?.[shopOf(d, partyOf(t)).key]?.kind,
        ) &&
        cur.has(t.item) &&
        isTransfer(t),
    ),
    into = open.filter((t) => t.dir > 0),
    options = [];
  for (const out of open.filter((t) => t.dir < 0))
    for (const t of into) {
      const gap = Math.abs(t.at - out.at),
        named = !!tidy(partyOf(out)).name || !!tidy(partyOf(t)).name,
        // Without any name, only a close match counts.
        limit = named ? 2 * DAY : DAY / 4;
      if (
        t.item !== out.item &&
        gap <= limit &&
        Math.abs(usd(out) - usd(t)) <= 0.05 * usd(out) &&
        mine(t) &&
        (mine(out) || !money(d).names)
      )
        options.push([gap, out, t]);
    }
  const pairs = new Map(),
    used = new Set();
  for (const [, out, t] of options.sort((a, b) => a[0] - b[0]))
    if (!pairs.has(out.id) && !used.has(t.id)) {
      pairs.set(out.id, t.id);
      used.add(t.id);
    }
  return pairs;
}
/** Names that look like the owner's: they sent money to their own account. */
export function suggestNames(d, rates) {
  const pairs = transfers(
      { ...d, money: { ...d.money, names: undefined } },
      rates,
    ),
    found = new Map();
  for (const t of d.tx || [])
    if (pairs.has(t.id) && tidy(partyOf(t)).person) {
      const { person, name } = tidy(partyOf(t));
      found.set(person, { name, n: (found.get(person)?.n || 0) + 1 });
    }
  const top = [...found.entries()].sort((a, b) => b[1].n - a[1].n)[0];
  if (!top || top[1].n < 2) return "";
  // Prefer a full spelling when another message has one.
  const full = (d.tx || [])
    .map((t) => tidy(partyOf(t)))
    .filter((s) => s.person && isName(s.person, top[0]))
    .sort((a, b) => b.person.length - a.person.length)[0];
  return tidy(full?.person || top[0]).name;
}

/** The payment a refund gives back, so both land in one category. */
function refunded(list) {
  const pays = list.filter((t) => t.dir < 0).sort((a, b) => b.at - a.at),
    used = new Set(),
    pairs = new Map();
  for (const r of list.filter(isRefund).sort((a, b) => a.at - b.at)) {
    const key = tidy(partyOf(r)).key,
      p = pays.find(
        (p) =>
          p.item === r.item &&
          p.amount === r.amount &&
          p.cur === r.cur &&
          p.at <= r.at &&
          r.at - p.at <= 60 * DAY &&
          !used.has(p.id) &&
          (!key || !tidy(partyOf(p)).key || tidy(partyOf(p)).key === key),
      );
    if (p) {
      used.add(p.id);
      pairs.set(r.id, p);
    }
  }
  return pairs;
}

/**
 * Every payment, with amounts in USD so any display currency can be used.
 * `kind`: spend, own, family, skip, cash (withdrawn) or ask (needs an answer).
 */
export function entries(d, rates) {
  if (d.demo) return [];
  const { shops = {}, tx: chosen = {}, splits = {} } = money(d),
    items = new Map(d.items.map((i) => [i.id, i])),
    list = (d.tx || []).filter((t) => !t.off && !isGap(t) && items.has(t.item)),
    pairs = transfers(d, rates),
    back = refunded(list),
    today = dayOf(Date.now()),
    out = [];
  const make = (e) => {
    // Parts of one bank payment share its name and switches, not its category.
    const pick = e.part
        ? { ...chosen[e.of], cat: undefined, kind: undefined }
        : chosen[e.id] || {},
      shop = shops[e.shop] || {};
    out.push({
      cat: "",
      ...e,
      kind: pick.kind || e.kind,
      cat: pick.cat ?? e.cat ?? "",
      once: pick.once ?? e.once ?? false,
      name: e.note || pick.name || (e.shop && shop.name) || e.name,
      label: e.note || pick.name || "",
      // The shop's own name, whatever this payment is called.
      shopName: (e.shop && shop.name) || e.name,
      // Chosen for this payment only, so its shop's category does not apply.
      alone: pick.cat != null || !!pick.kind,
      left: !!(pick.out ?? e.out),
      day: dayOf(e.at),
    });
  };
  /** What a payment is before the owner's choice for that one payment. */
  const judge = (t) => {
    const shop = shopOf(d, partyOf(t)),
      saved = shops[shop.key] || {};
    let kind = "spend",
      cat = saved.cat ?? shop.cat;
    if (t.own) kind = "own";
    else if (saved.kind) kind = saved.kind;
    else if (pairs.has(t.id) && t.own == null) kind = "own";
    else if (isMe(d, shop) && t.own == null) {
      if (shop.wallet) cat ||= "bills";
      else kind = "own";
    }
    return { shop: shop.key, kind, cat, name: shop.name };
  };
  /** Adds a payment, or one entry for each category it was split over. */
  const pay = (e, id, t) => {
    const parts = splits[t.id] || [],
      used = add(parts.map((p) => p.amount)),
      whole = { amount: e.amount, usd: e.usd },
      share = (v) => ({
        amount: e.refund ? -v : v,
        usd: (e.usd * v) / t.amount,
      });
    if (
      !parts.length ||
      used > t.amount + 0.005 ||
      (chosen[t.id]?.kind || e.kind) !== "spend"
    )
      return make(e);
    const base = { ...e, of: id, whole, main: chosen[t.id]?.cat ?? e.cat };
    parts.forEach((p, n) =>
      make({
        ...base,
        ...share(p.amount),
        id: id + "#" + n,
        part: n + 1,
        note: p.note,
        cat: p.cat === "skip" ? "" : p.cat,
        kind: p.cat === "skip" ? "skip" : "spend",
      }),
    );
    const rest = round(t.amount - used);
    if (rest > 0) make({ ...base, ...share(rest) });
  };
  const cashFor = new Map();
  for (const t of list) {
    const usd = t.value / rates[items.get(t.item).cur],
      base = {
        id: t.id,
        at: t.at,
        item: t.item,
        amount: t.amount,
        cur: t.cur,
        usd,
        t,
        ...(pairs.has(t.id) && { into: pairs.get(t.id) }),
      };
    if (isRefund(t)) {
      const paid = back.get(t.id),
        same = paid && judge(paid),
        choice = paid && chosen[paid.id],
        own = judge(t);
      const e = {
        ...base,
        ...own,
        // An unnamed refund takes the name and category of its payment.
        ...(same && { shop: same.shop, kind: same.kind, cat: same.cat }),
        ...(choice?.cat != null && { cat: choice.cat }),
        ...(choice?.kind && { kind: choice.kind }),
        once: choice?.once,
        out: choice?.out,
        name: own.name || same?.name || "Refund",
        amount: -t.amount,
        usd: -usd,
        refund: true,
        for: paid?.id,
      };
      if (paid) pay(e, t.id, paid);
      else make(e);
    } else if (t.dir < 0) {
      if (isWithdrawal(t)) {
        // The cash counts when a later cash balance shows it was spent.
        const purse = d.items.find(
          (i) => isCash(i) && i.cur === t.cur && i.log[0].day <= dayOf(t.at),
        );
        if (purse) cashFor.set(purse.id, [...(cashFor.get(purse.id) || []), t]);
        make({
          ...base,
          shop: "",
          name: purse ? "Cash withdrawn" : "Cash from ATM",
          kind: purse ? "cash" : "spend",
          cat: "cash",
        });
      } else {
        const e = { ...base, ...judge(t), refunded: false };
        if (t.type === "Fee" && e.kind === "spend") e.cat ||= "banking";
        pay(e, t.id, t);
      }
    } else if (
      (chosen[t.id]?.kind ?? shops[shopOf(d, partyOf(t)).key]?.kind) ===
      "family"
    )
      // Shown beside family payments; it was never spending.
      make({
        ...base,
        ...judge(t),
        kind: "family",
        amount: -t.amount,
        usd: -usd,
      });
  }
  const gone = new Set([...back.values()].map((p) => p.id));
  for (const e of out) if (gone.has(e.of || e.id)) e.refunded = true;

  for (const item of d.items.filter((i) => isCash(i) || byHand(i))) {
    const cash = isCash(item),
      taken = cashFor.get(item.id) || [],
      own = list.filter((t) => t.item === item.id),
      // After this day the balance only follows added transactions.
      stop = item.sms ? dayOf(item.sms.known.at) : today,
      log = item.log.filter((l) => l.day <= stop && l.day <= today);
    let carried = 0;
    const seen = new Set();
    for (let i = 1; i < log.length; i++) {
      const from = log[i - 1],
        to = log[i],
        between = (t) => {
          const day = dayOf(t.at);
          return day > from.day && day <= to.day;
        },
        mine = own.filter(between),
        listed = add(mine.map((t) => t.dir * t.value)),
        got = taken.filter(between);
      carried = round(carried + add(got.map((t) => t.amount)));
      const drop = round(from.q * from.p + listed - to.q * to.p);
      // Added transactions explain this change, so nothing was counted yet.
      if (mine.length && !drop) continue;
      for (const t of taken) if (dayOf(t.at) <= to.day) seen.add(t.id);
      const spent = round(carried + drop);
      carried = 0;
      if (spent <= 0) continue;
      const id = (cash ? "cash:" : "fall:") + item.id + "|" + to.day,
        base = {
          id,
          at: at(to.day),
          item: item.id,
          cur: item.cur,
          shop: "",
          since: from.day,
        },
        rate = rates[item.cur];
      if (!cash) {
        make({
          ...base,
          amount: spent,
          usd: spent / rate,
          name: item.name + " went down",
          kind: "ask",
        });
        continue;
      }
      const parts = splits[id] || [],
        used = add(parts.map((p) => p.amount));
      if (used > spent + 0.005)
        make({
          ...base,
          amount: spent,
          usd: spent / rate,
          name: "Cash spending",
          kind: "spend",
          cash: spent,
          over: true,
        });
      else {
        parts.forEach((p, n) =>
          make({
            ...base,
            id: id + "#" + n,
            split: id,
            note: p.note,
            amount: p.amount,
            usd: p.amount / rate,
            cat: p.cat === "skip" ? "" : p.cat,
            kind: p.cat === "skip" ? "skip" : "spend",
            name: "Cash",
            cash: spent,
          }),
        );
        const rest = round(spent - used);
        if (rest > 0)
          make({
            ...base,
            amount: rest,
            usd: rest / rate,
            cat: "cash",
            name: "Cash spending",
            kind: "spend",
            cash: spent,
          });
      }
    }
    // Withdrawn after the last cash update.
    for (const t of taken)
      if (!seen.has(t.id)) out.find((e) => e.id === t.id).pending = true;
  }
  return out.sort((a, b) => b.at - a.at);
}
export const needsAnswer = (e) =>
  e.kind === "ask" || (e.kind === "spend" && !e.cat);

// ---- Periods -------------------------------------------------------------
export const monthOf = (day) => {
  const from = day.slice(0, 7) + "-01";
  return { type: "month", from, to: dayBefore(addMonths(from, 1)) };
};
export const yearOf = (day) => ({
  type: "year",
  from: day.slice(0, 4) + "-01-01",
  to: day.slice(0, 4) + "-12-31",
});
const shift = (day, n) =>
  new Date(Date.parse(day) + n * DAY).toISOString().slice(0, 10);
const dayBefore = (day) => shift(day, -1);
export const length = ({ from, to }) =>
  Math.round((Date.parse(to) - Date.parse(from)) / DAY) + 1;
/** The period `n` steps later, or earlier when negative. */
export function step(span, n) {
  if (span.type === "month") return monthOf(addMonths(span.from, n));
  if (span.type === "year") return yearOf(addMonths(span.from, 12 * n));
  const days = length(span) * n;
  return { ...span, from: shift(span.from, days), to: shift(span.to, days) };
}
/** What to compare with. A period still running is compared up to the same day. */
export function previous(span, today) {
  const before = step(span, -1);
  if (span.type === "dates" || today >= span.to || today < span.from)
    return before;
  const same = addMonths(today, span.type === "month" ? -1 : -12);
  return { ...before, to: same < before.to ? same : before.to, part: true };
}
const names = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
export const dayText = (day) => {
  const [y, m, n] = day.split("-");
  return +n + " " + names[m - 1] + " " + y;
};
export function spanName(span) {
  if (span.type === "year") return span.from.slice(0, 4);
  if (span.type === "month")
    return new Date(span.from).toLocaleDateString("en-GB", {
      timeZone: "UTC",
      month: "long",
      year: "numeric",
    });
  return dayText(span.from) + " – " + dayText(span.to);
}
/** The months drawn as bars. */
function monthsFor(span) {
  const end = monthOf(span.to),
    count =
      span.type === "month"
        ? 6
        : span.type === "year"
          ? 12
          : (+span.to.slice(0, 4) - +span.from.slice(0, 4)) * 12 +
            (+span.to.slice(5, 7) - +span.from.slice(5, 7)) +
            1;
  if (count < 2) return [];
  return Array.from({ length: Math.min(count, 24) }, (_, i) =>
    step(end, i - Math.min(count, 24) + 1),
  );
}

// ---- Totals --------------------------------------------------------------
const sum = (a) => a.reduce((s, e) => s + e.usd, 0);
const group = (list, key) => {
  const m = new Map();
  for (const e of list) m.set(key(e), [...(m.get(key(e)) || []), e]);
  return m;
};
/** Spending these settings could count, before anything is left out. */
export const eligible = (view) => (e) =>
  e.kind === "spend" && (view.once || !e.once);
/** One payment left out, on its own page or in this report. */
export const isLeft = (view) => (e) =>
  e.left ||
  !!view.off?.pays?.some((id) => id === e.id || (e.for && id === e.for));
/** Counted in the main total. */
export const counts = (view) => {
  const ok = eligible(view),
    left = isLeft(view);
  return (e) => ok(e) && !left(e) && !view.off?.cats?.includes(e.cat);
};
/** Parts of one payment count as one. */
const number = (a) =>
  new Set(a.filter((e) => !e.refund).map((e) => e.of || e.id)).size;
/** Every month with records, for the chart that scrolls. At least six. */
export function monthly(list, view, today, rate, since = today) {
  const total = new Map(),
    ok = counts(view),
    late = monthOf(view.from > today ? view.from : today).from;
  for (const e of list)
    if (ok(e) && (!view.ids || view.ids.includes(e.item)))
      total.set(e.day.slice(0, 7), (total.get(e.day.slice(0, 7)) || 0) + e.usd);
  let from = [since, view.from, addMonths(late, -5)].sort()[0].slice(0, 7);
  const out = [];
  for (let day = from + "-01"; day <= late; day = addMonths(day, 1))
    out.push({
      from: day,
      total: round((total.get(day.slice(0, 7)) || 0) * rate),
    });
  return out;
}
export const inside =
  ({ from, to, ids }) =>
  (e) =>
    e.day >= from && e.day <= to && (!ids || ids.includes(e.item));
/** Shops ranked by amount. Payments without a shop name stay apart. */
export function shopsOf(list) {
  return [
    ...group(
      list.filter((e) => e.shop),
      (e) => e.shop,
    ),
  ]
    .map(([key, a]) => ({
      key,
      name: a[0].shopName,
      cat: (a.find((e) => !e.alone && !e.part) || a[0]).cat,
      usd: sum(a),
      n: number(a),
    }))
    .sort((a, b) => b.usd - a.usd);
}
/**
 * Everything a page or a saved report shows, in the display currency.
 * `view` is a period with `ids` (accounts, or null for all), `once`, and
 * `off`: the categories and payments left out of the total.
 */
export function figures(d, list, view, today, rate) {
  const use = list.filter((e) => !view.ids || view.ids.includes(e.item)),
    mine = use.filter(inside(view)),
    counted = mine.filter(counts(view)),
    could = mine.filter(eligible(view)),
    left = isLeft(view),
    byCat = (list) =>
      [...group(list, (e) => e.cat)]
        .map(([id, a]) => ({
          id,
          total: v(sum(a)),
          n: number(a),
          cash: a.every((e) => e.cash),
        }))
        .sort((a, b) => b.total - a.total),
    v = (usd) => round(usd * rate),
    total = (span) => v(sum(use.filter(inside(span)).filter(counts(view)))),
    before = previous(view, today),
    first = use.reduce((a, e) => (e.day < a ? e.day : a), today),
    // Records that start halfway would make a misleading comparison.
    from = shift(before.from, 31),
    comparable = first <= (from < before.to ? from : before.to),
    moved = (kind) => v(sum(mine.filter((e) => e.kind === kind && e.usd > 0))),
    brief = (e) => ({
      id: e.id,
      name: e.name || "No name",
      day: e.day,
      amount: v(e.usd),
      cat: e.cat,
      shop: e.shop,
    }),
    ask = mine.filter(needsAnswer),
    subs = subscriptions(d, use, today).filter((s) => !s.ended && s.every);
  return {
    total: v(sum(counted)),
    n: number(counted),
    before: comparable ? total(before) : null,
    part: !!before.part,
    months: monthsFor(view)
      // Longer periods leave out months without records.
      .filter(
        (m) => view.type === "month" || (m.to >= first && m.from <= today),
      )
      .map((m) => ({
        from: m.from,
        // Chosen dates may cover only part of their first and last month.
        total: total(
          view.type === "dates"
            ? {
                from: m.from > view.from ? m.from : view.from,
                to: m.to < view.to ? m.to : view.to,
              }
            : m,
        ),
      })),
    cats: byCat(counted),
    // Unticked categories, and single payments left out.
    off: byCat(
      could.filter((e) => !left(e) && view.off?.cats?.includes(e.cat)),
    ),
    left: could.filter(left).map(brief),
    shops: shopsOf(counted)
      .filter((s) => s.usd > 0)
      .slice(0, 12)
      .map((s) => ({ ...s, usd: undefined, total: v(s.usd) })),
    once: mine
      .filter((e) => e.kind === "spend" && e.once && !left(e))
      .map(brief),
    largest: counted
      .filter(
        (e) => !e.refund && !e.refunded && (!e.cash || e.split) && e.usd > 0,
      )
      .sort((a, b) => b.usd - a.usd)
      .slice(0, 10)
      .map(brief),
    moved: {
      own: moved("own"),
      family: moved("family"),
      skip: moved("skip"),
      cash: moved("cash"),
      pending: v(sum(mine.filter((e) => e.pending))),
    },
    ask: { n: ask.length, total: v(sum(ask)) },
    subs: subs.length
      ? {
          month: round(add(subs.map((s) => (s.usd * rate) / s.every))),
          list: subs.map((s) => ({
            name: s.name,
            every: s.every,
            amount: v(s.usd),
          })),
        }
      : null,
  };
}
/** Far above the owner's usual payment: worth asking if it was a one-time cost. */
export function unusual(list) {
  const a = list
    .filter((e) => e.kind === "spend" && e.usd > 0 && !e.cash)
    .map((e) => e.usd)
    .sort((x, y) => x - y);
  const limit = a.length < 10 ? Infinity : a[Math.floor(a.length / 2)] * 40;
  return (e) => !e.once && e.usd > limit;
}

// ---- The owner's choices ---------------------------------------------------
const set = (d, change) => ({ ...d, money: { ...d.money, ...change } });
const without = (o, ...keys) =>
  Object.fromEntries(
    Object.entries(o || {}).filter(([k]) => !keys.includes(k)),
  );
export const chooseTx = (d, id, change) =>
  set(d, {
    tx: { ...money(d).tx, [id]: { ...money(d).tx?.[id], ...change } },
  });
export const chooseShop = (d, key, change) =>
  set(d, {
    shops: {
      ...money(d).shops,
      [key]: { ...money(d).shops?.[key], ...change },
    },
  });
/**
 * Puts a payment in a category, or outside spending with `kind`.
 * With `all`, every payment from that shop follows, except ones chosen alone.
 */
export function sort(d, e, { cat, kind = "spend" }, all) {
  const choice = cat != null ? { cat, kind } : { cat: undefined, kind };
  if (!all || !e.shop) return chooseTx(d, e.id, choice);
  const next = chooseShop(d, e.shop, choice),
    own = money(d).tx?.[e.id];
  // The choice for all of them replaces an earlier one for just this payment.
  return own
    ? set(next, {
        tx: {
          ...money(next).tx,
          [e.id]: { ...own, cat: undefined, kind: undefined },
        },
      })
    : next;
}
export const setSplit = (d, id, parts) =>
  set(d, {
    splits: parts.length
      ? { ...money(d).splits, [id]: parts }
      : without(money(d).splits, id),
  });
/**
 * Names one payment, or every payment from its shop. An empty name goes back
 * to the bank's. A part of a split keeps its name as the note of that part.
 */
export function rename(d, e, name, all) {
  const split = e.split || (e.part && e.of);
  if (split && !all && (e.part || e.id.includes("#"))) {
    const n = +e.id.split("#").pop();
    return setSplit(
      d,
      e.for || split,
      money(d).splits[e.for || split].map((p, i) =>
        i === n ? { ...p, note: name } : p,
      ),
    );
  }
  const one = chooseTx(d, e.of || e.id, {
    name: all ? undefined : name || undefined,
  });
  return all ? chooseShop(one, e.shop, { name: name || undefined }) : one;
}
/** Every payment from a shop follows the shop's category again. */
export const followShop = (d, list) =>
  list.reduce(
    (d, e) => chooseTx(d, e.of || e.id, { cat: undefined, kind: undefined }),
    d,
  );
/** Joins one shop into another, with everything chosen for the second. */
export function joinShop(d, key, into) {
  const shops = { ...money(d).shops };
  for (const [k, s] of Object.entries(shops))
    if (s.into === key) shops[k] = { ...s, into };
  return set(d, { shops: { ...shops, [key]: { into } } });
}
export function deleteCategory(d, id) {
  // An edited built-in one goes back to how it was, and keeps its payments.
  if (isBuiltIn(id))
    return set(d, { cats: money(d).cats.filter((c) => c.id !== id) });
  const clean = (o) =>
    Object.fromEntries(
      Object.entries(o || {}).map(([k, v]) => [
        k,
        v.cat === id ? { ...v, cat: undefined } : v,
      ]),
    );
  return set(d, {
    cats: money(d).cats.filter((c) => c.id !== id),
    shops: clean(money(d).shops),
    tx: clean(money(d).tx),
    splits: Object.fromEntries(
      Object.entries(money(d).splits || {}).map(([k, a]) => [
        k,
        a.map((p) => (p.cat === id ? { ...p, cat: "other" } : p)),
      ]),
    ),
  });
}
/** Drops the choices of a deleted account. Saved reports stay. */
export function forgetItem(d, id) {
  if (!d.money) return d;
  const gone = new Set(
      (d.tx || []).filter((t) => t.item === id).map((t) => t.id),
    ),
    keep = (k) =>
      !gone.has(k) &&
      !k.startsWith("cash:" + id + "|") &&
      !k.startsWith("fall:" + id + "|");
  const only = (o) =>
    Object.fromEntries(Object.entries(o || {}).filter(([k]) => keep(k)));
  return set(d, { tx: only(money(d).tx), splits: only(money(d).splits) });
}
