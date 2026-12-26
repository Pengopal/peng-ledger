export const windows = {
  "1D": ["1d", "5m"],
  "5D": ["5d", "15m"],
  "1M": ["1mo", "1d"],
  "3M": ["3mo", "1d"],
  "1Y": ["1y", "1d"],
  "5Y": ["5y", "1wk"],
};
export function readSeries(raw, symbol, currency) {
  const data = raw.chart.result[0],
    meta = data.meta,
    values = data.indicators.quote[0];
  const unit = { GBp: "GBP", ZAc: "ZAR" }[meta.currency] || meta.currency;
  if (meta.symbol !== symbol || unit !== currency)
    throw Error("Listing mismatch");
  const scale = unit === meta.currency ? 1 : 100;
  const points = data.timestamp
    .map((t, i) => {
      const price = (field) =>
        values[field]?.[i] > 0 ? values[field][i] / scale : null;
      return {
        time: t * 1000,
        p: price("close"),
        open: price("open"),
        high: price("high"),
        low: price("low"),
        volume: values.volume?.[i] ?? null,
      };
    })
    .filter((b) => b.p !== null);
  if (!points.length) throw Error("No prices");
  return {
    points,
    zone: meta.exchangeTimezoneName || "UTC",
    previous: (meta.previousClose || meta.chartPreviousClose) / scale,
  };
}
export function movingAverage(bars, n) {
  let sum = 0;
  return bars.map(({ p }, i) => {
    sum += p;
    if (i >= n) sum -= bars[i - n].p;
    return i + 1 < n ? null : sum / n;
  });
}
