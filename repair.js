import { copyOf, fingerprint, readAlert, dayOf } from "./bank.js";
import {
  partyOf,
  shopOf,
  entries,
  counts,
  chooseShop,
  chooseTx,
} from "./spending.js";
import { validParty } from "./sms-fields.js";

// A repair can only address a live imported payment. Never call ingest here.
export function targets(d, spent, { eid, item, from, to } = {}) {
  const unsorted = new Set(
    spent
      .filter((e) => e.kind === "spend" && !e.cat && !e.part)
      .map((e) => e.id),
  );
  return (d.tx || [])
    .filter(
      (t) =>
        t.copy &&
        !t.man &&
        !t.off &&
        !t.id.startsWith("gap-") &&
        // A cash withdrawal has no shop to find.
        (eid || t.type !== "ATM withdrawal") &&
        (!item || t.item === item) &&
        (!from || dayOf(t.at) >= from) &&
        (!to || dayOf(t.at) <= to) &&
        (eid ? t.id === eid : !validParty(partyOf(t)) || unsorted.has(t.id)),
    )
    .sort((a, b) => b.at - a.at);
}
export async function scanMessages(d, rows, read) {
  const result = new Map(),
    groups = new Map();
  for (const t of rows) {
    const x = d.items.find((i) => i.id === t.item);
    if (!x?.sms?.from.length) continue;
    const start = Math.floor(t.at / 604800000) * 604800000,
      key = t.item + "|" + start;
    if (!groups.has(key))
      groups.set(key, {
        from: x.sms.from,
        since: t.at,
        until: t.at,
        ids: new Map(),
      });
    const group = groups.get(key);
    group.since = Math.min(group.since, t.at);
    group.until = Math.max(group.until, t.at);
    group.ids.set(t.id, t);
  }
  for (const { ids, ...query } of groups.values()) {
    const { messages } = await read(query);
    for (const m of messages) {
      const id = fingerprint(m),
        t = ids.get(id);
      if (
        !t ||
        !query.from.includes(m.from) ||
        t.at !== m.at ||
        copyOf(m) !== t.copy
      )
        continue;
      result.set(id, result.has(id) ? null : m);
    }
  }
  return result;
}
export function proposal(d, t, m, codes) {
  const x = d.items.find((i) => i.id === t.item);
  if (
    !m ||
    !x?.sms?.from.includes(m.from) ||
    t.at !== m.at ||
    fingerprint(m) !== t.id ||
    copyOf(m) !== t.copy
  )
    return { reason: m === null ? "Duplicate message" : "Message unavailable" };
  const r = readAlert(d, x, m, codes);
  if (r.kind === "ignore") return { reason: "Cannot verify payment" };
  // An unsure reading is no conflict while the saved money still matches it.
  const unsure = r.kind !== "payment",
    dir = unsure ? r.likely : r.dir;
  const conflict =
    r.amount !== t.amount ||
    (r.cur ? r.cur !== t.cur : !unsure) ||
    (dir ? dir !== t.dir : !unsure) ||
    (!unsure && r.type !== t.type) ||
    (t.ref && !unsure && r.ref !== t.ref) ||
    (t.end && r.own && t.end !== r.own);
  const name = r.who,
    shop = shopOf(d, name);
  const reason = conflict
    ? "Payment details differ"
    : !name
      ? "Choose a name"
      : name === partyOf(t)
        ? "Check the category"
        : unsure ||
            validParty(partyOf(t)) ||
            t.identity ||
            t.own ||
            d.money?.shops?.[shop.key]?.kind ||
            d.money?.tx?.[t.id] ||
            d.money?.splits?.[t.id] ||
            // A bill text names its company as clearly as a card text.
            (!/^(Card purchase|Online purchase)$/.test(t.type) &&
              r.choices[0]?.label !== "Payment of")
          ? "Check this change"
          : "";
  return { name, reason, choices: r.choices, m, ready: !reason };
}
const same = (a, b) => a.from === b.from && a.shape === b.shape;
export function addRule(rules, rule) {
  return [...rules.filter((r) => !same(r, rule)), rule];
}
// Patches are built against the preview snapshot. The caller checks that it
// is still current at confirmation. No full message ever enters the ledger.
export function repair(d, patches, rates) {
  let next = d;
  const changes = new Map(patches.map((p) => [p.id, p])),
    applied = [];
  const tx = (d.tx || []).map((t) => {
    const p = changes.get(t.id);
    if (!p || !t.copy || t.man || t.off || t.id.startsWith("gap-")) return t;
    const name = p.name?.trim();
    const after =
      name && validParty(name) && name !== partyOf(t)
        ? { ...t, identity: { name, source: p.source || "manual", version: 1 } }
        : t;
    applied.push({ t, after, p });
    return after;
  });
  if (!applied.length) return null;
  next = { ...d, tx };
  const undo = [];
  for (const { t, after, p } of applied) {
    if (p.rule)
      next = { ...next, partyRules: addRule(next.partyRules || [], p.rule) };
    if (!p.category || d.money?.splits?.[t.id]?.length) continue;
    const shop = shopOf(next, partyOf(after)),
      all = p.all && shop.key;
    const group = all ? "shops" : "tx",
      key = all ? shop.key : t.id;
    const before = next.money?.[group]?.[key];
    const choice = ["family", "own", "skip"].includes(p.category)
      ? { kind: p.category, cat: undefined }
      : { kind: "spend", cat: p.category };
    next = all ? chooseShop(next, key, choice) : chooseTx(next, key, choice);
    undo.push({ group, key, before, after: next.money[group][key] });
  }
  const before = entries(d, rates),
    after = entries(next, rates);
  const summarize = (list) =>
    list.filter(counts({})).reduce((n, e) => n + e.usd, 0);
  const byId = new Map(before.map((e) => [e.id, e]));
  const affected = after.filter((e) => {
    const old = byId.get(e.id);
    byId.delete(e.id);
    return (
      !old ||
      old.kind !== e.kind ||
      old.cat !== e.cat ||
      old.for !== e.for ||
      old.shop !== e.shop
    );
  });
  const sensitive =
    byId.size > 0 ||
    affected.some(
      (e) =>
        !changes.has(e.of || e.id) ||
        e.kind !== "spend" ||
        e.refund ||
        e.refunded,
    ) ||
    before.some((e) => changes.has(e.id) && e.kind !== "spend");
  const changesById = new Map(applied.map((a) => [a.t.id, a]));
  return {
    next,
    before: summarize(before),
    after: summarize(after),
    affected: [...affected, ...byId.values()],
    sensitive,
    undo(current) {
      let restored = {
        ...current,
        tx: (current.tx || []).map((t) => {
          const a = changesById.get(t.id);
          if (!a || a.t === a.after || t.identity !== a.after.identity)
            return t;
          return { ...t, identity: a.t.identity };
        }),
      };
      for (const { group, key, before, after } of [...undo].reverse()) {
        const saved = restored.money?.[group]?.[key];
        if (!saved || saved.cat !== after.cat || saved.kind !== after.kind)
          continue;
        restored = (group === "tx" ? chooseTx : chooseShop)(restored, key, {
          cat: before?.cat,
          kind: before?.kind,
        });
      }
      if (
        next.partyRules !== d.partyRules &&
        current.partyRules === next.partyRules
      )
        restored.partyRules = d.partyRules;
      return restored;
    },
  };
}
