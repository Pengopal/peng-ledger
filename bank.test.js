import test from "node:test";
import assert from "node:assert/strict";
import {
  addManual,
  caughtUp,
  dayOf,
  decide,
  extend,
  fingerprint,
  forget,
  ingest,
  link,
  pairs,
  preview,
  reconcile,
  removeTx,
  setKnown,
  sinceMark,
  undoReconcile,
} from "./bank.js";
import { valid } from "./ledger.js";
const rates = { USD: 1, PKR: 280, SAR: 3.75 };
const DAY = 86400000,
  now = Date.now(),
  noon = (ago) => new Date(dayOf(now - ago * DAY) + "T12:00").getTime();
const account = (id = "a", cur = "PKR") => ({
  id,
  name: "Bank",
  cat: "Bank Accounts",
  cur,
  sym: "",
  log: [{ day: dayOf(now - 40 * DAY), q: 1, p: 50, cost: 0 }],
});
const ledger = (...items) => ({
  base: "PKR",
  items,
  watch: [],
  metrics: [],
  alerts: {},
  palette: {},
});
const sms = (body, at, from = "6222") => ({ from, at, body });
const paid = (n, at, from) =>
  sms(`PKR ${n} was charged at SHOP via Debit Card 1111 on 01-01`, at, from);
const got = (n, at) =>
  sms(`PKR ${n} received from JANE DOE A/C*2222 via FT`, at);
const start = (from = ["6222", "8222"]) =>
  link(ledger(account()), "a", {
    from,
    ends: [],
    amount: 1000,
    since: now - 90 * DAY,
  });
const balance = (d, id = "a") => d.items.find((i) => i.id === id).log.at(-1).p;

test("new alerts change the balance once; older ones are only saved", () => {
  let d = start();
  const list = [
    paid(100, noon(3)),
    paid(100, now + 1000),
    paid(100, now + 1000, "8222"),
    got(50, now + 2000),
  ];
  let r = ingest(d, "a", list, rates);
  assert.equal(r.added, 4);
  assert.equal(balance(r.d), 850);
  assert.equal(r.d.items[0].sms.mark, now + 2000);
  assert.equal(sinceMark(caughtUp(r.d, "a").items[0]), now + 2000 - DAY);
  // A message that Android released late, plus the overlap read again.
  const late = ingest(r.d, "a", [...list, paid(10, now + 500)], rates);
  assert.equal(late.added, 1);
  assert.equal(balance(late.d), 840);
  assert.equal(ingest(late.d, "a", list, rates).d, late.d);
  assert.ok(valid(late.d, rates));
  assert.ok(valid(ledger(account()), rates), "older backups still restore");
  assert.ok(
    !valid({ ...late.d, tx: [{ ...late.d.tx[0], amount: -1 }] }, rates),
  );
});
test("reconcile replaces daily balances from the chosen moment and can be undone", () => {
  let d = ingest(
    start(),
    "a",
    [paid(100, noon(5)), got(300, noon(3)), paid(50, noon(3) + 1000)],
    rates,
  ).d;
  const before = d,
    at = noon(10);
  const p = preview(d, "a", at, 2000, new Set());
  assert.deepEqual([p.in, p.out, p.balance], [300, 150, 2150]);
  d = reconcile(d, "a", at, 2000, new Set(), 2100);
  const log = Object.fromEntries(d.items[0].log.map((l) => [l.day, l.p]));
  assert.equal(log[dayOf(now - 40 * DAY)], 50);
  assert.equal(log[dayOf(at)], 2000);
  assert.equal(log[dayOf(noon(5))], 1900);
  assert.equal(log[dayOf(noon(3))], 2150);
  assert.equal(balance(d), 2100);
  assert.equal(d.tx.at(-1).type, "Unlisted difference");
  assert.ok(valid(d, rates));
  // Something bought after the reconcile survives the undo.
  d = undoReconcile(ingest(d, "a", [paid(25, now + 5000)], rates).d, "a");
  assert.equal(balance(d), 975);
  assert.equal(d.tx.length, before.tx.length + 1);
});
test("a left-out transaction does not count", () => {
  const d = ingest(start(), "a", [paid(100, noon(5))], rates).d;
  const off = new Set([d.tx[0].id]);
  assert.equal(balance(reconcile(d, "a", noon(10), 500, off)), 500);
});
test("a balance below zero is never stored", () => {
  const d = ingest(start(), "a", [paid(5000, now + 1000)], rates).d;
  assert.equal(balance(d), 1000);
  assert.ok(d.items[0].sms.low);
  assert.equal(balance(setKnown(d, "a", 700, now + 2000)), 700);
});
test("unclear alerts wait, and the answer is remembered for that wording", () => {
  const m = sms("PKR 70 adjusted on your account", now + 1000);
  let d = ingest(start(), "a", [m], rates).d;
  assert.equal(balance(d), 1000);
  assert.equal(d.items[0].sms.waiting[0].id, fingerprint(m));
  d = decide(d, "a", m, "out", 70, "PKR", rates, true);
  assert.equal(balance(d), 930);
  assert.equal(d.items[0].sms.waiting.length, 0);
  d = ingest(
    d,
    "a",
    [m, sms("PKR 30 adjusted on your account", now + 2000)],
    rates,
  ).d;
  assert.equal(balance(d), 900);
  assert.ok(valid(d, rates));
});
test("the same text delivered twice waits for review", () => {
  const list = [paid(100, now + 1000), paid(100, now + 30000)];
  const d = ingest(start(), "a", list, rates).d;
  assert.equal(balance(d), 900);
  assert.equal(d.items[0].sms.waiting[0].why, "Sent twice?");
  assert.equal(
    balance(decide(d, "a", list[1], "out", 100, "PKR", rates, false)),
    800,
  );
});
test("accounts sharing a chat count an alert once, by its ending", () => {
  let d = ledger(account("a"), account("b"));
  d = link(d, "a", {
    from: ["6222"],
    ends: ["1111"],
    amount: 1000,
    since: now,
  });
  d = link(d, "b", {
    from: ["6222"],
    ends: ["3333"],
    amount: 1000,
    since: now,
  });
  const list = [paid(100, now + 1000), got(10, now + 2000)];
  d = ingest(ingest(d, "a", list, rates).d, "b", list, rates).d;
  assert.deepEqual([balance(d, "a"), balance(d, "b")], [900, 1000]);
  assert.equal(d.items[1].sms.waiting.length, 1);
  d = decide(d, "b", list[1], "in", 10, "PKR", rates, false);
  d = ingest(d, "a", list, rates).d;
  assert.deepEqual([balance(d, "a"), balance(d, "b")], [900, 1010]);
  assert.equal(d.items[0].sms.waiting.length, 0);
});
test("other currencies convert, and own transfers are suggested", () => {
  let d = ledger(account("a", "SAR"), account("b", "SAR"));
  d = link(d, "a", { from: ["ONE"], ends: [], amount: 5000, since: now });
  d = link(d, "b", { from: ["TWO"], ends: [], amount: 0, since: now });
  d = ingest(
    d,
    "a",
    [
      sms(
        "Outgoing IPS local transfer\nFrom:*1111\nTo:JANE\nAmount:800.50 SAR",
        now + 1000,
        "ONE",
      ),
      sms("Online Purchase\nAmount 10 USD\nAt SHOP", now + 2000, "ONE"),
    ],
    rates,
  ).d;
  d = ingest(
    d,
    "b",
    [
      sms(
        "Incoming IPS local transfer\nTo:*3333\nAmount:800 SAR",
        now + 3000,
        "TWO",
      ),
    ],
    rates,
  ).d;
  assert.equal(balance(d, "a"), 4162);
  assert.ok(d.tx[1].est);
  assert.deepEqual(
    pairs(d).map(([o, i]) => [o.amount, i.amount]),
    [[800.5, 800]],
  );
});

test("transactions from years ago can be added without changing the balance", () => {
  const old = Array.from({ length: 5000 }, (_, i) =>
      paid(i + 1, noon(1500) + i * 7200000),
    ).filter((m) => m.at < now),
    before = ingest(start(), "a", [paid(100, now + 1000)], rates).d,
    at = noon(1501);
  const r = ingest(before, "a", old, rates),
    d = extend(r.d, "a", at);
  assert.equal(r.added, 5000);
  assert.equal(balance(d), 900);
  assert.equal(d.items[0].sms.since, at);
  assert.deepEqual(d.items[0].log, before.items[0].log);
  assert.equal(ingest(d, "a", old, rates).added, 0);
  assert.ok(valid(d, rates));
});

test("an account can start from its balance on a past date", () => {
  const start = new Date(dayOf(now - 800 * DAY) + "T00:00").getTime();
  let d = link(ledger(account()), "a", {
    from: ["6222"],
    ends: [],
    amount: 50,
    since: start,
  });
  // The first payment lands exactly at midnight and still counts.
  d = ingest(d, "a", [got(500, start), paid(200, noon(400))], rates).d;
  assert.equal(balance(d), 50);
  assert.equal(preview(d, "a", start - 1, 1000, new Set()).balance, 1300);
  d = reconcile(d, "a", start - 1, 1000, new Set());
  assert.equal(balance(d), 1300);
  assert.equal(balance(undoReconcile(d, "a")), 50);
});

test("a payment with its codes, repeats and answers counts once", () => {
  const list = [
      sms("OTP 1234 for Internal Transfer with Amount 300.00SAR", now + 1000),
      sms("Debit Transfer Internal\nAmount 300 PKR\nTo *2222", now + 2000),
    ],
    odd = [1, 2, 3].map((n) =>
      sms(`PKR ${n}0 adjusted on your account`, now + 2000 + n * 1000),
    );
  let d = ingest(start(), "a", [...list, ...odd], rates).d;
  d = ingest(d, "a", [...list, ...odd], rates).d;
  assert.equal(balance(d), 700);
  // Totals follow each answer.
  const totals = () => preview(d, "a", now, 1000, new Set());
  assert.deepEqual([totals().in, totals().out], [0, 300]);
  const once = decide(d, "a", odd[0], "in", 10, "PKR", rates, true);
  d = decide(once, "a", odd[0], "in", 10, "PKR", rates, true);
  assert.equal(d, once);
  assert.deepEqual([totals().in, totals().out, balance(d)], [10, 300, 710]);
  // A remembered answer settles similar messages already waiting.
  d = ingest(d, "a", [...list, ...odd], rates).d;
  assert.deepEqual([totals().in, balance(d)], [60, 760]);
  assert.equal(d.items[0].sms.waiting.length, 0);
  assert.equal(ingest(d, "a", [...list, ...odd], rates).d, d);
});

test("missed messages are read again once, without counting a known gap twice", () => {
  const pay = sms("Payroll deposit\nof 900 PKR\nAccount *3333", noon(20));
  let d = ingest(start(), "a", [paid(100, noon(3))], rates).d;
  // An older version passed the pay message, so the owner entered the real balance.
  d = reconcile(d, "a", noon(30), 1000, new Set(), 1800);
  assert.equal(balance(d), 1800);
  assert.equal(sinceMark(d.items[0]), d.items[0].sms.since);
  d = ingest(d, "a", [pay, paid(100, noon(3))], rates).d;
  assert.equal(balance(d), 1800);
  assert.deepEqual(d.tx.map((t) => t.type).sort(), [
    "Card purchase",
    "Deposit",
  ]);
  d = caughtUp(d, "a");
  assert.equal(sinceMark(d.items[0]), d.items[0].sms.mark - DAY);
  assert.ok(valid(d, rates));
  // Without a saved difference it adds to the balance.
  d = reconcile(start(), "a", noon(30), 1000, new Set());
  assert.equal(balance(ingest(d, "a", [pay], rates).d), 1900);
});

test("an answer for amounts without a currency uses the account's", () => {
  const moved = (n, at) => sms(`${n}.00 moved on your account`, at);
  const list = [moved("1,500", now + 1000), moved("2,500", now + 2000)];
  let d = ingest(start(), "a", list, rates).d;
  assert.equal(d.items[0].sms.waiting.length, 2);
  d = decide(d, "a", list[0], "in", 1500, "PKR", rates, true);
  d = ingest(d, "a", list, rates).d;
  assert.equal(balance(d), 5000);
  assert.ok(valid(d, rates));
});

test("a deleted alert stays deleted, even when another chat repeats it", () => {
  const id = (from, at) =>
    sms("PKR 100 was charged at SHOP. Txn ID 555123", at, from);
  const list = [id("6222", now + 1000), id("8222", now + 2000)];
  let d = ingest(start(), "a", list, rates).d;
  assert.equal(balance(d), 900);
  d = removeTx(d, "a", d.tx[0].id);
  assert.equal(balance(d), 1000);
  assert.equal(ingest(d, "a", list, rates).d, d);
  assert.ok(valid(d, rates));
});

test("the owner's transactions work without chats, and update later days only", () => {
  const cash = { at: noon(2), dir: -1, amount: 20, who: "Shop" };
  let d = addManual(ledger(account()), "a", cash);
  assert.equal(balance(d), 30);
  assert.equal(d.items[0].log[0].p, 50);
  assert.ok(valid(d, rates));
  const first = d.tx[0].id;
  d = addManual(d, "a", { ...cash, at: noon(50) });
  assert.equal(balance(d), 30, "before the first record it is only history");
  assert.equal(balance(removeTx(d, "a", first)), 50);
  // Entering a real balance wins over everything before it.
  d = setKnown(d, "a", 70, noon(1));
  assert.equal(balance(removeTx(d, "a", first)), 70);
});

test("an alert for a payment already added by hand asks before counting", () => {
  let d = addManual(start(), "a", {
    at: now + 1000,
    dir: -1,
    amount: 100,
    who: "",
  });
  assert.equal(balance(d), 900);
  const m = paid(100, now + 5000);
  d = ingest(d, "a", [m], rates).d;
  assert.equal(balance(d), 900);
  assert.equal(d.items[0].sms.waiting.length, 1);
  assert.equal(ingest(d, "a", [m], rates).d, d);
  const yes = decide(d, "a", m, "out", 100, "PKR", rates, false);
  assert.equal(balance(yes), 800);
  // Stopping SMS keeps the balance and what the owner added.
  d = forget(d, "a");
  assert.equal(d.tx.length, 1);
  assert.equal(balance(d), 900);
  d = addManual(d, "a", { at: now + 9000, dir: 1, amount: 5, who: "" });
  assert.equal(balance(d), 905);
});

test("deleting a payment before an entered balance keeps that balance", () => {
  let d = ingest(start(), "a", [paid(100, now - 1000)], rates).d;
  d = reconcile(d, "a", noon(5), 1000, new Set(), 850);
  assert.equal(balance(d), 850);
  const t = d.tx.find((t) => t.copy);
  d = removeTx(d, "a", t.id);
  assert.equal(balance(d), 850);
  assert.equal(d.tx[0].value, 150);
});
