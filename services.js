import { CapacitorHttp, registerPlugin } from "@capacitor/core";
import { Filesystem, Directory, Encoding } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import { LocalNotifications } from "@capacitor/local-notifications";
import { date, parseQuote, within } from "./ledger";
import { between, readSeries, windows } from "./series.js";
export const Sms = registerPlugin("Sms");
export async function getSeries(sym, currency, period) {
  if (!/^[A-Z0-9.^=-]{1,24}$/.test(sym)) throw Error("Invalid listing");
  const { query, interval } = period.from
    ? between(period.from, period.to, date())
    : { query: "range=" + windows[period][0], interval: windows[period][1] };
  const data = await get(
    "https://query1.finance.yahoo.com/v8/finance/chart/" +
      encodeURIComponent(sym) +
      "?" +
      query +
      "&interval=" +
      interval,
  );
  return {
    ...readSeries(data, sym, currency),
    intraday: interval.endsWith("m"),
  };
}

async function get(url) {
  // The native limits don't cover a stalled name lookup or a trickling reply.
  const r = await within(
    CapacitorHttp.get({
      url,
      headers: { "User-Agent": "Mozilla/5.0" },
      responseType: "json",
      connectTimeout: 8000,
      readTimeout: 10000,
    }),
    12000,
  );
  if (r.status !== 200) throw Error();
  return r.data;
}
export async function searchListings(query) {
  const data = await get(
    "https://query1.finance.yahoo.com/v1/finance/search?q=" +
      encodeURIComponent(query) +
      "&quotesCount=30&newsCount=0&listsCount=0",
  );
  return data.quotes
    .filter(
      (x) =>
        x.isYahooFinance !== false &&
        /^[A-Z0-9.^=-]{1,24}$/.test(x.symbol) &&
        x.exchange &&
        ["EQUITY", "ETF", "MUTUALFUND", "CRYPTOCURRENCY", "FUTURE"].includes(
          x.quoteType,
        ),
    )
    .map((x) => ({
      sym: x.symbol,
      name: x.longname || x.shortname || x.symbol,
      exchange: x.exchDisp || x.exchange,
      code: x.exchange,
      type: x.quoteType,
    }));
}
export async function quote(s) {
  if (!/^[A-Z0-9.^=-]{1,24}$/.test(s))
    throw Error("Enter a ticker like AAPL or BTC-USD");
  try {
    const result = parseQuote(
      await get(
        "https://query1.finance.yahoo.com/v8/finance/chart/" +
          encodeURIComponent(s) +
          "?range=1y&interval=1d",
      ),
    );
    if (result.sym !== s) throw Error();
    return result;
  } catch {
    throw Error(
      "Price unavailable for " + s + ". Check the symbol or connection.",
    );
  }
}
export async function fx() {
  const r = await get("https://open.er-api.com/v6/latest/USD");
  if (r.rates?.USD !== 1 || !r.rates.PKR) throw Error();
  return r;
}
export async function download(path, data) {
  const file = await Filesystem.writeFile({
    directory: Directory.Cache,
    path,
    data,
    encoding: Encoding.UTF8,
  });
  await Share.share({ url: file.uri });
}
export async function permission() {
  return (await LocalNotifications.requestPermissions()).display === "granted";
}
export async function notify(body) {
  await LocalNotifications.schedule({
    notifications: [
      { id: Math.floor(Math.random() * 1e8), title: "Price alert", body },
    ],
  });
}
const enc = new TextEncoder();
const random = (n) => crypto.getRandomValues(new Uint8Array(n));
export async function derive(password, salt = Array.from(random(16))) {
  const raw = await crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  const key = await crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      iterations: 600000,
      salt: new Uint8Array(salt),
    },
    raw,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
  return { salt, key };
}
export async function seal(data, lock) {
  if (!lock) return JSON.stringify(data);
  const iv = random(12),
    bytes = new Uint8Array(
      await crypto.subtle.encrypt(
        { name: "AES-GCM", iv },
        lock.key,
        enc.encode(JSON.stringify(data)),
      ),
    );
  let str = "";
  for (let i = 0; i < bytes.length; i += 8192)
    str += String.fromCharCode(...bytes.slice(i, i + 8192));
  return JSON.stringify({
    iv: Array.from(iv),
    salt: lock.salt,
    cipher: btoa(str),
  });
}
export async function unlock(record, password) {
  const lock = await derive(password, record.salt);
  const text = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: new Uint8Array(record.iv) },
    lock.key,
    Uint8Array.from(atob(record.cipher), (c) => c.charCodeAt(0)),
  );
  return [JSON.parse(new TextDecoder().decode(text)), lock];
}
const Pdf = registerPlugin("Pdf");
export async function sharePdf(name, html) {
  const { uri } = await Pdf.make({ name, html });
  await Share.share({ title: name, url: uri });
}
