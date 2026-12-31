export const colors = [
  "#6356ec",
  "#15b995",
  "#ffa84e",
  "#459ef8",
  "#f27796",
  "#af77ec",
  "#56bcc6",
];
export const date = (ago = 0) => {
  const d = new Date();
  d.setDate(d.getDate() - ago);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
};
export const last = (a) => a[a.length - 1];
export const sum = (a) => a.reduce((x, y) => x + y, 0);
export function initial(demo = true) {
  const items = demo
    ? [
        ["Vanguard S&P 500", "Funds", "USD", 85, 565, "VOO", 454],
        ["Everyday savings", "Cash", "USD", 1, 24620],
        ["Apple", "Stocks", "USD", 92, 238, "AAPL", 166],
        ["Emergency fund", "Cash", "PKR", 1, 3240000],
        ["Bitcoin", "Crypto", "USD", 0.16, 93260, "BTC-USD", 68350],
        ["Car loan", "Loans", "USD", 1, 12850, "", 0, true],
        ["Visa Platinum", "Cards", "EUR", 1, 1890, "", 0, true],
      ].map(([name, cat, cur, q, p, sym = "", cost = 0, debt = false], i) => ({
        id: String(i),
        name,
        cat,
        cur,
        sym,
        debt,
        pin: i < 2,
        log: Array.from({ length: 181 }, (_, n) => {
          let k = n / 180,
            trend = debt
              ? 1.4 - 0.4 * k
              : 0.71 +
                0.29 * k +
                (0.045 * Math.sin(n / 7) +
                  0.026 * Math.sin(n / 2.7) +
                  0.018 * Math.sin(n * 2.2) +
                  0.07 * Math.sin(n / 22)) *
                  Math.sin(Math.PI * k);
          return { day: date(180 - n), q, p: +(p * trend).toFixed(3), cost };
        }),
      }))
    : [];
  return {
    demo,
    items,
    base: "USD",
    watch: demo ? ["MSFT", "NVDA", "TSLA"] : [],
    alerts: {},
    metrics: [],
    palette: {},
    auto: true,
  };
}
export function position(item, day, quotes) {
  const a = item.log.findLast((l) => l.day <= day);
  if (!a) return { q: 0, p: 0, cost: 0 };
  const price =
    item.sym &&
    quotes[item.sym]?.cur === item.cur &&
    quotes[item.sym]?.points.findLast((l) => l.day <= day && l.day >= a.day);
  return { ...a, p: price ? price.p : a.p };
}
export function value(item, day, quotes, rates, base) {
  const a = position(item, day, quotes);
  return (a.q * a.p * rates[base]) / rates[item.cur];
}
/**
 * The first and last day of a chart: a number of days back from today, or
 * chosen dates. Never earlier than the oldest record.
 */
export function spanDays(starts, range, today) {
  const oldest = starts.reduce((a, b) => (b < a ? b : a), today),
    to = range.to && range.to < today ? range.to : today,
    back = Date.parse(today) - range * 86400000,
    from =
      range.from ||
      (Number.isFinite(back)
        ? new Date(back).toISOString().slice(0, 10)
        : oldest),
    first = from > oldest ? from : oldest;
  return { from: first < to ? first : to, to };
}
export function forecast(start, monthly, annual, years) {
  let v = start;
  return Array.from({ length: years + 1 }, (_, i) => {
    if (i) for (let j = 0; j < 12; j++) v = v * (1 + annual / 1200) + monthly;
    return { day: String(new Date().getFullYear() + i), v };
  });
}
export function parseQuote(data) {
  const r = data.chart.result[0],
    m = r.meta;
  const scale = m.currency === "GBp" || m.currency === "ZAc" ? 100 : 1;
  const cur = { GBp: "GBP", ZAc: "ZAR" }[m.currency] || m.currency;
  const points = r.timestamp
    .map((t, i) => ({
      day: new Date(t * 1000).toISOString().slice(0, 10),
      p: r.indicators.quote[0].close[i] / scale,
    }))
    .filter((x) => x.p > 0);
  const p = m.regularMarketPrice / scale;
  if (!points.length || !(p > 0) || !m.regularMarketTime)
    throw Error("No price available");
  const time = m.regularMarketTime * 1000,
    day = new Date(time).toISOString().slice(0, 10);
  if (last(points).day === day) points.pop();
  const prev = last(points)?.p || p;
  points.push({ day, p });
  return {
    name: m.longName || m.shortName || m.symbol,
    sym: m.symbol,
    code: m.exchangeName,
    exchange: m.fullExchangeName || m.exchangeName,
    type: m.instrumentType,
    p,
    cur,
    time,
    points,
    change: 100 * (p / prev - 1),
  };
}
const time = (n) => Number.isFinite(n) && n >= 0;
const texts = (a) => Array.isArray(a) && a.every((v) => typeof v === "string");
const bankData = (d, rates) =>
  (d.tx === undefined ||
    (Array.isArray(d.tx) &&
      d.tx.every(
        (t) =>
          t &&
          texts([t.id, t.item, t.type, t.who, t.end, t.ref]) &&
          (t.identity === undefined ||
            (t.identity &&
              texts([t.identity.name, t.identity.source]) &&
              t.identity.version === 1 &&
              t.identity.name.length <= 100)) &&
          time(t.at) &&
          (t.dir === 1 || t.dir === -1) &&
          time(t.amount) &&
          time(t.value) &&
          Object.hasOwn(rates, t.cur),
      ))) &&
  list(
    d.partyRules,
    (r) =>
      r &&
      texts([r.from, r.shape]) &&
      r.shape.length <= 300 &&
      Number.isInteger(r.index) &&
      r.index >= 0 &&
      r.index < 301,
  ) &&
  (d.smsRules === undefined ||
    (d.smsRules &&
      Object.values(d.smsRules).every((r) => /^(in|out|ignore)$/.test(r)))) &&
  d.items.every(
    ({ sms: s }) =>
      s === undefined ||
      (s &&
        texts(s.from) &&
        texts(s.ends) &&
        texts(s.skipped) &&
        time(s.known?.at) &&
        time(s.known.amount) &&
        time(s.since) &&
        time(s.mark) &&
        Array.isArray(s.waiting) &&
        s.waiting.every(
          (w) => w && texts([w.id, w.from, w.why]) && time(w.at),
        ) &&
        (s.undo === undefined ||
          (time(s.undo?.known?.at) &&
            time(s.undo.known.amount) &&
            Array.isArray(s.undo.log) &&
            texts(s.undo.flip)))),
  );
const map = (o, ok) =>
  o === undefined ||
  (o &&
    typeof o === "object" &&
    !Array.isArray(o) &&
    Object.values(o).every(ok));
const list = (a, ok) => a === undefined || (Array.isArray(a) && a.every(ok));
const text = (v) => v === undefined || typeof v === "string";
const day = (v) => v === undefined || /^\d{4}-\d\d-\d\d$/.test(v);
const kind = (v) => v === undefined || /^(spend|own|family|skip)$/.test(v);
const part = (p) => p && text(p.cat) && text(p.note) && time(p.amount);
const line = (e) =>
  e && text(e.name) && text(e.day) && Number.isFinite(e.amount);
const total = (e) => e && Number.isFinite(e.total);
const flag = (v) => v === undefined || typeof v === "boolean";
const off = (o) => o == null || (texts(o.cats || []) && texts(o.pays || []));
const plan = (every) => Number.isInteger(every) && every > 0 && every <= 60;
const spendingData = ({ money: m, home: h }, rates) =>
  (m === undefined ||
    (m &&
      list(m.names, (v) => typeof v === "string") &&
      list(
        m.cats,
        (c) =>
          c && texts([c.id, c.name, c.icon]) && /^#[a-f0-9]{6}$/i.test(c.color),
      ) &&
      map(
        m.shops,
        (s) => s && text(s.cat) && text(s.name) && text(s.into) && kind(s.kind),
      ) &&
      map(
        m.tx,
        (t) => t && text(t.cat) && text(t.name) && kind(t.kind) && flag(t.out),
      ) &&
      map(m.splits, (a) => Array.isArray(a) && a.every(part)) &&
      list(
        m.subs,
        (s) =>
          s &&
          texts([s.id, s.shop]) &&
          text(s.name) &&
          day(s.next) &&
          (s.amount === undefined || Number.isFinite(s.amount)) &&
          (s.every === undefined || plan(s.every)),
      ) &&
      list(
        m.reports,
        (r) =>
          r &&
          texts([r.id, r.name, r.type, r.from, r.to]) &&
          day(r.from) &&
          day(r.to) &&
          time(r.made) &&
          (r.ids === null || texts(r.ids)) &&
          texts(r.accounts) &&
          off(r.off) &&
          list(r.figures?.off, total) &&
          list(r.figures?.left, line) &&
          Object.hasOwn(rates, r.base) &&
          r.figures &&
          total(r.figures) &&
          [r.figures.months, r.figures.cats, r.figures.shops].every(
            (a) => Array.isArray(a) && a.every(total),
          ) &&
          [r.figures.once, r.figures.largest].every(
            (a) => Array.isArray(a) && a.every(line),
          ) &&
          Object.values(r.figures.moved || {}).every(Number.isFinite) &&
          Number.isFinite(r.figures.ask?.total) &&
          (!r.figures.subs ||
            (Number.isFinite(r.figures.subs.month) &&
              Array.isArray(r.figures.subs.list) &&
              r.figures.subs.list.every(line))),
      ))) &&
  (h === undefined || (h && texts(h.order || []) && texts(h.hidden || [])));
/** Rejects when a request stalls, so nothing waits for it forever. */
export function within(promise, ms) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, fail) => {
      timer = setTimeout(() => fail(Error("Timed out")), ms);
    }),
  ]).finally(() => clearTimeout(timer));
}
export function valid(d, rates) {
  const symbol = (s) => typeof s === "string" && /^[A-Z0-9.^=-]{1,24}$/.test(s);
  const num = (n) => Number.isFinite(n) && n >= 0;
  return (
    d &&
    Object.hasOwn(rates, d.base) &&
    Array.isArray(d.items) &&
    Array.isArray(d.watch) &&
    d.watch.every(symbol) &&
    Array.isArray(d.metrics) &&
    d.metrics.every(
      (m) => typeof m.name === "string" && Array.isArray(m.ids),
    ) &&
    d.alerts &&
    Object.entries(d.alerts).every(([s, a]) => symbol(s) && num(a.target)) &&
    d.palette &&
    Object.values(d.palette).every((c) => /^#[a-f0-9]{6}$/i.test(c)) &&
    d.items.every(
      (x) =>
        typeof x.name === "string" &&
        typeof x.cat === "string" &&
        typeof x.id === "string" &&
        Object.hasOwn(rates, x.cur) &&
        (x.sym === "" || symbol(x.sym)) &&
        Array.isArray(x.log) &&
        x.log.length &&
        x.log.every(
          (a) =>
            /^\d{4}-\d\d-\d\d$/.test(a.day) &&
            num(a.q) &&
            num(a.cost) &&
            num(a.p),
        ),
    ) &&
    bankData(d, rates) &&
    spendingData(d, rates)
  );
}
