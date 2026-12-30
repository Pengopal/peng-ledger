import test from "node:test";
import assert from "node:assert/strict";
import {
  CATEGORIES,
  categoriesOf,
  categoryOf,
  isName,
  tidy,
} from "./categories.js";
import {
  chooseShop,
  chooseTx,
  deleteCategory,
  entries,
  figures,
  forgetItem,
  monthOf,
  monthly,
  nameOf,
  needsAnswer,
  previous,
  rename,
  setSplit,
  sort,
  step,
  suggestNames,
} from "./spending.js";
import { addMonths, guess, setPlan, subscriptions } from "./subscriptions.js";
import { arrange, move } from "./home.js";
import { valid } from "./ledger.js";
import { parseSms } from "./sms.js";

// Every name, shop and amount here is invented.
const rates = { USD: 1, PKR: 280, SAR: 3.75 };
const at = (day, time = "12:00") => new Date(day + "T" + time).getTime();
let n = 0;
const tx = (day, item, amount, who = "", more = {}) => ({
  id: "t" + ++n,
  item,
  at: at(day, more.time),
  dir: amount < 0 ? -1 : 1,
  amount: Math.abs(amount),
  value: Math.abs(amount),
  cur: item === "sar" ? "SAR" : "PKR",
  type: amount < 0 ? "Card purchase" : "Transfer in",
  who,
  end: "",
  ref: "",
  ...more,
});
const chats = (from) => ({
  from,
  ends: [],
  known: { at: at("2026-01-01"), amount: 0 },
  since: 0,
  mark: 0,
  waiting: [],
  skipped: [],
});
const account = (id, cur, cat, log, sms) => ({
  id,
  name: id,
  cur,
  cat,
  sym: "",
  log: log.map(([day, p]) => ({ day, q: 1, p, cost: 0 })),
  ...(sms && { sms }),
});
const ledger = (list, cash = [["2026-01-01", 1000]], more = {}) => ({
  base: "PKR",
  watch: [],
  alerts: {},
  metrics: [],
  palette: {},
  items: [
    account("pkr", "PKR", "Bank Accounts", [["2026-01-01", 0]], chats(["A"])),
    account("sar", "SAR", "Bank Accounts", [["2026-01-01", 0]], chats(["B"])),
    account("cash", "PKR", "Cash", cash),
  ],
  tx: list,
  ...more,
});
const out = { type: "Transfer out" };
const march = monthOf("2026-03-10");
const report = (d, view = march) =>
  figures(
    d,
    entries(d, rates),
    { ids: null, ...view },
    "2026-06-15",
    rates.PKR,
  );
const cats = (d, view) =>
  Object.fromEntries(report(d, view).cats.map((c) => [c.id, c.total]));

test("versions of one shop count together", () => {
  const key = tidy("EXAMPLE STORE Lahore PAK").key;
  for (const who of [
    "Example Store",
    "EXAMPLE STORE Lahor Lahore PAK",
    "EXAMPLE STORE 03001234567 PK",
    "EXAMPLE STORE Meezan Bank Limited",
    "Merchant EXAMPLE STORE",
  ])
    assert.equal(tidy(who).key, key, who);
  assert.equal(tidy("EXAMPLE STORE Lahore PAK").name, "Example Store");
  assert.equal(tidy("IMTIAZ STORES Karachi PAK").cat, "groceries");
  assert.deepEqual(
    [tidy("03/11/26 13:40").key, tidy("03/11/26 13:40").name],
    ["", "Unknown shop"],
  );
  assert.equal(tidy("JOHN DOE Jazz Cash Bank Ltd").wallet, "JazzCash");
  assert.equal(tidy("MULTAN").name, "Multan");
  assert.ok(isName("JOHN D.", "John Doe") && isName("J DOE", "John Doe"));
  assert.ok(!isName("JOHN SMITH", "John Doe") && !isName("J D", "John Doe"));
});

test("only real spending is counted", () => {
  const d = ledger(
    [
      tx("2026-03-02", "pkr", -500, "EXAMPLE MART Lahore PAK"),
      tx("2026-03-03", "pkr", -200, "JOHN DOE NayaPay", out),
      tx("2026-03-04", "pkr", -9000, "JOHN DOE Meezan Bank", out),
      tx("2026-03-05", "pkr", -7000, "JANE DOE", out),
      tx("2026-03-06", "pkr", -40, "", { off: true }),
      tx("2026-03-07", "pkr", -60, "", { id: "gap-1" }),
      tx("2026-03-08", "pkr", -300, "SOMEONE NEW", out),
    ],
    undefined,
    {
      money: { names: ["John Doe"], shops: { "jane doe": { kind: "family" } } },
    },
  );
  const f = report(d);
  assert.equal(f.total, 1000);
  assert.deepEqual(cats(d), { groceries: 500, "": 300, bills: 200 });
  assert.equal(f.moved.own, 9000);
  assert.equal(f.moved.family, 7000);
  assert.deepEqual(f.ask, { n: 1, total: 300 });
  // One account only.
  assert.equal(report(d, { ...march, ids: ["sar"] }).total, 0);
});

test("own transfers are matched across currencies", () => {
  const list = [
    // 1,000 SAR is about 74,667 PKR.
    tx("2026-03-02", "sar", -1005, "JOHN D.", out),
    tx("2026-03-02", "pkr", 74000, "", { time: "15:00" }),
    tx("2026-03-09", "sar", -1005, "JOHN D.", out),
    tx("2026-03-10", "pkr", 74100),
    // A stranger, with a similar amount arriving from someone else.
    tx("2026-03-20", "sar", -500, "SAM SMITH", out),
    tx("2026-03-20", "pkr", 37000, "SARA KHAN"),
  ];
  const d = ledger(list);
  assert.equal(suggestNames(d, rates), "John D");
  const named = { ...d, money: { names: ["John Doe"] } },
    by = Object.fromEntries(entries(named, rates).map((e) => [e.id, e.kind]));
  assert.deepEqual(
    [by[list[0].id], by[list[2].id], by[list[4].id]],
    ["own", "own", "spend"],
  );
  // The owner's "not my own" answer wins.
  const said = {
    ...named,
    tx: list.map((t) => (t === list[0] ? { ...t, own: false } : t)),
  };
  assert.equal(
    entries(said, rates).find((e) => e.id === list[0].id).kind,
    "spend",
  );
});

test("cash counts when it is spent, once", () => {
  const atm = { type: "ATM withdrawal" };
  const cash = [
    ["2026-03-01", 1000],
    ["2026-03-05", 700],
    ["2026-03-10", 5500],
    ["2026-03-12", 9000],
  ];
  const d = ledger(
    [
      tx("2026-02-10", "pkr", -400, "", atm),
      tx("2026-03-10", "pkr", -5000, "", atm),
      tx("2026-03-20", "pkr", -2000, "", atm),
    ],
    cash,
  );
  const f = report(d);
  // 300, then 700 + 5,000 − 5,500. The rise on 12 March is not spending.
  assert.equal(f.total, 500);
  assert.equal(f.moved.cash, 7000);
  assert.equal(f.moved.pending, 2000);
  // Before the cash account existed, the withdrawal itself counts.
  assert.equal(report(d, monthOf("2026-02-01")).total, 400);

  const id = "cash:cash|2026-03-05",
    split = setSplit(d, id, [
      { cat: "eating", amount: 100, note: "Lunch" },
      { cat: "skip", amount: 50, note: "" },
    ]);
  assert.deepEqual(cats(split), { cash: 350, eating: 100 });
  // The balance was corrected later, so the split no longer fits.
  split.items[2].log[1].p = 950;
  const over = entries(split, rates).find((e) => e.id === id);
  assert.ok(over.over && over.amount === 50 && needsAnswer(over));

  // A withdrawal is not lost when a cash payment was added by hand after it.
  const book = ledger(
    [
      tx("2026-03-10", "pkr", -5000, "", atm),
      tx("2026-03-11", "cash", -200, "Lunch", { type: "Money out" }),
    ],
    [
      ["2026-03-01", 1000],
      ["2026-03-11", 800],
      ["2026-03-15", 5000],
    ],
  );
  book.items[2].sms = {
    ...chats([]),
    known: { at: at("2026-03-15"), amount: 5000 },
  };
  // 200 by hand, and 800 + 5,000 − 5,000.
  assert.equal(report(book).total, 1000);
});

test("a drop in a hand-updated bank account waits for an answer", () => {
  const d = ledger([]);
  d.items.push(
    account("old", "PKR", "Bank Accounts", [
      ["2026-03-01", 900],
      ["2026-03-20", 400],
    ]),
  );
  const f = report(d),
    [e] = entries(d, rates);
  assert.deepEqual([f.total, f.ask.total], [0, 500]);
  assert.equal(report(sort(d, e, { cat: "home" })).total, 500);
  assert.equal(report(sort(d, e, { kind: "own" })).ask.n, 0);
});

test("refunds follow the payment they give back", () => {
  const pay = tx("2026-03-02", "pkr", -800, "AN UNKNOWN PLACE");
  let d = ledger([
    pay,
    tx("2026-03-04", "pkr", 800, "", { type: "Refund" }),
    tx("2026-03-05", "pkr", -100, "AN UNKNOWN PLACE"),
  ]);
  d = chooseTx(d, pay.id, { cat: "travel" });
  assert.deepEqual(cats(d), { "": 100, travel: 0 });
});

test("the owner's choice wins, one payment before the whole shop", () => {
  const a = tx("2026-03-02", "pkr", -100, "EXAMPLE MART"),
    b = tx("2026-03-03", "pkr", -200, "EXAMPLE MART Lahore PAK");
  let d = ledger([a, b]);
  const e = (id) => entries(d, rates).find((v) => v.id === id);
  d = sort(d, e(a.id), { cat: "gifts" });
  d = sort(d, e(b.id), { cat: "home" }, true);
  assert.deepEqual(cats(d), { home: 200, gifts: 100 });
  d = sort(d, e(a.id), { cat: "home" }, true);
  assert.deepEqual(cats(d), { home: 300 });
  // One-time costs stay out unless asked for.
  d = chooseTx(d, b.id, { once: true, name: "New shelf" });
  assert.equal(report(d).total, 100);
  assert.equal(report(d).once[0].name, "New shelf");
  assert.equal(report(d, { ...march, once: true }).total, 300);
  assert.deepEqual(forgetItem(d, "pkr").money.tx, {});
  // Two shops become one, and keep the second one's category.
  d = chooseShop(d, "other shop", { into: "example mart" });
  d.tx.push(tx("2026-03-06", "pkr", -5, "OTHER SHOP"));
  assert.equal(cats(d).home, 105);
});

test("periods", () => {
  assert.equal(addMonths("2026-01-31", 1), "2026-02-28");
  assert.equal(addMonths("2028-02-29", 12), "2029-02-28");
  assert.equal(step(march, -1).to, "2026-02-28");
  // A month still running is compared up to the same day.
  assert.equal(previous(march, "2026-03-10").to, "2026-02-10");
  assert.equal(previous(march, "2026-03-31").to, "2026-02-28");
  const dates = { type: "dates", from: "2026-03-10", to: "2026-03-19" };
  assert.deepEqual(
    [previous(dates, "2026-06-01").from, previous(dates, "2026-06-01").to],
    ["2026-02-28", "2026-03-09"],
  );
});

test("subscriptions", () => {
  assert.equal(guess(["2026-01-31", "2026-02-28", "2026-03-31"]), 1);
  assert.equal(guess(["2026-01-05", "2026-04-05"]), 3);
  assert.equal(guess(["2025-01-05", "2026-01-06"]), 12);
  assert.equal(guess(["2026-01-05", "2026-01-15"]), null);
  assert.equal(guess(["2026-01-05"]), null);
  const list = [
    tx("2026-01-31", "pkr", -1200, "NETFLIX.COM"),
    tx("2026-02-28", "pkr", -1500, "NETFLIX.COM"),
  ];
  let d = ledger(list);
  const read = (today) => subscriptions(d, entries(d, rates), today);
  assert.equal(read("2026-03-01")[0].hint, 1);
  d = setPlan(d, read("2026-03-01")[0], { every: 12 });
  const [s] = read("2026-03-01");
  assert.deepEqual([s.next, s.was, s.late], ["2027-02-28", 1200, false]);
  assert.equal(read("2027-04-01")[0].late, true);
  assert.equal(report(d).subs.month, 125);
  // Two plans at one shop take the payments nearest their price.
  d = {
    ...d,
    money: {
      subs: [
        { id: "a", shop: "netflix", amount: 1200, every: 1 },
        { id: "b", shop: "netflix", amount: 1500, every: 1 },
      ],
    },
  };
  assert.deepEqual(
    read("2026-03-01")
      .map((s) => [s.id, s.list.length, s.next])
      .sort(),
    [
      ["a", 1, "2026-02-28"],
      ["b", 1, "2026-03-28"],
    ],
  );
});

test("home order keeps new items last", () => {
  assert.deepEqual(arrange(["a", "b", "c"], ["c", "a"]), ["c", "a", "b"]);
  assert.deepEqual(move(["a", "b", "c"], 0, 2), ["b", "c", "a"]);
});

test("old backups open and broken ones do not", () => {
  const d = ledger([]);
  assert.ok(valid(d, rates));
  const report = {
    id: "r",
    name: "March",
    type: "month",
    made: 1,
    from: march.from,
    to: march.to,
    ids: null,
    accounts: [],
    base: "PKR",
    once: false,
    figures: figures(d, [], { ...march, ids: null }, "2026-06-15", 280),
  };
  const saved = JSON.parse(
    JSON.stringify({ ...d, money: { reports: [report] }, home: { order: [] } }),
  );
  assert.ok(valid(saved, rates));
  for (const money of [
    { tx: { a: { kind: "x" } } },
    { subs: [{ id: "a", shop: "b", every: 0 }] },
    { splits: { a: [{ cat: "x", amount: "1" }] } },
    { reports: [{ ...report, figures: {} }] },
  ])
    assert.ok(!valid({ ...d, money }, rates), JSON.stringify(money));
});

test("a transfer that mentions its fee is a transfer", () => {
  const type = (s) => parseSms(s, new Set(["SAR"])).type;
  assert.equal(
    type(
      "Outgoing transfer\nAmount: 700 SAR\nTo: JANE DOE\nIncludes fee\nFrom: *1111",
    ),
    "Transfer out",
  );
  assert.equal(type("Card fee charged\nAmount: 20 SAR"), "Fee");
});

test("bars for chosen dates add up to the total", () => {
  const d = ledger([
    tx("2026-03-02", "pkr", -100, "EXAMPLE MART"),
    tx("2026-03-20", "pkr", -200, "EXAMPLE MART"),
    tx("2026-04-05", "pkr", -300, "EXAMPLE MART"),
    tx("2026-04-25", "pkr", -400, "EXAMPLE MART"),
  ]);
  const f = report(d, { type: "dates", from: "2026-03-10", to: "2026-04-10" });
  assert.equal(f.total, 500);
  assert.deepEqual(
    f.months.map((m) => m.total),
    [200, 300],
  );
});

test("categories and payments can be left out and put back", () => {
  const a = tx("2026-03-02", "pkr", -100, "EXAMPLE MART"),
    b = tx("2026-03-03", "pkr", -200, "EXAMPLE CAFE"),
    c = tx("2026-03-04", "pkr", -300, "EXAMPLE CAFE"),
    back = tx("2026-03-05", "pkr", 300, "EXAMPLE CAFE", { type: "Refund" });
  let d = ledger([a, b, c]);
  const off = (off) => report(d, { ...march, off });
  assert.equal(off(null).total, 600);
  const f = off({ cats: ["eating"] });
  assert.deepEqual(
    [f.total, f.off[0].id, f.off[0].total],
    [100, "eating", 500],
  );
  assert.equal(off({ cats: [], pays: [b.id] }).total, 400);
  assert.equal(off({ cats: [], pays: [b.id] }).left[0].amount, 200);
  // Left out everywhere, with the refund of the same payment.
  d = chooseTx({ ...d, tx: [...d.tx, back] }, c.id, { out: true });
  assert.equal(report(d).total, 300);
  assert.equal(report(d).left.length, 2);
  assert.equal(report(chooseTx(d, c.id, { out: false })).total, 300);
});

test("one bank payment can be split over categories", () => {
  const a = tx("2026-03-02", "pkr", -1000, "EXAMPLE MART"),
    b = tx("2026-03-09", "pkr", -500, "EXAMPLE MART");
  let d = setSplit(ledger([a, b]), a.id, [
    { cat: "electronics", amount: 600, note: "Kettle" },
    { cat: "skip", amount: 100, note: "" },
  ]);
  assert.deepEqual(cats(d), { groceries: 800, electronics: 600 });
  assert.equal(report(d).n, 2);
  // The rest still follows the shop.
  const one = (id) => entries(d, rates).find((e) => e.id === id);
  d = sort(d, one(b.id), { cat: "home" }, true);
  assert.deepEqual(cats(d), { home: 800, electronics: 600 });
  // A refund takes back every part.
  const back = tx("2026-03-10", "pkr", 1000, "EXAMPLE MART", {
    type: "Refund",
  });
  assert.equal(report({ ...d, tx: [...d.tx, back] }).cats[0].total, 500);
  assert.equal(report({ ...d, tx: [...d.tx, back] }).total, 500);
  // Parts repeat as one payment.
  assert.equal(
    subscriptions(d, entries(d, rates), "2026-03-20", "example mart")[0].list
      .length,
    2,
  );
});

test("payments can be renamed again and again", () => {
  const a = tx("2026-03-02", "pkr", -100, "EXAMPLE MART"),
    b = tx("2026-03-03", "pkr", -200, "EXAMPLE MART");
  let d = ledger([a, b]);
  const e = (id) => entries(d, rates).find((v) => v.id === id),
    names = () => [e(a.id).name, e(b.id).name];
  d = rename(d, e(a.id), "One");
  d = rename(d, e(a.id), "Two");
  assert.deepEqual(names(), ["Two", "Example Mart"]);
  // The shop can still be renamed after one of its payments was.
  d = rename(d, e(b.id), "Corner shop", true);
  assert.deepEqual(names(), ["Two", "Corner shop"]);
  assert.equal(report(d).shops[0].name, "Corner shop");
  assert.equal(nameOf(d, a), "Two");
  d = rename(d, e(a.id), "");
  assert.deepEqual(names(), ["Corner shop", "Corner shop"]);
  // Parts of a split are named by their notes.
  d = setSplit(d, a.id, [{ cat: "home", amount: 40, note: "Lamp" }]);
  d = rename(d, e(a.id + "#0"), "Desk lamp");
  assert.equal(e(a.id + "#0").name, "Desk lamp");
});

test("months to scroll, and built-in categories to edit", () => {
  const d = ledger([
    tx("2026-01-02", "pkr", -100, "EXAMPLE MART"),
    tx("2026-03-02", "pkr", -300, "EXAMPLE MART"),
  ]);
  const months = (since) =>
    monthly(entries(d, rates), march, "2026-06-15", 280, since);
  assert.equal(months("2026-06-01").length, 6);
  assert.deepEqual(
    months("2025-11-20").map((m) => m.total),
    [0, 0, 100, 0, 300, 0, 0, 0],
  );
  const edited = {
    ...d,
    money: { cats: [{ ...CATEGORIES[0], name: "Food" }] },
  };
  assert.equal(categoryOf(edited, "groceries").name, "Food");
  assert.equal(categoriesOf(edited).length, CATEGORIES.length);
  assert.deepEqual(cats(deleteCategory(edited, "groceries")), {
    groceries: 300,
  });
  assert.equal(new Set(CATEGORIES.map((c) => c.id)).size, CATEGORIES.length);
});
