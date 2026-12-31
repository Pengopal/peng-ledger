import test from "node:test";
import assert from "node:assert/strict";
import { parseSms } from "./sms.js";
import { tidy } from "./categories.js";
const codes = new Set(["PKR", "SAR", "USD"]);
const read = (s) => parseSms(s, codes);
const has = (s, want) => {
  const got = read(s);
  for (const [k, v] of Object.entries(want))
    assert.equal(got[k], v, k + ": " + s);
};
test("one-line alerts", () => {
  has(
    "PKR 1,250.50 was charged at EXAMPLE STORE Lahore PAK via MCB Debit Card 1111 on 03-11-2026 at 12:30. Helpline: 042000000000",
    {
      kind: "payment",
      dir: -1,
      amount: 1250.5,
      cur: "PKR",
      type: "Card purchase",
      who: "EXAMPLE STORE Lahore PAK",
      own: "1111",
    },
  );
  has(
    "Dear Customer, PKR 20,000.00 has been withdrawn from MCB ATM through MCB Debit Card 400000******1111 on 03-11-2026 12:40 Helpline 042000000000",
    {
      kind: "payment",
      dir: -1,
      amount: 20000,
      type: "ATM withdrawal",
      own: "1111",
    },
  );
  has(
    "PKR 450.75 charged at EXAMPLE CLOUD SGP via MCB Debit Card *400000******1111 reversed on 03-11-2026 12:50. UAN 111000000",
    {
      kind: "payment",
      dir: 1,
      amount: 450.75,
      type: "Refund",
      who: "EXAMPLE CLOUD SGP",
      own: "1111",
    },
  );
  has(
    "PKR 3,000.00 received from JANE DOE A/C*2222 via FT on 03-11-2026 13:00.Tx ID 9900112233",
    {
      kind: "payment",
      dir: 1,
      amount: 3000,
      type: "Transfer in",
      who: "JANE DOE",
      own: "",
      ref: "9900112233",
    },
  );
});
test("multi-line alerts use the owner's side", () => {
  has(
    "Debit Transfer Internal\nAmount 700 SAR\nBeneficiary JANE DOE\nTo *2222\nOn 03/11/26 13:10",
    {
      kind: "payment",
      dir: -1,
      amount: 700,
      cur: "SAR",
      type: "Transfer out",
      who: "JANE DOE",
      own: "",
    },
  );
  has(
    "Incoming IPS local transfer\nTo:*3333\nAmount:700 SAR\nRemitter:EXAMPLE COMPANY\nBy:SOME BANK\nOn:03/11/26 13:20",
    {
      kind: "payment",
      dir: 1,
      amount: 700,
      own: "3333",
      who: "EXAMPLE COMPANY",
    },
  );
  has(
    "Outgoing IPS local transfer\nFrom:*3333\nTo:JOHN D.\nAmount:800.50 SAR\nBy:SOME BANK\nIBAN:*4444\nOn:03/11/26 13:30",
    {
      kind: "payment",
      dir: -1,
      amount: 800.5,
      own: "3333",
      who: "JOHN D.",
    },
  );
  has(
    "POS Purchase\nAmount 45 SAR\nAt EXAMPLE CAFE\nMada-Atheer *5555\non 03/11/26 at 13:40",
    {
      kind: "payment",
      dir: -1,
      amount: 45,
      type: "Card purchase",
      who: "EXAMPLE CAFE",
      own: "5555",
    },
  );
});
test("amounts joined to the currency are read", () => {
  has(
    "PKR7,250.00 sent to JANE DOE ABC/Example from A/C XXXXXXXXXXXX4321 via RAAST on 03-11-2026 01:15:20 PM Tx ID AB123456789012345",
    {
      kind: "payment",
      dir: -1,
      amount: 7250,
      cur: "PKR",
      type: "Transfer out",
      who: "JANE DOE ABC/Example",
      own: "4321",
      ref: "AB123456789012345",
    },
  );
  has("Rs.500 received from JANE DOE A/C XXXX2222 to A/C XXXX4321", {
    dir: 1,
    amount: 500,
    cur: "PKR",
    own: "4321",
  });
  has("SAR\u00a040.50 purchase", { kind: "payment", amount: 40.5 });
});
test("a possible amount is never dropped silently", () => {
  for (const [s, amount] of [
    ["1,500.00 moved on your account 03-11-2026 13:40", 1500],
    ["Amount: 750 for your account", 750],
    ["You paid 5000 to JANE DOE on 3 Nov 2026 at 10:30", 5000],
    ["Rupees 900 were adjusted", 900],
    ["PKR 500 sent. New beneficiary added", 500],
  ]) {
    has(s, { kind: "review", amount });
  }
  for (const s of [
    "Payment received on 03-11-2026 at 13:40. Ref 123456",
    "Your card *1111 was sent on 3 Nov 2026. Call 042000000000",
    "OTP 1234 for 5,000.00",
    "Get 20% off when paid by card",
    "Your balance is 9,000.00",
  ])
    has(s, { kind: "ignore" });
});
test("cash deposits are money in", () => {
  has("Deposit ATM\nAmount 900 SAR\nAccount 111*333\nOn 03/11/26 at 13:50", {
    kind: "payment",
    dir: 1,
    amount: 900,
    type: "Deposit",
    own: "333",
  });
  // "of 900" is not a currency and an amount.
  has("Payroll deposit \nof 900 SAR\nAccount *3333\non 03/11/26 - 09:15 ", {
    kind: "payment",
    dir: 1,
    amount: 900,
    cur: "SAR",
    type: "Deposit",
    own: "3333",
  });
  has("Fee 5 SAR charged", { kind: "payment", dir: -1, amount: 5 });
  has("Paid from ID 1234 PKR 500", { kind: "payment", amount: 500 });
  has("Your balance is 900 SAR", { kind: "ignore" });
  has("Security deposit of PKR 500 paid", { dir: -1, type: "Transfer out" });
});
test("OTPs and other non-payments never count; unclear ones wait", () => {
  for (const s of [
    "OTP 1234 Login to ExampleOnline Dont share OTP with others",
    "OTP 1234 for Internal Transfer with Amount 700.00SAR Dont share OTP with\nothers",
    "123456 is your OTP for purchase of PKR 500",
    "One time Password 123456 for purchase of PKR 500",
    "One time Password for purchase of PKR 500 is 123456",
    "Your One-Time Password (OTP) for PKR 500 sent to JANE is: 1234. Do not share it.",
    "Use 123456 as One Time Password for your online purchase of PKR 500",
    "Beneficiary JANE added. New beneficiary added successfully",
    "Your purchase of PKR 500 was declined",
    "Our branches are closed tomorrow",
  ])
    assert.equal(read(s).kind, "ignore", s);
  for (const s of [
    "PKR 500 sent to JANE DOE. We never ask for your OTP.",
    "PKR 500 will be charged on Friday",
    "PKR 500 sent. Fee PKR 10",
    "PKR 500 adjusted on your account",
  ])
    assert.equal(read(s).kind, "review", s);
  has("PKR 500 debited from A/C*1111. Available balance PKR 9,000", {
    kind: "payment",
    amount: 500,
  });
});
test("phone numbers and country codes beside a shop are not amounts", () => {
  for (const [text, amount, who] of [
    [
      "PKR 3,070.00 charged at Daraz 021000000000 PAK via MCB Debit Card *400000******1111 on 16-10-2026 00:53. UAN 111000000",
      3070,
      "Daraz PAK",
    ],
    [
      "PKR 3,070.00 charged at Daraz\n021000000000 PAK via MCB Debit Card\n*400000******1111 on 16-10-2026 00:53.\nUAN 111000000",
      3070,
      "Daraz PAK",
    ],
    [
      "PKR 553.27 charged at ANTHROPIC* CLAUDE SUB +10000000000 USA via MCB Debit Card *400000******1111 on 29-10- 2026 11:37. Bank and Govt. charges apply. UAN 111000000",
      553.27,
      "ANTHROPIC* CLAUDE SUB USA",
    ],
    [
      "PKR 900.00 charged at STATION 1234 SAU via MCB Debit Card *400000******1111 on 29-10-2026 11:37. Please call 111000000 if not done by you.",
      900,
      "STATION 1234 SAU",
    ],
  ])
    has(text, {
      kind: "payment",
      dir: -1,
      amount,
      cur: "PKR",
      type: "Card purchase",
      who,
      own: "1111",
    });
});
test("bill payments name the company", () => {
  for (const who of [
    "MEPCO-Multan Electric Power Company",
    "SNGPL-Sui Northern Gas Pipelines Limited",
  ]) {
    has(
      "PKR1,930.00 paid from A/C *1111 for payment of " +
        who +
        " *8100 on 25-10-2026 13:21 Tx ID 880000000000",
      {
        kind: "payment",
        dir: -1,
        amount: 1930,
        type: "Transfer out",
        who,
        own: "1111",
        ref: "880000000000",
      },
    );
    assert.equal(tidy(who).cat, "utilities");
  }
  has("PKR 500 sent to JANE DOE for payment of rent on 03-11-2026", {
    who: "JANE DOE",
  });
  has("PKR 500 paid from A/C *1111 for payment of PKR 500", { who: "" });
});
