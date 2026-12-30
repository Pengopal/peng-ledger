// Payments that repeat: how often, when next, and what they cost per month.
const DAY = 86400000;
const days = (a, b) => (Date.parse(b) - Date.parse(a)) / DAY;

/** Same day some months later. 31 January plus one month is 28 or 29 February. */
export function addMonths(day, n) {
  const [y, m, d] = day.split("-").map(Number),
    end = new Date(Date.UTC(y, m + n, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + n, Math.min(d, end)))
    .toISOString()
    .slice(0, 10);
}
const usual = [
  [1, 25, 36],
  [3, 82, 100],
  [6, 172, 194],
  [12, 350, 381],
];
/** How many months apart payments are, when the gaps agree. Otherwise null. */
export function guess(list) {
  const sorted = [...new Set(list)].sort(),
    gaps = sorted.slice(1).map((day, i) => days(sorted[i], day));
  if (!gaps.length) return null;
  return (
    usual.find(([, min, max]) =>
      gaps.every((g) => g >= min && g <= max),
    )?.[0] || null
  );
}
/**
 * Subscriptions the owner set, and shops in that category without a setting.
 * `list` holds entries from `entries()`.
 */
export function subscriptions(d, list, today, also) {
  const saved = d.money?.subs || [],
    all = list.filter(
      (e) =>
        e.kind === "spend" && e.shop && !e.refund && !e.refunded && e.usd > 0,
    ),
    seen = new Set(),
    // A payment split over categories repeats with its full price.
    pays = all
      .filter((e) => !e.of || (!seen.has(e.of) && seen.add(e.of)))
      .map((e) => ({ ...e, ...e.whole })),
    shops = new Set([
      ...(also ? [also] : []),
      ...saved.map((s) => s.shop),
      ...all.filter((e) => e.cat === "subs").map((e) => e.shop),
    ]),
    found = [];
  for (const shop of shops) {
    const mine = pays.filter((e) => e.shop === shop),
      own = saved.filter((s) => s.shop === shop),
      plans = own.length ? own : [{ id: "auto:" + shop, shop }];
    for (const plan of plans) {
      // With two plans at one shop, each payment goes to the nearest price.
      const list = mine
        .filter(
          (e) =>
            plans.length < 2 ||
            plans.reduce((a, b) =>
              Math.abs(b.amount - e.amount) < Math.abs(a.amount - e.amount)
                ? b
                : a,
            ) === plan,
        )
        .sort((a, b) => b.at - a.at);
      const last = list[0];
      if (!last && !own.length && shop !== also) continue;
      const every = plan.every || null,
        hint = every ? null : guess(list.map((e) => e.day)),
        due = last && every && addMonths(last.day, every),
        next = every
          ? plan.next && (!last || plan.next > last.day)
            ? plan.next
            : due
          : null,
        prior = list[1];
      found.push({
        ...plan,
        name: plan.name || last?.shopName || shop,
        saved: own.length > 0,
        every,
        hint,
        next,
        list,
        last: last?.day,
        usd: last?.usd || 0,
        amount: last?.amount ?? plan.amount ?? 0,
        cur: last?.cur,
        late: !!next && !plan.ended && days(next, today) > 10,
        // Exchange rates move prices a little; only a real change is shown.
        was:
          prior &&
          prior.cur === last.cur &&
          Math.abs(last.amount / prior.amount - 1) > 0.1
            ? prior.amount
            : null,
      });
    }
  }
  return found.sort(
    (a, b) =>
      !!a.ended - !!b.ended ||
      !!a.every - !!b.every ||
      (a.next || "9").localeCompare(b.next || "9"),
  );
}
export const setPlan = (d, plan, change) => {
  const subs = d.money?.subs || [],
    { id, shop } = plan,
    known = subs.some((s) => s.id === id),
    next = known
      ? subs.map((s) => (s.id === id ? { ...s, ...change } : s))
      : [...subs, { id: "sub-" + crypto.randomUUID(), shop, ...change }];
  return { ...d, money: { ...d.money, subs: next } };
};
export const removePlan = (d, id) => ({
  ...d,
  money: { ...d.money, subs: d.money.subs.filter((s) => s.id !== id) },
});
/** Tracks two prices at one shop separately. */
export function splitPlan(d, plan, amount) {
  const { shop, every, name } = plan,
    subs = (d.money?.subs || []).filter((s) => s.id !== plan.id);
  return {
    ...d,
    money: {
      ...d.money,
      subs: [
        ...subs,
        {
          id: plan.saved ? plan.id : "sub-" + crypto.randomUUID(),
          shop,
          name,
          amount: plan.amount,
          ...(every && { every }),
        },
        {
          id: "sub-" + crypto.randomUUID(),
          shop,
          name: name + " 2",
          amount,
          ...(every && { every }),
        },
      ],
    },
  };
}
