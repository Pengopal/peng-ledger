// Normalize a working copy only. The original text is part of the transaction ID.
export const normalized = (body) =>
  body
    .normalize("NFKC")
    .replace(/[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069\r]/g, "")
    .replace(/[٠-٩۰-۹]/g, (c) => String(c.charCodeAt(0) & 15))
    .replace(/٫/g, ".")
    .replace(/٬/g, ",")
    .replace(/[^\S\n]+/g, " ")
    .trim();

const aliases = {
  "€": "EUR",
  "£": "GBP",
  "₹": "INR",
  "₩": "KRW",
  "₺": "TRY",
  "₱": "PHP",
  "₦": "NGN",
  "฿": "THB",
  "₽": "RUB",
  US$: "USD",
  CA$: "CAD",
  C$: "CAD",
  A$: "AUD",
  AU$: "AUD",
  NZ$: "NZD",
  HK$: "HKD",
  S$: "SGD",
  R$: "BRL",
  SR: "SAR",
  "ر.س": "SAR",
  "ريال سعودي": "SAR",
  "د.إ": "AED",
  روپے: "PKR",
};
const ambiguous = {
  $: ["USD", "CAD", "AUD", "NZD", "SGD", "HKD", "MXN"],
  "¥": ["JPY", "CNY"],
  RS: ["PKR", "INR", "LKR", "NPR", "MUR"],
  ريال: ["SAR", "QAR", "OMR"],
};
const token =
  /(?:[a-z]{1,2}\$|[a-z]{2,3}|ر\.س|ريال سعودي|ريال|د\.إ|روپے|[\p{Sc}])/iu;
const prefix = new RegExp(
  "(?<![\\p{L}])(" + token.source + ")\\.?[ :=-]*$",
  "iu",
);
const suffix = new RegExp("^ *(" + token.source + ")(?![\\p{L}\\d])", "iu");
const resolve = (word, codes, account) => {
  if (!word) return;
  const w = word.toUpperCase(),
    options = ambiguous[w];
  if (
    word !== w &&
    /^(ALL|TRY|MAD|TOP|GEL|PEN|BAM|ANG|BBD|COP|SOS|STD)$/.test(w)
  )
    return;
  if (options) {
    // Keep legacy Rs alerts for rupee accounts. Bare dollar and yen signs need confirmation.
    if (w === "RS" && options.includes(account) && codes.has(account))
      return account;
    if (
      w === "RS" &&
      !account &&
      options.filter((c) => codes.has(c)).length === 1
    )
      return options.find((c) => codes.has(c));
    return "?";
  }
  const cur = aliases[w] || w;
  return codes.has(cur)
    ? cur
    : aliases[w] || /\p{Sc}/u.test(w)
      ? "?"
      : undefined;
};
const zero = new Set(
  "BIF CLP DJF GNF ISK JPY KMF KRW PYG RWF UGX VND VUV XAF XOF XPF".split(" "),
);
const three = new Set("BHD IQD JOD KWD LYD OMR TND".split(" "));
function decimal(raw, cur) {
  const places = zero.has(cur) ? 0 : three.has(cur) ? 3 : 2;
  const tail = raw.match(/[.,](\d+)$/);
  let whole = raw,
    fraction = "";
  if (tail && tail[1].length <= places) {
    if (
      tail[1].length === 3 &&
      !/[.,' ]/.test(raw.slice(0, -4)) &&
      !raw.startsWith("0")
    )
      return;
    fraction = tail[1];
    whole = raw.slice(0, -tail[0].length);
    if (whole.includes(tail[0][0])) return;
  }
  if (
    !/^\d+$/.test(whole) &&
    !/^\d{1,3}([.,' ])(?:\d{3}\1)*\d{3}$/.test(whole) &&
    !/^\d{1,2}(,\d{2})+,\d{3}$/.test(whole)
  )
    return;
  if (!fraction && /^0[.,]/.test(whole)) return;
  const n = Number(whole.replace(/\D/g, "") + "." + fraction);
  return n > 0 && Number.isSafeInteger(Math.round(n * 10 ** places))
    ? n
    : undefined;
}
// "STORE 1234 PAK" ends with a country, not a currency.
let isoCodes;
const isCurrency = (code) => {
  isoCodes ??= new Set(Intl.supportedValuesOf?.("currency"));
  return !isoCodes.size || isoCodes.has(code);
};
const isPhone = (digits, before) =>
  /\+$/.test(before) || /^0\d{6,}$|^\d{10,}$/.test(digits);
export function moneyFields(text, codes, account) {
  const found = [];
  for (const m of text.matchAll(/\d+(?:(?:[.,']+| )\d+)*/g)) {
    const before = text.slice(0, m.index),
      after = text.slice(m.index + m[0].length);
    const left = before.match(prefix),
      right = after.match(suffix);
    const a = resolve(left?.[1], codes, account),
      b = resolve(right?.[1], codes, account);
    if (!a && isPhone(m[0], before)) continue;
    if (!a && !b) {
      // An unsupported currency must not leave a second, known fee as the payment.
      const code = [left?.[1], right?.[1]].find(
        (w) =>
          w &&
          /^[A-Z]{3}$/.test(w) &&
          isCurrency(w) &&
          !/^(REF|TXN|PIN|OTP|FEE|BAL|ATM|POS|AMT|FOR|WAS|UAN|TEL|AFT|JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)$/.test(
            w,
          ),
      );
      if (
        code &&
        !/[*xX]$/.test(before) &&
        !/\b(?:ref|card|account|id|number|call)[: #]*$/i.test(before)
      )
        found.push({ role: "unknown currency", unclear: true });
      continue;
    }
    const label = a ? before.slice(0, left.index) : before;
    if (
      !a &&
      /(?:[*xX/]|(?:\b(?:ref|id|card|account|code|ending|number|a\/c))[: #]*)$/i.test(
        before,
      )
    )
      continue;
    if (/(?:\b(?:bal(?:ance)?|limit)|الرصيد|بیلنس)[^\d\n]{0,24}$/i.test(label))
      continue;
    const cur = a || b,
      amount = decimal(m[0], cur);
    if (/^0+(?:[.,]0+)?$/.test(m[0]) && /\bfee\W*$/i.test(label)) continue;
    const role = /\b(?:fee|charges?)\W*$/i.test(label)
      ? "fee"
      : /\b(?:billed|settled|charged)\W*$/i.test(label)
        ? "billed"
        : /\boriginal\W*$/i.test(label)
          ? "original"
          : "amount";
    found.push({
      amount,
      cur: cur === "?" ? undefined : cur,
      role,
      unclear:
        !amount ||
        cur === "?" ||
        !!(a && b && a !== b) ||
        /^[.,]\d|^ *%|^[:/]\d/.test(after) ||
        (!b && /^\p{L}/u.test(after)),
    });
  }
  return found;
}

const labels =
  /^(merchant description|merchant(?: name)?|store|shop|vendor|payee|beneficiary|recipient|remitter|sender|payer|from|to|at|التاجر|اسم التاجر|المستفيد|المرسل|لدى|من|إلى|دکاندار|وصول کنندہ|بھیجنے والا)(?:\s*[:=-]\s*|\s+)(.+)$/iu;
// Banks often print the shop's phone number after its name.
const phone = /(?<=\S)\s+\+?\d{7,}(?=\s|$)/g;
export const withoutPhone = (s) => s.replace(phone, "");
const clean = (s) =>
  s
    .replace(phone, "")
    .replace(/\s+[*xX]+\d{3,}(?=\s|$).*$/, "")
    .replace(/\s+(?:fee|fees|charges?|txn|ref)[.: ]+.*$/i, "")
    .replace(/\.\s+Txn? ID.*$/i, "")
    .split(
      /(?:\s+(?:via|from|for payment|to (?:a\/c|account|\*)|a\/c|account|using|with card|through|on\s+\d|at\s+\d{1,2}:|ref(?:erence)?\b|tx[n ]|balance|amount|dated|card ending|helpline|available balance|رقم البطاقة|بتاريخ|في\s+\d)|[;|]|\s+[-–]\s+\d{1,4}[/.-]|\.\s+(?:we|your|if|call)\b)/i,
    )[0]
    .replace(/^[ :,-]+|[\s,;]+$/g, "")
    .trim();
export const validParty = (s) =>
  !!s &&
  s.length <= 100 &&
  /\p{L}/u.test(s) &&
  !/^(?:\d{1,4}[/.-]\d|\d{1,2}:\d|\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\b|your\b|(?:a\/c|card|account|iban|ref|atm|unknown shop|unknown merchant|unknown person|unknown|balance)\b|[*x\d -]{3,}\d)|https?:|www\.|\d{7}|[*x]{2,}\d|\b(?:otp|password|pin)\b/i.test(
    withoutPhone(s),
  );
const fieldLines = (text) => text.split(/\n|[;|]\s*(?=[\p{L} ._-]{1,29}[:=])/u);
const fieldLine = /^([\p{L}][\p{L} ._-]{0,28})\s*[:=]\s*(.+)$/u;
// Remember field positions and labels, never the selected value or other message contents.
function layout(text) {
  const fields = fieldLines(text).map((line) => line.trim().match(fieldLine));
  return {
    fields,
    shape: fields.map((m) => m?.[1].trim().toLowerCase() || "").join("|"),
  };
}
export function learnField(m, index) {
  const { fields, shape } = layout(normalized(m.body));
  const field = fields[index];
  if (
    !field ||
    !validParty(field[2]) ||
    shape.length > 300 ||
    /password|otp|passcode|pin|account|iban|balance|amount|ref\b/i.test(
      field[1],
    )
  )
    return;
  return { from: m.from, shape, index };
}
export function parties(text, dir, { from, rules = [] } = {}) {
  const { fields, shape } = layout(text),
    options = [];
  const add = (raw, label, score, index) => {
    const name = clean(raw);
    if (
      /^(?:on\s+)?(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d|^(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*[, ]+\d/i.test(
        name,
      )
    )
      return;
    if (/^(?:[a-z]{3}\s*[0-9.,]+|\d[0-9.,]*\s*[a-z]{3})$/i.test(name)) return;
    if (!validParty(name)) return;
    options.push({ name, label, score, index });
  };
  fieldLines(text).forEach((line, index) => {
    const field = fields[index];
    if (
      field &&
      !/^(?:amount|balance|date|time|card|reference|ref|iban|account|currency|fee|by|المبلغ|الرصيد)$/i.test(
        field[1],
      )
    )
      add(
        field[2],
        field[1],
        rules.some(
          (r) => r.from === from && r.shape === shape && r.index === index,
        )
          ? 5
          : 0,
        index,
      );
    const hit = line.trim().match(labels);
    if (!hit) return;
    const [, key, value] = hit;
    const side = /^(from|sender|payer|remitter|من|المرسل|بھیجنے والا)$/i.test(
      key,
    )
      ? 1
      : /^(to|recipient|payee|beneficiary|إلى|المستفيد|وصول کنندہ)$/i.test(key)
        ? -1
        : 0;
    add(
      value,
      key,
      side && side !== dir ? 0 : /^(at|from|to)$/i.test(key) ? 2 : 4,
      index,
    );
  });
  const phrases =
    dir > 0
      ? /\b(?:received|credited|transfer|deposit|refund)\b.{0,65}?\bfrom\s+(.+)/i
      : /\b(?:sent|paid|transfer(?:red)?|payment|debited)\b.{0,65}?\bto\s+(.+)/i;
  // A long shop name can continue on the next line.
  const wrapped = text.match(
    /\b(?:charged|spent|purchased?) at\s+([^:]{1,100}?)\s+via\b/i,
  );
  if (wrapped) add(wrapped[1].replace(/\s+/g, " "), "Merchant", 4);
  const bill =
    dir < 0 &&
    text.match(
      /\b(?:for (?:the )?payment of|bill payment (?:of|to|for))\s+(?!\S{0,3} ?\d)(.+)/i,
    );
  if (bill) add(bill[1], "Payment of", 2.5);
  for (const line of fieldLines(text)) {
    const hit = dir && line.match(phrases);
    if (hit) add(hit[1], dir > 0 ? "From" : "To", 3);
    const inline = line.match(
      /\b(beneficiary|payee|recipient|remitter|sender|vendor|merchant(?: name)?)\s*[:=]\s*(.+)/i,
    );
    if (inline) {
      const side = /^(sender|remitter)$/i.test(inline[1])
        ? 1
        : /^(beneficiary|recipient|payee)$/i.test(inline[1])
          ? -1
          : 0;
      add(inline[2], inline[1], side && side !== dir ? 0 : 4);
    }
    const shop = line.match(
      /(?:\b(?:merchant(?: name)?|store)\s*[:=]\s*|\b(?:at|spent at)\s+|لدى\s+)(.+)/i,
    );
    if (shop) add(shop[1], "Merchant", 2);
  }
  options.sort((a, b) => b.score - a.score);
  const choices = options.filter(
    (v, i) =>
      options.findIndex(
        (w) => w.name.toLowerCase() === v.name.toLowerCase(),
      ) === i,
  );
  const best = choices[0];
  return {
    choices,
    who: best?.score && best.score !== choices[1]?.score ? best.name : "",
  };
}
