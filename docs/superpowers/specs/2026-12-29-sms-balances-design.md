# Bank balances from SMS alerts

Status: approved 2026-12-29. All message examples below are invented.

## Why

Bank balances go stale unless updated by hand. The owner's banks text an alert for each transaction, but never the remaining balance. Peng Ledger should read those alerts on the phone, keep each balance current, and save the transactions so an expense tracker can use them later. It must never need bank login access.

## Goals

- Link one or more SMS chats to a bank account and keep its balance current.
- Save each transaction locally.
- Reconcile an account from a known past balance, with a preview before anything changes.
- Show clearly when bank messages and market prices are refreshing.

## Not included

- Expense tracker screens, budgets or categories.
- Background checks or notifications when the app is closed.
- Sending, deleting or uploading messages.
- AI or online message reading.

## Failures to avoid

- Counting an OTP, or counting one payment twice.
- Changing a balance on a guess without telling the owner.
- Overwriting balance history without a preview and an undo.
- Putting real messages, names or account digits in this public repository.

## Approaches

1. **General rules plus confirmation (chosen).** Rules find the amount, currency and direction. Unclear messages go to review, and the answer is remembered for that wording. Works across banks and offline. Costs a little review at first.
2. **A fixed template per bank.** Precise, but fails when a bank changes its wording and needs an app release per bank.
3. **AI reading.** Flexible, but can misread amounts and may send messages online.

## Reading messages

- Request only `READ_SMS`, when the owner links the first chat. After linking, read only linked chats. The chat picker needs sender names, so it lists them without showing message text.
- Use the phone's received time for ordering and for the balance day. Times inside messages may be in the bank's time zone.
- Accept `PKR 1,200.00`, `1200SAR`, `Amount 1200 SAR` and `Amount:1200.50 SAR`.

Check in this order:

1. Contains OTP or one-time password: ignore, even if it has an amount.
2. Beneficiary added, declined, failed, promotion, or no amount: ignore. The word "beneficiary" alone is not enough, because real transfers name one.
3. Received, incoming, credited, refund or reversal: add.
4. Charged, withdrawn, paid, sent, purchase, debit transfer or outgoing: subtract.
5. Has an amount but matches neither, or matches both: review.

Unlisted wording is never guessed.

### Reading only what is new

- The first read of a chat covers the history the owner asks for. After that, each chat remembers the newest message it has processed, and a refresh asks Android only for messages received since then.
- Each refresh also looks back 24 hours before that point, because Android can release some messages late. Fingerprints stop anything in that overlap from counting twice.
- The marker moves only after the transactions are saved, so an interrupted refresh misses nothing.
- Messages waiting for review keep their SMS ID and are read again from the phone when shown.
- Reconcile uses saved transactions and reads older messages only when its start date is earlier than the history already read.

### Which account

Digits in an alert may belong to the other person. Use `From` on outgoing alerts and `To` on incoming alerts as the owner's account. Card alerts show card digits, which differ from account digits.

An account linked alone to its chats takes all their transactions. If two accounts share a chat, each stores its own account and card endings, and an alert without a matching ending goes to review.

### Duplicates

- The same SMS is never counted twice, however often the app refreshes.
- The same transaction ID in linked chats counts once.
- An identical text from the same chat within an hour goes to review, because networks sometimes deliver one text twice.
- Different chats of one bank report different payments (confirmed by the owner). Equal amounts, in the same or different chats, are separate payments unless their transaction IDs match.

### Other currencies

If an alert's currency differs from the account's, convert it at the saved rate, keep the original amount, and mark it estimated.

## Balances

A linked account has a **known balance**: an amount at an exact time. Its balance is that amount plus and minus later transactions. Earlier alerts are saved as transactions but do not change the balance.

- Linking saves transactions from any date, or every message on the phone. Older ones can be added later without changing the balance.
- Linking asks for the real balance now, or the balance at the start date. A starting balance uses the Reconcile preview before it replaces anything.
- "Update balance" on a linked account sets a new known balance now.
- Past changes to a linked account go through Reconcile, not single-record editing.
- Each day with transactions gets one closing balance. Quiet days carry the last one forward.
- If the result falls below zero, keep the last valid balance and ask the owner to reconcile. An alert is probably missing.

Fees without an alert cannot be detected. Fees already in the alert amount need no extra step.

## Saved transactions

Save the date and time, direction, amount, currency, converted amount if any, type, account, merchant or person, card ending, bank transaction ID, and a fingerprint of the SMS. Do not save the full text.

Types are card purchase, online purchase, ATM withdrawal, transfer in, transfer out, refund, fee and other.

If money leaves one linked account and a matching amount reaches another within a day, suggest marking the pair as an own transfer. The owner can also mark one by hand. Own transfers still change balances but will not count as spending later.

Transactions use the app's existing storage, passphrase encryption and backups. A backup without a passphrase contains them in plain text, and the export screen says so. Older backups without transactions still restore.

## Reconcile

On a linked bank account, tap **Reconcile balance**.

1. Enter a past date and the balance then. Time is optional and defaults to the end of that day.
2. The app reads alerts from that moment to now.
3. It shows a preview:

```text
Reconcile · Example Bank

Balance on 1 Dec, 11:59 PM      100,000.00
Money in    2 transactions      +20,000.00
Money out   5 transactions      -35,000.00
Current balance                  85,000.00

2 messages need review
[See transactions]

Does this match your bank?
[Yes, update]   [No, enter real balance]
```

- Resolve messages needing review before confirming. Each transaction can be included or left out.
- **Yes** replaces every daily balance from that moment to today with the calculated ones. Earlier balances stay as they are.
- **No** asks for the real balance today, shows the difference, and saves it as a dated "Unlisted difference" once confirmed.
- The previous balances are kept, so the last reconcile can be undone from the account.
- Nothing changes before confirmation. Cancelling changes nothing.

Messages deleted from the phone cannot be found, and the preview says so.

## Refreshing

Opening the app, after unlocking if a passphrase is set, starts both checks. Returning to the app checks messages again, and prices if they are over 15 minutes old. A refresh button in the top header runs both at any time.

```text
Refreshing your balances
✓ Bank messages    3 new transactions
◌ Stock prices     Updating 4 of 6…
```

- Affected balances show an animated skeleton. Bank balances appear when messages finish; stock values and totals appear when prices finish.
- The pop-up does not block the app. It ends with a short result and closes itself.
- If prices fail, show the last saved values, labelled with their time.
- If SMS permission is off, say so with a button to fix it, and keep the last balances.
- Repeated taps do not start a second refresh.
- With reduced motion on, skeletons stay still.

## Constraints

- Android only, using the current app and one small native SMS reader.
- The app is installed from GitHub, so Android may need "Allow restricted settings" before SMS access works. The app explains this step.
- Play Protect may block SMS apps in some countries. Test this on the owner's phone before building the screens.
- Android 17 may delay messages it treats as OTPs by three hours. A late alert must still be counted on the next refresh.

## Order of work

1. A small signed test build that asks for SMS access and shows how linked messages would be read, without saving anything.
2. After it works on the owner's phone: reading rules, balances and transactions.
3. Linking, review and reconcile screens.
4. Refresh pop-up, skeletons and header button.

## Tests

Keep to a few key tests: the invented message formats including an OTP with an amount; repeated, overlapping and late reads; known balance and daily balances; reconcile, replace and undo; older backup restore. Linking, refreshing, reviewing and reconciling are checked by hand on an emulator with delivered SMS, because an Android test cannot place messages in the inbox.
