// Include the receiving side of matched transfers, which has no expense entry.
export function paymentIndex(spent) {
  const index = new Map();
  for (const e of spent) {
    if (e.t && !index.has(e.t.id)) index.set(e.t.id, e);
    if (e.into && e.kind === "own") index.set(e.into, { kind: "own" });
  }
  return index;
}
export function paymentFlow(t, e) {
  if (t?.off || e?.left || e?.kind === "skip") return "excluded";
  if (e?.kind === "own" || (!e && t?.own)) return "own";
  return (t ? t.dir > 0 : e?.refund || e?.amount < 0) ? "in" : "out";
}
