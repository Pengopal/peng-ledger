import test from "node:test";
import assert from "node:assert/strict";
import { parseSms } from "./sms.js";
import { learnField } from "./sms-fields.js";
import { repair, proposal, targets, scanMessages } from "./repair.js";
import { entries, chooseTx, nameOf } from "./spending.js";
import {
  link,
  ingest,
  removeTx,
  dayOf,
  decide,
  fingerprint,
  copyOf,
} from "./bank.js";
import { initial, valid } from "./ledger.js";
const rates = {
  USD: 1,
  EUR: 0.95,
  PKR: 280,
  SAR: 3.75,
  INR: 85,
  KWD: 0.3,
  JPY: 150,
  GBP: 0.8,
  AED: 3.67,
};
const codes = new Set(Object.keys(rates)),
  read = (s, context) => parseSms(s, codes, context);
test("international alerts keep complete amounts and reject dates as names", () => {
  for (const [body, amount, cur, who] of [
    [
      "Purchase\nAmount: 20 EUR\nAt: 31/12/26 11:00\nMerchant: Example Books",
      20,
      "EUR",
      "Example Books",
    ],
    ["Paid EUR 1.234,56 to Example Books", 1234.56, "EUR", "Example Books"],
    ["Paid USD 25 to Example Books on 12/30/26", 25, "USD", "Example Books"],
    ["Spent €1\u202f234,50 at Shop 24", 1234.5, "EUR", "Shop 24"],
    ["Paid ₹1,23,456.78 to Corner Cafe", 123456.78, "INR", "Corner Cafe"],
    ["Purchase JPY 1,200\nStore: Station 7", 1200, "JPY", "Station 7"],
    ["Purchase KWD 0.875\nMerchant: Coffee", 0.875, "KWD", "Coffee"],
    [
      "شراء\nالمبلغ: ١٬٢٥٠٫٥٠ SAR\nلدى: سوق المدينة\nالرصيد: ٤٠٠ SAR",
      1250.5,
      "SAR",
      "سوق المدينة",
    ],
    ["خریداری\nروپے ۵۰۰\nدکاندار: کتاب گھر", 500, "PKR", "کتاب گھر"],
    ["Received £90 from Alex R. on 10/12/2026", 90, "GBP", "Alex R."],
    ["Purchase USD 40\nAt: 12:30 PM", 40, "USD", ""],
    [
      "Debit Transfer\nAmount: 200 AED\nTo: Robin Lee\nFrom: *1234",
      200,
      "AED",
      "Robin Lee",
    ],
  ]) {
    const r = read(body);
    assert.deepEqual(
      [r.kind, r.amount, r.cur, r.who],
      ["payment", amount, cur, who],
      body,
    );
  }
});
test("unclear amounts and promotional alerts cannot post automatically", () => {
  for (const body of [
    "Paid $75 to Jane",
    "Paid Rs.500 to Sam",
    "Paid EUR 1,200,3",
    "Spent USD 1.23.45",
    "Paid EUR 2,50,0.22",
    "Spent ¥800",
    "Paid USD 12 and EUR 15",
    "Purchase USD 10 pending",
    "Purchase USD 10 declined",
    "Scheduled payment USD 30",
    "OTP 123456 for purchase USD 150",
    "رمز التحقق 1234 شراء 500 SAR",
    "خریداری ناکام PKR 200",
    "Save on your purchase USD 20",
    "Your balance is 100 USD",
    "Purchase USD 70 was not completed",
  ])
    assert.notEqual(read(body).kind, "payment", body);
  assert.equal(read("Paid Rs.500 to Sam", { account: "INR" }).cur, "INR");
  assert.equal(read("Paid USD 50 to Jane. Fee USD 2").kind, "review");
});
test("a learned field is scoped to sender and layout, and never stores the example name", () => {
  const m = {
    from: "BANK",
    body: "Purchase\nAmount: USD 50\nOutlet: Green Cafe",
  };
  const rule = learnField(m, 2),
    context = { from: m.from, rules: [rule] };
  assert.ok(rule && !JSON.stringify(rule).includes("Green Cafe"));
  const next = m.body.replace("Green Cafe", "New Cafe");
  assert.equal(read(next, context).who, "New Cafe");
  assert.equal(read(next, { ...context, from: "OTHER" }).who, "");
  assert.equal(read(next.replace("Outlet", "Location"), context).who, "");
  assert.equal(
    read(next.replace("Purchase", "OTP 1234 for purchase"), context).kind,
    "ignore",
  );
});
const at = Date.now() - 60000,
  m = {
    body: "Purchase USD 25\nAt: 30/12/26\nMerchant: Carrefour",
    from: "BANK",
    at,
  };
function sample() {
  const x = {
    id: "a",
    sym: "",
    name: "Everyday",
    cat: "Bank Accounts",
    cur: "USD",
    log: [{ day: dayOf(at - 86400000), p: 500, q: 1, cost: 0 }],
  };
  const d = link({ ...initial(false), items: [x] }, "a", {
    from: ["BANK"],
    amount: 500,
    ends: [],
    since: at - 86400000,
  });
  const next = ingest(d, "a", [m], rates).d;
  next.tx[0].who = "30/12/26";
  return next;
}
test("repair only matches a unique original on the linked account", async () => {
  const d = sample(),
    [t] = targets(d, entries(d, rates));
  const scan = (messages) =>
    scanMessages(d, [t], async (q) => {
      assert.ok(q.since <= at && q.until >= at);
      return { messages };
    });
  const found = await scan([m, { ...m, from: "OTHER" }]);
  assert.equal(proposal(d, t, found.get(t.id), codes).ready, true);
  assert.equal(
    proposal(d, t, (await scan([m, m])).get(t.id), codes).ready,
    undefined,
  );
  assert.equal((await scan([{ ...m, at: at + 1 }])).size, 0);
  assert.equal(proposal(d, { ...t, amount: 90 }, m, codes).ready, false);
  assert.equal(targets(removeTx(d, "a", t.id), []).length, 0);
  assert.equal(
    targets(
      {
        ...d,
        tx: [
          { ...t, man: true },
          { ...t, off: true },
        ],
      },
      [],
    ).length,
    0,
  );
});
test("repair updates live categories without rebuilding accounts or losing edits", () => {
  let d = sample();
  const [t] = d.tx;
  d = chooseTx(d, t.id, { name: "My receipt", once: true, out: true });
  const before = JSON.stringify(d),
    patch = [{ id: t.id, name: "Carrefour", source: "sms" }],
    r = repair(d, patch, rates);
  assert.equal(JSON.stringify(d), before);
  assert.equal(r.next.items, d.items);
  assert.equal(r.next.tx[0].who, t.who);
  assert.equal(entries(r.next, rates)[0].cat, "groceries");
  assert.equal(entries(r.next, rates)[0].left, true);
  assert.equal(nameOf(r.next, r.next.tx[0]), "My receipt");
  assert.ok(valid(JSON.parse(JSON.stringify(r.next)), rates));
  assert.deepEqual(repair(r.next, patch, rates).next, r.next);
  const later = chooseTx(r.next, t.id, { name: "Another name" });
  const undone = r.undo(later);
  assert.equal(undone.tx[0].identity, undefined);
  assert.equal(nameOf(undone, t), "Another name");
  assert.equal(ingest(r.next, "a", [m], rates).added, 0);
});
test("manual review retains the payee, unknown currency does not become a remembered debit", () => {
  const d = sample(),
    a = { ...m, body: "Paid $30 to Alex R." },
    b = { ...a, body: "Paid $35 to Alex R.", at: at + 10 };
  const first = ingest(d, "a", [a], rates).d;
  const reviewed = decide(first, "a", a, "out", 30, "USD", rates, true);
  assert.equal(reviewed.tx.at(-1).who, "Alex R.");
  assert.equal(ingest(reviewed, "a", [b], rates).added, 0);
});

test("three-decimal accounts keep fils when rebuilding and converting", () => {
  const d = sample();
  d.items[0].cur = "KWD";
  const out = ingest(
    d,
    "a",
    [{ ...m, at: Date.now() + 1000, body: "Purchase KWD 0.875 at Example" }],
    rates,
  );
  assert.equal(out.added, 1);
  assert.equal(out.d.items[0].log.at(-1).p, 499.125);
});
test("split and category overrides survive a shop correction and undo", () => {
  const d = sample(),
    t = d.tx[0];
  d.money = {
    splits: {
      [t.id]: [
        { amount: 10, cat: "food" },
        { amount: 15, cat: "groceries" },
      ],
    },
    tx: { [t.id]: { cat: "food", once: true } },
  };
  const r = repair(
    d,
    [{ id: t.id, name: "Example", category: "banking", all: true }],
    rates,
  );
  assert.deepEqual(r.next.money, d.money);
  const next = chooseTx(r.next, t.id, { name: "My label" });
  assert.equal(r.undo(next).money.tx[t.id].name, "My label");
});
test("uncertain sender fields do not override a merchant and a learned layout can be forgotten", () => {
  const body =
    "Purchase USD 5; At: 13:40; Outlet: Corner Cafe; Merchant: Shop 24";
  const context = {
    from: "Bank",
    rules: [learnField({ body, from: "Bank" }, 2)],
  };
  assert.equal(read(body, context).who, "Corner Cafe");
  assert.equal(read(body, { ...context, rules: [] }).who, "Shop 24");
  assert.equal(read("Received USD 20 from Sam to A/C *1122").who, "Sam");
  assert.equal(read("Paid EUR 10 to Alex on 2026-10-11").who, "Alex");
  assert.equal(
    read("Purchase USD 40; Merchant: Spot; Merchant: Another").who,
    "",
  );
});
test("a repair cannot overwrite later choices on undo or change a posted amount", () => {
  const d = sample(),
    t = d.tx[0];
  const r = repair(
    d,
    [{ id: t.id, name: "Books", amount: 300, category: "groceries" }],
    rates,
  );
  const later = chooseTx(r.next, t.id, { cat: "banking" });
  assert.equal(r.undo(later).money.tx[t.id].cat, "banking");
  assert.equal(r.next.tx[0].amount, t.amount);
  assert.equal(
    valid({ ...d, partyRules: [{ shape: [], index: 2, from: "Bank" }] }, rates),
    false,
  );
});

test("a recognizable fee cannot replace a missing or unsupported principal", () => {
  for (const body of [
    "Transfer ZZZ 250.00. Fee USD 1",
    "Purchase 880.00. Fee EUR 2",
    "Sent 2000 XYZ. Fee USD 20",
  ]) {
    assert.equal(read(body).kind, "review", body);
  }
});
test("repairs skip cash withdrawals and only report amounts that really differ", () => {
  const d = sample(),
    [t] = d.tx,
    named = { ...t, who: "Daraz 021000000000 PAK" };
  assert.equal(
    targets({ ...d, tx: [{ ...t, who: "", type: "ATM withdrawal" }] }, [])
      .length,
    0,
  );
  assert.equal(targets({ ...d, tx: [named] }, []).length, 0);
  assert.equal(nameOf(d, named), "Daraz PAK");
  // The reader is unsure about this wording, but the money is the same.
  const unsure = {
    ...m,
    body: "Purchase USD 25\nMerchant: Carrefour\nOffer ends soon",
  };
  const saved = {
    ...t,
    who: "",
    id: fingerprint(unsure),
    copy: copyOf(unsure),
  };
  assert.equal(read(unsure.body).kind, "review");
  assert.equal(proposal(d, saved, unsure, codes).reason, "Check this change");
  assert.equal(
    proposal(d, { ...saved, amount: 26 }, unsure, codes).reason,
    "Payment details differ",
  );
  const bill = {
      ...m,
      body: "USD 25 paid from A/C *1111 for payment of City Power Company *8100",
    },
    paid = { ...saved, type: "Transfer out" };
  assert.equal(
    proposal(
      d,
      { ...paid, id: fingerprint(bill), copy: copyOf(bill) },
      bill,
      codes,
    ).ready,
    true,
  );
});
