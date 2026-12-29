# SMS bank balances plan

**Spec:** `docs/superpowers/specs/2026-12-29-sms-balances-design.md`

**Settled by the phone test (Android 17):** installing over ADB works, SMS access can be allowed, and an installed copy accepts an update opened from Downloads. A fresh install of a downloaded APK is blocked by Play Protect. SMS access therefore ships inside Peng Ledger. The first version with SMS is installed over ADB.

**Execution:** native, in order, one commit per task.

## Data

- `item.sms = { from, ends, known: { at, amount }, since, mark, waiting, skipped, undo?, low? }`
- `d.tx = [{ id, item, at, dir, amount, cur, value, type, who, end, ref, est?, own?, off? }]`
- `d.smsRules = { [wording hash]: "in" | "out" | "ignore" }`

All three are optional, so older backups still restore.

## Tasks

- [x] **1. Reading and balances.** `sms.js` (parser), `bank.js` (pure: `ingest`, `rebuild`, `decide`, `reconcile`, `undoReconcile`, `pairs`), checks in `valid`. Tests in `sms.test.js` and `bank.test.js`.
- [x] **2. Screens.** `bank-screens.jsx`: link chats, review, transactions, reconcile. Entry points on the account screen. Updating a linked balance sets a new known balance.
- [x] **3. Refresh.** One refresh for messages and prices on opening, on return and from the header button, with a progress pop-up and skeletons.
- [x] **4. Check and package.** Emulator run with real SMS delivery, docs, version 1.2.0, signed APK.

## Review focus

- A late message inside the 24-hour overlap counts once.
- A message arriving while a reconcile preview is open is not lost on confirm.
- A calculated balance below zero never reaches storage.
- Two accounts sharing a chat never both count one alert.
- Undoing a reconcile keeps transactions that arrived after it.
