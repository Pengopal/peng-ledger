import test from "node:test";
import assert from "node:assert/strict";
import {
  initial,
  valid,
  within,
  position,
  value,
  forecast,
  parseQuote,
} from "./ledger.js";
import { releaseInfo } from "./release.js";
import { spanDays } from "./ledger.js";
import { between } from "./series.js";
import rates from "./rates.json" with { type: "json" };
const stock = {
  sym: "AAPL",
  cur: "USD",
  log: [
    { day: "2025-01-01", q: 2, p: 100 },
    { day: "2025-02-01", q: 3, p: 120 },
  ],
};
const feed = {
  AAPL: {
    cur: "USD",
    points: [
      { day: "2025-01-20", p: 125 },
      { day: "2025-02-10", p: 130 },
    ],
  },
};
test("dates before ownership, changes in quantity and price", () => {
  assert.equal(position(stock, "2024-12-12", feed).q, 0);
  assert.equal(position(stock, "2025-01-25", feed).p, 125);
  assert.equal(position(stock, "2025-02-05", feed).p, 120);
  assert.equal(
    value(stock, "2025-03-01", feed, { USD: 1, PKR: 280 }, "PKR"),
    109200,
  );
});
test("offline conversion across two non-USD currencies", () => {
  assert.equal(
    value(
      { ...stock, cur: "EUR" },
      "2025-02-10",
      {},
      { EUR: 0.9, PKR: 270 },
      "PKR",
    ),
    108000,
  );
});
test("valid ledger, rejects corrupt history", () => {
  const d = initial();
  assert.ok(valid(d, rates.rates));
  d.items[0].log[0].p = -1;
  assert.ok(!valid(d, rates.rates));
});
test("projection adds monthly savings", () =>
  assert.equal(forecast(100, 50, 0, 2)[2].v, 1300));
test("quote normalizes UK pennies and closing prices", () => {
  const r = parseQuote({
    chart: {
      result: [
        {
          meta: {
            currency: "GBp",
            regularMarketTime: 172800,
            regularMarketPrice: 210,
          },
          timestamp: [86400, 172800],
          indicators: { quote: [{ close: [200, 208] }] },
        },
      ],
    },
  });
  assert.equal(r.cur, "GBP");
  assert.equal(r.p, 2.1);
  assert.equal(r.points.length, 2);
});
test("release matches exact filename and requires digest and newer version", () => {
  const r = {
    tag_name: "v1.10.0",
    assets: [
      { name: "Peng-Ledger-1.10.0.apk", digest: "sha256:" + "a".repeat(64) },
    ],
  };
  assert.equal(releaseInfo(r, "1.9.0").version, "1.10.0");
  assert.equal(releaseInfo(r, "1.10.0"), null);
  assert.equal(releaseInfo(r, "2.0.0"), null);
  assert.throws(() => releaseInfo({ ...r, prerelease: true }, "1.0.0"));
  assert.throws(() => releaseInfo({ ...r, assets: [] }, "1.0.0"));
  r.assets[0].digest = "";
  assert.throws(() => releaseInfo(r, "1.0.0"));
});

import { sumioImport, mergeLedger, csvExport, csvImport } from "./imports.js";
import { filterCurrencies, currencyName } from "./currencies.js";
test("all currencies have searchable names and codes", () => {
  const codes = Object.keys(rates.rates);
  for (const c of codes) {
    assert.notEqual(currencyName(c), c);
    assert.equal(filterCurrencies(codes, c, "USD")[0], c);
    assert.ok(filterCurrencies(codes, currencyName(c), "USD").includes(c));
  }
  assert.ok(filterCurrencies(codes, "rupee", "USD").includes("PKR"));
});
const sample = () => ({
  sumio: { exportVersion: 1 },
  app: {
    currency: "EUR",
    favouriteIndicators: ["category#usstocks", "item#2"],
  },
  data: {
    categories: [{ id: "usstocks" }, { id: "creditcards" }],
    items: [
      {
        id: 1,
        description: "Example",
        impact: "positive",
        symbolId: "MSFT:XNGS",
        piecePrice: 15,
        categoryId: "usstocks",
        money: { 45: "USD" },
        quantity: 3,
        history: [
          { validFrom: "2024-04-04", quantity: 3 },
          { validFrom: "2024-02-03", quantity: 2 },
        ],
      },
      {
        id: 2,
        description: "Card, A",
        impact: "negative",
        categoryId: "creditcards",
        quantity: 5,
        money: { 5: "EUR" },
        history: [{ validFrom: "2024-02-02", quantity: 5, value: 5 }],
      },
    ],
    archivedItems: [
      {
        id: 3,
        description: "Retired",
        impact: "positive",
        categoryId: "cash",
        quantity: 0,
        money: { 0: "GBP" },
        created: "2021-04-10",
      },
    ],
  },
});
test("Sumio preserves categories, historical units, debt, favorites and archive", () => {
  const { d, warnings } = sumioImport(sample(), rates.rates);
  assert.equal(d.base, "EUR");
  assert.deepEqual(d.pinnedCats, ["US Stocks"]);
  assert.deepEqual(
    d.items[0].log.map((h) => h.q),
    [2, 3],
  );
  assert.equal(d.items[0].sym, "MSFT");
  assert.ok(d.items[1].debt && d.items[1].pin && d.items[2].archived);
  assert.ok(warnings.length);
  assert.equal(mergeLedger(d, d).items.length, 3);
  const csv = csvImport(csvExport(d.items), d.base, rates.rates).d;
  assert.equal(csv.items[1].name, "Card, A");
  assert.ok(csv.items[2].archived);
  assert.equal(csv.items[0].log[1].p, 15);
});
test("rejects malformed files and avoids guessing a foreign stock symbol", () => {
  assert.throws(() => sumioImport({}, rates.rates));
  assert.throws(() => csvImport("bad,data", "USD", rates.rates));
  const copy = sample();
  copy.data.items[0].symbolId = "ABC:ZZZZ";
  assert.equal(sumioImport(copy, rates.rates).d.items[0].sym, "");
  copy.data.items[0].money = { 45: "ZZZ" };
  assert.throws(() => sumioImport(copy, rates.rates));
});

import { readSeries, movingAverage } from "./series.js";
test("chart verifies the symbol and trading currency and skips missing bars", () => {
  const data = {
    chart: {
      result: [
        {
          meta: { currency: "GBp", symbol: "EX.L", previousClose: 200 },
          timestamp: [1, 2, 3],
          indicators: {
            quote: [
              {
                close: [195, null, 212],
                open: [188, null, 196],
                high: [212, null, 224],
                low: [182, null, 194],
                volume: [25, null, 51],
              },
            ],
          },
        },
      ],
    },
  };
  const series = readSeries(data, "EX.L", "GBP");
  assert.equal(series.previous, 2);
  assert.deepEqual(
    series.points.map((b) => b.p),
    [1.95, 2.12],
  );
  assert.equal(series.points[1].high, 2.24);
  assert.equal(series.points[1].volume, 51);
  assert.throws(() => readSeries(data, "OTHER", "GBP"));
  assert.throws(() => readSeries(data, "EX.L", "USD"));
});
test("moving averages require a full window and roll forward", () => {
  assert.deepEqual(
    movingAverage(
      [1, 2, 3, 4, 5].map((p) => ({ p })),
      3,
    ),
    [null, null, 2, 3, 4],
  );
});

test("a stalled request gives up, a finished one passes through", async () => {
  await assert.rejects(within(new Promise(() => {}), 20));
  await assert.rejects(within(Promise.reject(Error("offline")), 1000));
  assert.equal(await within(Promise.resolve(5), 1000), 5);
});

test("chart periods stay inside the records and accept chosen dates", () => {
  const starts = ["2026-01-10", "2025-06-01"],
    today = "2026-03-31";
  assert.deepEqual(spanDays(starts, 30, today), {
    from: "2026-03-01",
    to: today,
  });
  assert.equal(spanDays(starts, Infinity, today).from, "2025-06-01");
  assert.deepEqual(
    spanDays(starts, { from: "2024-01-01", to: "2025-12-31" }, today),
    { from: "2025-06-01", to: "2025-12-31" },
  );
  assert.deepEqual(
    spanDays(starts, { from: "2020-01-01", to: "2020-02-01" }, today),
    { from: "2020-02-01", to: "2020-02-01" },
  );
  assert.deepEqual(spanDays([], 90, today), { from: today, to: today });
  assert.equal(between("2026-03-30", "2026-03-31", today).interval, "5m");
  assert.equal(between("2025-03-30", "2025-03-31", today).interval, "1d");
  assert.equal(
    between("2015-01-01", "2026-01-01", today).query,
    "period1=1420070400&period2=1767312000",
  );
});
