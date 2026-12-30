# Expenses, reports and the new Home page

Status: approved 2026-12-30. All examples are invented. Target version: 1.4.0.

## Why

The app already saves bank transactions and cash balances. The owner wants to see where the money goes each month without entering every payment by hand, correct what the app gets wrong once, and keep reports to look back on.

## Goals

- An Expenses page that shows spending by category and shop for a month, a year or chosen dates.
- Automatic categories, with corrections that are remembered.
- Bank and cash together, or only the accounts the owner picks.
- Saved reports inside the app, with an optional PDF to share.
- One Home page instead of Summary and Explore, which the owner can rearrange.

## Not included

- Budgets, income reports, spreadsheets or CSV for expenses.
- Phone notifications before a subscription renews.
- AI or online categorising. Nothing leaves the phone.
- Subcategories. The list is flat: Groceries, Online shopping and Clothing are separate categories.

## Failures to avoid

- Counting money twice, for example an ATM withdrawal and then the cash.
- Counting money moved between the owner's own accounts as spending.
- Letting one very large purchase hide normal spending.
- Hiding a guess: anything the app cannot place is listed for the owner.
- Putting the owner's names, shops learned from their data, or amounts in this public repository.

## Approaches

1. **Built-in shop rules plus remembered corrections (chosen).** A list of well-known shop names and words sorts most card payments. The owner's correction for a shop always wins. Works offline and can be explained.
2. **The owner sorts everything.** Exact, but far too much work with hundreds of payments.
3. **AI sorting.** Handles unknown shops, but sends bank data online.

Categories are worked out when a page is shown, and only the owner's corrections are saved. Better rules in a later version therefore improve old payments too, and never overwrite a correction.

## Bottom bar and Home

- The bar has **Home**, **+** and **Expenses**. Explore is removed.
- Home keeps today's look. Favorite categories stay as full cards with balance, change and bar, not as collapsed links.
- Below the favorites come the category cards (by category or currency), then the links: Assets & liabilities, Watchlist & price alerts, Projections, Custom indicator, Import data. Archived accounts come last.
- **Edit Home** lists every section and the items inside it. Each has a show/hide switch and a handle to drag it. Up and down buttons do the same for people who cannot drag. Net worth can be moved and hidden too.
- Review and reconcile notices always stay at the top and cannot be hidden.
- Existing favorites and their order carry over. Hiding something on Home never deletes it, and **Show everything** restores the default.
- If something is added later, for example a new category, it appears at the end of its section.

## What counts as spending

| Kind | Treatment |
| --- | --- |
| Card, online, fee and named transfers out | Spending |
| Refund | Reduces the same shop's category in the period it arrives |
| Transfer between the owner's own tracked accounts | Not spending |
| Transfer to the owner's own mobile wallet that is not tracked in the app | Spending, in Bills & internet by default |
| Transfer to a person marked **Family** | Not spending |
| ATM withdrawal | Not spending; the cash counts when it is spent |
| Unlisted difference after reconciling | Not spending |
| Transaction left out of the balance | Not spending |

The page shows own transfers, family transfers and withdrawals below the categories, so nothing disappears silently.

**Finding own transfers.** Money leaving one tracked account and reaching another within two days is matched, also across currencies when the converted amounts are within 5%. A match also needs one side to carry the owner's name or no name. Otherwise the owner's name is recognised from **My names** in the Expenses settings, first suggested from the names found in transactions. A payment to the owner's name through a wallet such as NayaPay, JazzCash, Easypaisa or SadaPay follows the wallet rule.

**One-time costs.** Any payment can be marked one-time and given its own name, such as "New car". One-time costs have their own total and list. The main total, monthly bars and category shares leave them out unless **Include one-time costs** is on. The app suggests one-time for an unnamed or unsorted payment far above the usual, but does not decide.

## Cash and accounts updated by hand

- Cash spent = previous balance + ATM withdrawals since then − new balance, dated on the day of the new balance. A withdrawal on the same day as an update is taken as already included in it.
- Withdrawals go to the first cash account in the same currency. If there is none, or it did not exist yet, the withdrawal itself counts as Cash spending.
- A withdrawal newer than the last cash update shows as "not spent yet".
- If cash rises by more than was withdrawn, it is not spending.
- After saving a lower cash balance, the app asks **What was it spent on?** The owner can add several lines, each with a category, amount and optional note. The rest stays as Cash spending. **Skip** is always available, and the split can be added or changed later from Expenses.
- If a later change makes a split larger than the cash spent, it returns to the sorting list.
- A drop in a bank account without SMS can be a transfer or spending, so it goes to the sorting list and counts only after the owner answers.

## Categories

Groceries, Eating out, Online shopping, Clothing, Home & property, Bills & internet, Subscriptions, Car & fuel, Travel, Health, Fun, Gifts, Charity, Government fees, Education, Personal care, Cash spending and Other. The owner can add, rename, recolour and delete their own. Deleting one moves its payments back to the automatic choice.

Each has a custom SVG icon from one matching set: 24 px grid, 1.8 px rounded lines, one soft filled shape in the category colour. Icons always appear with the name.

Order of decision for a payment: the owner's choice for that payment, the owner's choice for that shop, the built-in rules, then **Needs a category**.

Shop names are tidied before they are compared: city, country, phone number, bank name and capital letters are dropped, so differently cut versions of one shop count together. The owner can rename a shop or join two.

## Subscriptions

- A subscription can repeat **monthly, every 3 months, every 6 months, yearly** or every chosen number of months. The choice belongs to the shop, so later payments use it too.
- The app suggests a repeat when at least two earlier payments fit one. The owner confirms or changes it. Until then it shows "How often?".
- The Subscriptions page lists each one with its last amount, repeat, next expected date and cost per month, plus the total per month and per year for all active ones. A yearly payment of 12,000 shows as 1,000 per month.
- Spending totals always use the real payment on the day it was paid. The cost per month is only shown on this page and in reports, so it never counts twice.
- A changed price is pointed out. One that is well past its expected date shows "Not seen since…", and the owner can mark it **Ended**.
- One shop can hold two subscriptions with different amounts. The owner can split them.
- Payments from other categories, such as internet through a wallet, can be set to repeat in the same way.

## Expenses page

- Top: period (month by default, year, or chosen dates) with previous and next, and account choice (all, or any set).
- Total spent, the change from the previous period of the same length, and bars for the last six months. Tapping a bar opens that month. A month still in progress is compared with the same number of days.
- **Needs a category**, largest first, with a count and amount. These payments are already in the total as Uncategorised, except changes in hand-updated bank accounts. Answering one payment can sort every payment from that shop.
- **Where it went**: categories as ranked bars with icon, amount, share and number of payments.
- **Top shops**, then one-time costs, then money moved.
- A category opens its own page: total, monthly bars, shops ranked by amount with visits, and every payment.
- A shop opens its visits, average and monthly bars.
- A payment opens its category, "use for every payment from this shop", one-time switch, own name, and **Not spending** (own account, family or other).
- Hide balances also hides every amount here. Amounts use the display currency and the same exchange rates as the rest of the app.
- Empty states explain what is missing, such as no transactions in the chosen dates.

## Reports

- **New report** asks for dates, accounts and cash, and whether to include one-time costs. The name is filled in, such as "December 2026", and can be changed.
- The report is its own page: total and comparison, monthly bars when it covers more than one month, categories, top shops, subscriptions, one-time costs, cash, money moved and largest payments.
- Reports are kept in a list, newest first. Each can be opened, renamed, deleted (with the usual pop-up) and shared as PDF.
- A report keeps the figures from the day it was made. **Update figures** recalculates it.
- The PDF uses a light, print-friendly version of the same page, is made on the phone and opens the normal share screen. It states the period, accounts and date made.
- Reports are part of the backup and are covered by the passphrase lock.

## Fixes to bank messages needed for this

- A transfer that mentions a fee is a transfer, not a fee.
- Some SNB alerts give a date where the shop name should be. Such names show as "Unknown shop" until the wording is supported. Then a one-time re-read corrects the names without changing amounts, dates or balances.

## Data

Old data and backups open unchanged; every new field is optional. New saved fields: categories, shop choices, repeats, payment choices, cash splits, own names, Home layout and reports. Restoring a backup checks them like the existing fields. Deleting an account removes its payment choices and cash splits, but saved reports stay as they were.

## Left to the builder

File layout, icon drawings, exact wording of the shop rules, how dragging is built, and the PDF method (preferably Android's own, so text in any language prints correctly).

## Done when

- Tests cover the spending table, own transfers across currencies, cash spending and splits, refunds, subscription repeats and next dates, tidy shop names, the order of decision, and opening an old backup.
- The owner's own backup is checked privately on this computer: monthly totals agree with a separate calculation, and nothing from it enters the repository.
- Every page is checked on the emulator, including the PDF, long names, no data and hidden balances.
