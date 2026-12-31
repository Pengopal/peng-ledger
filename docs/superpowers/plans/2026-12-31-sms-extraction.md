# General SMS extraction and payment repair

Proposed 31 December 2026, based on Peng Ledger 1.5.0. Approved for version 1.6.0.

## What needs to change

- sms.js accepts codes supplied by the rates table, but uses a few English sentence patterns, two local aliases and a single number convention. It returns early for review cases, losing useful name evidence. The first matching name wins.
- bank.js skips known message fingerprints on refresh. It saves the extracted fields and fingerprint, without the message body. A regular refresh cannot repair old payments. bank-screens.jsx already rereads selected senders and matches fingerprints for Review.
- categories.js turns date-like names into Unknown shop. spending.js uses the underlying name for merchant grouping, family rules, transfers and refund matching. A display rename alone cannot reliably restore these relationships.

## 1. Lock down current behavior and reproduce failures

Keep existing tests. Add synthetic fixtures with expected individual fields, decision and reason. Three failures reproduced locally on 1.5.0 are the first acceptance cases.

| Example message (↵ marks a line break) | Current result | Required result |
| --- | --- | --- |
| Purchase ↵ Amount: 20 EUR ↵ At: 31/12/26 11:00 ↵ Merchant: Example Books | Timestamp as shop | Example Books |
| Paid EUR 1.234,56 to Example Books | 1.234, missing payee | 1234.56 EUR and Example Books |
| Paid USD 25 to Example Books on 12/30/26 | Missing payee | Example Books |

Add fixtures for incoming senders, outgoing recipients, multiline and reordered labels, international purchases, ambiguous symbols, zero and three decimal currencies, mixed scripts, refunds, fee lines, balances, shared bank senders, OTPs, declines, scheduled payments and ads. Use invented data in the public repository.

## 2. Extract independent fields on device

1. Keep the original message unchanged for fingerprinting. Make a working copy with normalized Unicode digits, punctuation, spacing, line boundaries and bidirectional controls. Retain the original name spelling.
2. Separate reusable field detection from language vocabulary and optional sender-specific hints. Start with English and Arabic labels, with Urdu fixtures and vocabulary for common payment terms. Add formats through data and tests. Unknown wording must be safe.
3. Identify candidate amounts, currencies, account suffixes, references, date/time spans, direction, event type and parties. Tag each amount as payment, billed amount, original foreign amount, balance, limit or fee where supported. Parse the entire numeric token, including decimal commas, grouping spaces, Indian grouping and Arabic separators. Reject partial parses. Use supported codes, localized aliases and symbols. Treat ambiguous symbols like $ or Rs as hints. Show account currency as a suggestion when uncertain. Never silently substitute a missing exchange rate.
4. Rank merchant, payee, beneficiary, remitter and sender labels according to direction and transaction type, then try contextual phrases. Distinguish the owner from the other party. Reject timestamps, masked accounts, reference-only fields, URLs and bank boilerplate. Keep legitimate names containing digits. Use conservative international name cleanup and keep regional suffix rules scoped. Preserve existing shop keys or offer an explicit mapping before changing them.
5. Return evidence and a reason per field. Keep the payment/ignore/review interface for existing callers. A clear completed payment may lack a name. A clear name cannot validate an uncertain payment. Preserve safe name candidates during manual review and remembered decisions. OTPs and unsuccessful alerts must never become payments through a learned rule.
6. Use the same extraction for account setup, refresh, Review and repair. Keep old sender links, duplicate checks, account routing and transaction IDs intact. For institutions using long numeric senders, offer explicit sender entry without enumerating personal messages.

## 3. Repair old payments without importing them again

Add **Expenses → Fix payment details** and a shortcut from an individual payment. Show unknown or suspicious names and uncategorized payments separately, with account and date filters. Deduplicate the queue by transaction. Include incoming transfers when finding missing people.

- Known name and missing category: offer category suggestions immediately, even without SMS access. For missing or invalid names, request access only when the user chooses to scan. Use only linked senders and the affected periods. Add an upper time bound and batch reads in Sms.java for large histories. Keep message bodies in memory only, out of logs, analytics and backups.
- Match the original sender, receipt time and unmodified body through bank.js fingerprint, checking the linked account, timestamp, available copy hash and reference for conflicts. Require a unique match. Never match automatically by amount or date alone. Skip manual entries, balance corrections, ignored and deleted records. Never call ingest or rebuild balances during repair.
- Show **Ready**, **Needs your review** and **Message unavailable**. A row shows the old name, proposed shop or person, evidence, suggested category and any effect on spending. Allow inspecting the original locally, choosing a different candidate, entering a name, skipping or applying selected fixes. If the SMS is gone, permission is denied, or the sender is unlinked, keep manual assignment available. Never group unrelated unknowns together.
- Permit bulk approval only for unambiguous matches with consistent payment fields and no sensitive classification change. Flag amount, currency, direction or type disagreements separately. No historical financial field changes in this workflow.
- Save accepted identities separately from display nicknames, keyed by transaction ID, with source, parser version and previous value for undo. Use one effective identity accessor for account screens, search, grouping, categories, refunds, subscriptions and transfer logic. Preserve the original extracted value. Extend backup validation and test restore. Recheck that records have not changed since preview. Apply as one local save and support undo without rolling back subsequent edits.

## 4. Categorize after identification

Resolve existing shop aliases and saved preferences first. Preserve explicit payment choices, splits, exclusions, one-time labels and user names. Suggest built-in categories only for unresolved items. Offer **Only this payment** or **All payments from this shop**, previewing the affected count and exceptions. For people, offer family, own transfer or a normal payment. Require confirmation for changes to transfer, family or refund treatment, including effects on other transactions. Show before/after live expense totals. Saved reports stay unchanged until explicitly updated.

For unfamiliar formats, let the user select the correct name from a message and optionally remember the field for that sender and layout. Learn the label and boundaries, never the example person's name as a constant. Preview other matches, permit deleting rules and fall back to review on layout changes.

## 5. Verification and rollout

- Run node --test and npm run build. Track exact field matches, missed names, false names, incorrect amounts and false imports by fixture group. Require zero false imports on negative fixtures and no silent partial amount parsing.
- Test a synthetic 1.5.0 ledger on Android with linked and shared senders, missing and repeated messages, revoked access, manual overrides and restored backups. Verify preview and cancellation make no writes, applying twice is idempotent, undo works, and transaction counts, IDs, amounts, balances, sync markers and saved reports remain unchanged.
- Deliver in order: parser and regression tests, opt-in repair and category preview, then reusable sender rules. Never run a historical rewrite during upgrade. Validate additional bank formats using redacted samples or private on-device previews. No recovery percentage can be promised without the original alerts.
