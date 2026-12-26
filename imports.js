import Papa from "papaparse";
import { initial, valid, last } from "./ledger.js";

const titles = [
  "Art & antiques",
  "Bank Accounts",
  "Brokerage Accounts",
  "Business Interests",
  "Cash",
  "Collectibles",
  "Cryptocurrencies",
  "Emergency Fund",
  "Global Stocks",
  "Intellectual Property",
  "Internet Domains",
  "Other Investments",
  "Other Asset",
  "Pension Fund",
  "Precious Metals",
  "Real Estate",
  "Retirement Accounts",
  "Savings",
  "Savings Accounts",
  "Securities",
  "US Stocks",
  "Vehicles",
  "Car Loans",
  "Credit Cards",
  "Consumer Debts",
  "Home Equity Loans",
  "Mortgages",
  "Other Liability",
  "Student Loans",
  "Personal Loans",
  "Taxes",
  "Business Loans",
];
const categories = new Map(
  titles.map((t) => [t.toLowerCase().replace(/[^a-z]/g, ""), t]),
);
const color = (n) =>
  Number.isInteger(n)
    ? "#" + (n & 0xffffff).toString(16).padStart(6, "0")
    : undefined;
const check = (v, msg = "This file contains invalid records.") => {
  if (!v) throw Error(msg);
};
const symbol = /^[A-Z0-9.^=-]{1,24}$/;
const number = (v) => Number.isFinite(v) && v >= 0;
function day(value) {
  const d = new Date(value);
  check(
    typeof value === "string" && Number.isFinite(+d),
    "Invalid record date.",
  );
  // Sumio stores the local start of a day in UTC.
  return value.length === 10
    ? value
    : [
        d.getFullYear(),
        String(d.getMonth() + 1).padStart(2, "0"),
        String(d.getDate()).padStart(2, "0"),
      ].join("-");
}
function finish(d, rates, warnings) {
  check(d.items.length, "There are no balances to import.");
  check(
    valid(d, rates),
    "Unsupported currency, symbol or balance. No data changed.",
  );
  check(
    new Set(d.items.map((y) => y.id)).size === d.items.length,
    "Repeated account IDs in file.",
  );
  for (const item of d.items) {
    item.log.sort((a, b) => a.day.localeCompare(b.day));
    check(
      new Set(item.log.map((l) => l.day)).size === item.log.length,
      "Multiple records for one account on the same date. Review the file first.",
    );
  }
  return { d, warnings };
}
export function sumioImport(file, rates) {
  check(
    file?.sumio?.exportVersion === 1 && Array.isArray(file.data?.items),
    "Choose a Sumio JSON export (version 1).",
  );
  const { data, app } = file,
    d = initial(false),
    warnings = [];
  d.base = app.currency;
  const favorites = new Set(app.favouriteIndicators || []);
  const names = new Map();
  d.pinnedCats = [];
  for (const c of data.categories || []) {
    const name =
      c.name || c.title || categories.get(c.id.toLowerCase()) || c.id;
    names.set(c.id, name);
    if (color(c.color)) d.palette[name] = color(c.color);
    if (favorites.has("category#" + c.id)) d.pinnedCats.push(name);
  }
  for (const i of [...data.items, ...(data.archivedItems || [])]) {
    check(
      ["positive", "negative"].includes(i.impact) &&
        i.id != null &&
        Object.keys(i.money).length === 1,
    );
    const [[raw, cur]] = Object.entries(i.money),
      amount = Math.abs(Number(raw));
    check(number(amount) && number(i.quantity));
    const cat = names.get(i.categoryId) || i.categoryId;
    const [ticker, exchange] = String(i.symbolId || "").split(":");
    const sym =
      ["XNAS", "XNGS", "XNMS", "XNCM", "XNYS", "ARCX", "XASE", "BATS"].includes(
        exchange,
      ) && cur === "USD"
        ? ticker.replaceAll(".", "-")
        : "";
    check(!sym || symbol.test(sym));
    const linked = !!ticker;
    if (linked && !sym)
      warnings.push(
        "Unrecognized exchange. This investment stays at its exported price until linked.",
      );
    const price = linked ? (i.piecePrice ?? amount / i.quantity) : 1;
    check(number(price) && (!linked || price > 0), "Missing investment price.");
    const log = (i.history || []).map((h) => {
      check(number(h.quantity));
      return {
        day: day(h.validFrom),
        q: linked ? h.quantity : 1,
        p: linked ? (h.piecePrice ?? price) : Math.abs(h.value ?? h.quantity),
        cost: 0,
        ...(linked && h.piecePrice == null ? { estimated: true } : {}),
      };
    });
    if (log.some((l) => l.estimated))
      warnings.push(
        "Historical share counts use the exported unit price where historical quotes are missing. Cost basis is unknown.",
      );
    const current = {
      q: linked ? i.quantity : 1,
      p: linked ? price : amount,
      cost: 0,
    };
    log.sort((a, b) => a.day.localeCompare(b.day));
    if (!log.length)
      log.push({ ...current, day: day(i.created || file.sumio.date) });
    else if (Math.abs(last(log).p * last(log).q - amount) > 0.01) {
      const stamp = day(file.sumio.date);
      if (stamp === last(log).day) Object.assign(last(log), current);
      else log.push({ ...current, day: stamp });
    }
    check(
      Math.abs(last(log).p * last(log).q - amount) < 0.011,
      "The exported quantity and price do not match its value.",
    );
    d.items.push({
      id: "sumio-" + i.id,
      name: i.description?.trim() || i.name || ticker || cat,
      cat,
      cur,
      sym,
      sourceSymbol: i.symbolId || "",
      exchange,
      investment: linked,
      archived: !!i.archived || !!data.archivedItems?.includes(i),
      debt: i.impact === "negative",
      color: color(i.color),
      pin: favorites.has("item#" + i.id),
      log,
    });
  }
  if (data.customIndicators?.length || app.watchlistIndicators?.length)
    warnings.push("Custom indicators and watchlists are not transferred.");
  return finish(d, rates, [...new Set(warnings)]);
}
const headers = [
  "Name",
  "Category",
  "Type",
  "Symbol",
  "Currency",
  "Date",
  "Quantity",
  "Price",
  "Unit cost",
  "ID",
  "Archived",
];
export function csvExport(items) {
  return Papa.unparse(
    [
      headers,
      ...items.flatMap((i) =>
        i.log.map((a) => [
          i.name,
          i.cat,
          i.debt ? "Debt" : "Asset",
          i.sym,
          i.cur,
          a.day,
          a.q,
          a.p,
          a.cost,
          i.id,
          !!i.archived,
        ]),
      ),
    ],
    { escapeFormulae: true },
  );
}
export function csvImport(text, base, rates) {
  const parsed = Papa.parse(text, { header: true, skipEmptyLines: "greedy" });
  check(
    !parsed.errors.length &&
      headers.slice(0, 9).every((h) => parsed.meta.fields.includes(h)),
    "Use the columns in a Peng Ledger CSV export.",
  );
  const d = initial(false),
    groups = new Map();
  d.base = base;
  for (const r of parsed.data) {
    check(
      r.Name &&
        r.Category &&
        ["Asset", "Debt"].includes(r.Type) &&
        r.Quantity.trim() &&
        r.Price.trim() &&
        /^\d{4}-\d\d-\d\d$/.test(r.Date) &&
        new Date(r.Date).toISOString().slice(0, 10) === r.Date,
    );
    const fields = [
      r.Name,
      r.Category,
      r.Type,
      r.Symbol,
      r.Currency,
      r.Archived,
    ];
    const id = r.ID || JSON.stringify(fields);
    if (!groups.has(id)) groups.set(id, { fields, log: [] });
    const g = groups.get(id);
    check(JSON.stringify(g.fields) === JSON.stringify(fields));
    g.log.push({
      day: r.Date,
      p: +r.Price,
      q: +r.Quantity,
      cost: +r["Unit cost"],
    });
  }
  for (const [
    id,
    {
      fields: [name, cat, type, sym, cur, archived],
      log,
    },
  ] of groups)
    d.items.push({
      id,
      name,
      cat,
      cur,
      debt: type === "Debt",
      sym,
      archived: archived === "true",
      investment: !!sym || log.some((a) => a.q !== 1),
      log,
    });
  return finish(d, rates, []);
}
export function mergeLedger(current, incoming) {
  const existing = new Set(current.items.map((i) => i.id));
  return {
    ...current,
    items: [
      ...current.items,
      ...incoming.items.filter((i) => !existing.has(i.id)),
    ],
    palette: { ...incoming.palette, ...current.palette },
    pinnedCats: [
      ...new Set([
        ...(current.pinnedCats || []),
        ...(incoming.pinnedCats || []),
      ]),
    ],
  };
}
