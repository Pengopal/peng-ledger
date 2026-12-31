import { normalized, moneyFields, parties } from "./sms-fields.js";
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

// Closing advice such as "Please call us if this was not you" says nothing
// about whether the payment happened.
const advice =
  /^(?:please (?:call|contact|dial|visit|do not|don't|never)|if (?:not|you did|you have|this (?:was|is) not|unauthori[sz]ed)|for (?:help|any|more|details|queries|complaints?|assistance|information)|to (?:report|block|dispute)|never|do not|don't|call)\b/i;
const withoutAdvice = (text) =>
  text
    .split(/(?<=[.!?])\s+|\n/)
    .filter(
      (s, i) =>
        !i ||
        !advice.test(s) ||
        /approv|confirm|complet|authori[sz]e\b|pending/i.test(s),
    )
    .join("\n");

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

export function parseSms(body, codes, context = {}) {
  const text = normalized(body),
    found = moneyFields(text, codes, context.account),
    // "PKR 50 charged at SHOP reversed" gives the money back.
    back = /\b(reversed|refunded)\b/i.test(text),
    add =
      back ||
      incoming.test(text) ||
      /(?:تم إيداع|حوالة واردة|إيداع نقدي|تم استلام|موصول ہوئے|جمع ہوئے|وصول ہوئے)/.test(
        text,
      ),
    cut =
      !back &&
      (outgoing.test(text) ||
        /\b(?:spent|transferred)\b|شراء|تم خصم|حوالة صادرة|سحب نقدي|ادا کیے|ادا کئے|کٹوتی|خریداری/i.test(
          text,
        ));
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
    single = found.length === 1 && !found[0].unclear,
    identity = parties(text, add === cut ? 0 : add ? 1 : -1, context);
  const review = (reason) => ({
    kind: "review",
    reason,
    own,
    single,
    // A hint for display only.
    likely: add === cut ? 0 : add ? 1 : -1,
    ...found[0],
    ...identity,
    fields: found,
  });
  if (
    /رمز التحقق|رمز سري|كلمة المرور|تصدیقی کوڈ|پاس ورڈ|verification password|security code|authorization code/i.test(
      text,
    )
  )
    return { kind: "ignore", reason: "OTP" };
  if (
    /\b(?:passcode|password|pin|login code|security token)\b/i.test(text) &&
    otpCode.test(text)
  )
    return { kind: "ignore", reason: "OTP" };
  if (otpWord.test(text))
    return otpCode.test(text) || !found.length || add === cut
      ? { kind: "ignore", reason: "OTP" }
      : review("Mentions OTP");
  if (
    notPayment.test(text) ||
    /مرفوض|فشل|لم يتم|ناکام|مسترد|cancelled|canceled|denied|(?:not|never) (?:been )?(?:charged|debited|paid|completed|approved|processed|successful|sent|received)|unsent|was rejected|has failed|could not/i.test(
      text,
    )
  )
    return { kind: "ignore", reason: "Not a completed payment" };
  if (beneficiary.test(text))
    return found.length && add !== cut
      ? review("May not be a payment")
      : { kind: "ignore", reason: "Not a completed payment" };
  if (!found.length) {
    // Never drop a possible payment silently: the owner checks it.
    const amount = possible(text, add || cut);
    return amount > 0
      ? {
          ...review("Check the amount"),
          amount,
          single:
            !/\p{Sc}|\b[A-Z]{3}\s*\d|\d\s*[A-Z]{3}\b/u.test(text) &&
            !uncertain.test(text) &&
            !/pending|scheduled|attempted|please|\bwill\b|[0-9],[0-9]{1,2}\b/i.test(
              text,
            ),
        }
      : { kind: "ignore", reason: "No amount" };
  }
  if (
    found.length === 1 &&
    found[0].role === "fee" &&
    /\b(?:payment|transfer|purchase|paid|sent|received)\b/i.test(text)
  )
    return review("Check fee and payment");
  const core = withoutAdvice(text);
  if (found.some((f) => f.unclear)) return review("Check amount and currency");
  if (
    /\b(?:pending|scheduled|will|attempted|upcoming|reminder|unsuccessful|not yet|verify|pre-authorization|please|due|promo|reward|would|may be|could be|to be|up to|save|request)\b|سيتم|قيد الانتظار|درخواست/i.test(
      core,
    )
  )
    return review("May not be a payment");
  if (uncertain.test(core)) return review("May not be a payment");
  if (!add && !cut) return review("Unknown type");
  if (add && cut) return review("Money in or out?");
  if (found.length > 1) return review("More than one amount");
  const { who } = identity;
  const type = /refund|revers/i.test(text)
    ? "Refund"
    : add && /\bdeposit/i.test(text)
      ? "Deposit"
      : /withdraw|سحب نقدي/i.test(text)
        ? "ATM withdrawal"
        : /(online|internet|e-?commerce) purchase/i.test(text)
          ? "Online purchase"
          : /purchase|charged at|spent|شراء|خریداری/i.test(text)
            ? "Card purchase"
            : /\b(fee|charges)\b/i.test(text) &&
                // A transfer can mention its own fee.
                !/\b(?:transfer|sent|received|paid)\b/i.test(text)
              ? "Fee"
              : add
                ? "Transfer in"
                : "Transfer out";
  return {
    kind: "payment",
    dir: add ? 1 : -1,
    ...found[0],
    ...identity,
    fields: found,
    type,
    who,
    own,
    ref: pick(text, /\b(?:tx|txn|transaction) ?id\s*:?\s*(\w+)/i),
  };
}
