import test from "node:test";
import assert from "node:assert/strict";
import { paymentFlow, paymentIndex } from "./payment-flow.js";
test("Spending, receipts, family payments, cash and refunds use the money direction", () => {
  assert.equal(paymentFlow({ dir: -1 }, { kind: "family" }), "out");
  assert.equal(paymentFlow({ dir: 1 }), "in");
  assert.equal(paymentFlow(undefined, { amount: 80 }), "out");
  assert.equal(paymentFlow(undefined, { amount: -80, refund: true }), "in");
});
test("Both sides of own transfers share a color and exclusions take precedence", () => {
  const t = { id: "a", dir: -1 },
    e = { t, kind: "own", into: "b" },
    index = paymentIndex([e]);
  assert.equal(paymentFlow(t, index.get("a")), "own");
  assert.equal(paymentFlow({ dir: 1 }, index.get("b")), "own");
  assert.equal(paymentFlow({ ...t, off: true }, e), "excluded");
  assert.equal(paymentFlow(t, { left: true }), "excluded");
  assert.equal(paymentFlow(t, { kind: "skip" }), "excluded");
  assert.equal(paymentIndex([{ ...e, kind: "spend" }]).has("b"), false);
});
