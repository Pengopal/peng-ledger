// Reads one bank alert. Anything not clearly a completed payment is ignored or sent to review.
const alias = { RS: "PKR", SR: "SAR" };
const money =
  /\b(?!(?:of|for|by|is|was)\b)([A-Z]{2,3})(?![A-Z])\.?(?:-|(?:[^\S\n]|[:=])*)(\d[\d,]*(?:\.\d+)?)|(?<![\d.,*])(\d[\d,]*(?:\.\d+)?)[^\S\n]*([A-Z]{2,3})\b/gi;
// Used when another short word sits before the number, as in "Fee 5 SAR".
const amountFirst =
  /(?<![\d.,*])()()(\d[\d,]*(?:\.\d+)?)[^\S\n]*([A-Z]{2,3})\b/gi;
const incoming =
  /\b(received|incoming|credited|refund(?:ed)?|revers(?:ed|al)|deposited|(?:cash|atm|payroll|salary) deposit|deposit atm)\b/i;
const outgoing =
  /\b(charged|withdrawn|withdrawal|paid|sent|purchase|debited|debit transfer|outgoing)\b/i;
const otpWord =
  /\b(otp|one[- ]time (?:password|pin|passcode|code)|verification code)\b/i;
const otpCode =
  /\b(?:otp|password|pin|passcode|code)\b(?:\s+(?:is|code))?[\s:#-]*\d{4,8}\b|\b(?:otp|password|pin|passcode|code)\b[^\n]{0,120}?\bis\b[\s:]*\d{4,8}\b|\b\d{4,8}\s+(?:is|as)\b/i;
const notPayment =
  /\b(declined|failed|unsuccessful|not successful|insufficient)\b/i;
const beneficiary =
  /\b(beneficiary (?:has been |was |is )?(?:successfully )?(?:added|activated|deleted|removed)|(?:added|adding|new|add) (?:a )?(?:new )?beneficiary)\b/i;
const uncertain =
  /\b(will be|is due|due date|request(?:ed)?|offer|discount|cashback|win|limit)\b/i;

function amounts(text, codes, rule = money) {
  const found = [];
  for (const m of text.matchAll(rule)) {
    const raw = (m[1] || m[4]).toUpperCase(),
      cur = alias[raw] || raw,
      amount = Number((m[2] || m[3]).replaceAll(",", ""));
    if (!codes.has(cur) || !(amount > 0)) continue;
    // A stated balance is not a payment.
    if (/\b(balance|bal)\b[^\d\n]{0,20}$/i.test(text.slice(0, m.index)))
      continue;
    if (!found.some((x) => x.cur === cur && x.amount === amount))
      found.push({ cur, amount });
  }
  return found.length || rule === amountFirst
    ? found
    : amounts(text, codes, amountFirst);
}
// Dates, times, percentages, masked accounts, references and phone numbers.
const notMoney =
  /\d{1,4}[/.-]\d{1,2}[/.-]\d{2,4}|\d{1,2}[ -]?(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[ ,-]*(?:\d{2,4}\b)?|\d{1,2}:\d{2}(?::\d{2})?|\d[\d.,]*\s*%|[\dx]*[*x]+\d+|\b(?:ref|id|no|number|card|a\/c|account|ending|code|call|helpline|dial)\b\.?[\s:#]*(?:\w+[\s:#]+)?\d[\d-]*(?![\d,]*\.\d)|\b(?:balance|bal)\b[^\d\n]{0,20}[\d.,]+/gi;
/** A number that looks like money although no known currency is beside it. */
function possible(text, payment) {
  const rest = text.replace(notMoney, " "),
    hit =
      rest.match(
        /(?<![\w.,])(\d{1,3}(?:,\d{2,3})+(?:\.\d+)?|\d+\.\d{2})(?![\w,]|\.\d)/,
      ) ||
      rest.match(
        /\b(?:amount|amt|rupees|riyals?)\b[^\d\n]{0,12}(\d[\d,]*(?:\.\d+)?)/i,
      ) ||
      rest.match(/(?<![\w.,])(\d[\d,]*)\s*(?:rupees|riyals?|\/-)/i) ||
      (payment && rest.match(/(?<![\w.,/-])(\d{1,7})(?![\w/-]|[.,]\d)/));
  return hit ? Number(hit[1].replaceAll(",", "")) : 0;
}
const pick = (text, ...rules) => {
  for (const rule of rules) {
    const hit = text.match(rule)?.[1]?.trim();
    if (hit) return hit;
  }
  return "";
};

export function parseSms(body, codes) {
  const text = body.replace(/\r/g, "").trim(),
    found = amounts(text, codes),
    // "PKR 50 charged at SHOP reversed" gives the money back.
    back = /\b(reversed|refunded)\b/i.test(text),
    add = back || incoming.test(text),
    cut = !back && outgoing.test(text);
  const own = pick(
      text,
      /\bcard\s+(?:no\.?\s*)?[\d*xX]*?(\d{4})(?![\d*xX])/i,
      /^mada\S*\s*\*(\d{4})/im,
      /^account\s*:?\s*\d*\*+(\d{3,4})\b/im,
      // The other person's digits also appear, so trust only the owner's side.
      add
        ? /\b(?:to|in|into)\s*:?\s*(?:your\s+)?(?:(?:a\/c|account)\s*)?\d*[*x]+(\d{3,4})\b/i
        : /\bfrom\s*:?\s*(?:your\s+)?(?:(?:a\/c|account)\s*)?\d*[*x]+(\d{3,4})\b/i,
    ),
    single = found.length === 1;
  const review = (reason) => ({
    kind: "review",
    reason,
    own,
    single,
    // A hint for display only.
    likely: add === cut ? 0 : add ? 1 : -1,
    ...found[0],
  });
  if (otpWord.test(text))
    return otpCode.test(text) || !found.length || add === cut
      ? { kind: "ignore", reason: "OTP" }
      : review("Mentions OTP");
  if (notPayment.test(text))
    return { kind: "ignore", reason: "Not a completed payment" };
  if (beneficiary.test(text))
    return found.length && add !== cut
      ? review("May not be a payment")
      : { kind: "ignore", reason: "Not a completed payment" };
  if (!found.length) {
    // Never drop a possible payment silently: the owner checks it.
    const amount = possible(text, add || cut);
    return amount > 0
      ? { ...review("Check the amount"), amount, single: true }
      : { kind: "ignore", reason: "No amount" };
  }
  if (!add && !cut) return review("Unknown type");
  if (add && cut) return review("Money in or out?");
  if (found.length > 1) return review("More than one amount");
  if (uncertain.test(text)) return review("May not be a payment");
  const who = pick(
    text,
    /\bcharged at\s+([\s\S]+?)\s+via\b/i,
    /^at\s*:?\s*(.+)$/im,
    /\breceived from\s+([\s\S]+?)(?:\s+a\/c|\s+via|\s+on\s+\d|$)/i,
    /^(?:remitter|beneficiary)\s*:?\s*(.+)$/im,
    /\b(?:sent|paid) to\s+([\s\S]+?)(?:\s+from|\s+a\/c|\s+via|\s+on\s+\d|$)/i,
    /^to\s*:?\s*([^*\s].*)$/im,
  ).replace(/\s+/g, " ");
  const type = /refund|revers/i.test(text)
    ? "Refund"
    : add && /\bdeposit/i.test(text)
      ? "Deposit"
      : /withdraw/i.test(text)
        ? "ATM withdrawal"
        : /(online|internet|e-?commerce) purchase/i.test(text)
          ? "Online purchase"
          : /purchase|charged at/i.test(text)
            ? "Card purchase"
            : /\b(fee|charges)\b/i.test(text) &&
                // A transfer can mention its own fee.
                !(who && /\btransfer\b/i.test(text))
              ? "Fee"
              : add
                ? "Transfer in"
                : "Transfer out";
  return {
    kind: "payment",
    dir: add ? 1 : -1,
    ...found[0],
    type,
    who,
    own,
    ref: pick(text, /\b(?:tx|txn|transaction) ?id\s*:?\s*(\w+)/i),
  };
}
