import test from "node:test";
import assert from "node:assert/strict";
import {
  initial,
  valid,
  position,
  value,
  forecast,
  parseQuote,
} from "./ledger.js";
import { releaseInfo } from "./release.js";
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
