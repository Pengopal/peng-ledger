# Peng Ledger 1.6 mobile review and proposed scope

Revised layout approved for version 1.6.0. These observations come from the 1.5.0 source and the repository's example screens. Older screenshots show different navigation, so the current source takes precedence. No usability study or device performance measurements have been run for this proposal.

## Revised Home and navigation

Use four destinations in this order across all designs — Home, Markets, Expenses, Activity. No Accounts tab or center button. A prominent Add button in the Home header opens quick entry. Keep account access through categories and Home shortcuts. Activity owns the transaction feed and payment review. Omit recent activity and separate investment or cash summary tiles from Home.

Keep the expanded, full-width favorite cards with large totals, changes, item counts and segmented allocation bars. Retain custom ordering, visibility, individual favorites, category colors and section settings. Offer Edit Home once on Home, reachable even with favorites hidden. Remove Edit Home from category details and retain category-specific Add. Offer system, light and dark appearance. Check both themes with large balances and long labels.

## Selected Home layout and revised palette

Keep the A layout, including its full-width net worth chart and large category cards. Use the current app's near-black background (#050507), charcoal cards (#1c1c20), blue actions and purple net worth chart. Use neutral light surfaces with darker text and accents for light mode. Arrange the Home header actions as Refresh, Add, Profile. Omit the eye icon from the header. Propose retaining balance hiding under Profile.

Keep the existing Expenses layout with Month / Year / Dates, period picker, account filter, total and comparison, horizontally scrolling month bars, pending review, subscriptions, reports, search and ranked categories. Preserve tap selection and the period picker. Avoid replacing the multi-month comparison with a single-period trend.

## Screen review and proposed changes

| Area | Current friction | Proposed behavior |
| --- | --- | --- |
| Startup and lock | Demo, setup and import actions compete with account tracking. | Keep the demo clearly identified. Offer start empty and restore at setup, explain local storage, keep unlock focused, mask sensitive content on resume until unlocked. |
| Home | Favorites and all categories can repeat balances. Markets, portfolio and projections live below long lists. | Net worth with selected range and currency, expanded favorites and customizable shortcuts. Keep Edit and drag handles. Show last successful refresh and stale sources. |
| Navigation | Page changes scroll to the top. Back and Cancel in nested flows have different effects. | Store position, filters, search and chart range per destination. Back closes one layer, tapping the active tab returns to top. Confirm loss of unsaved work. Keep the system edge gesture free. |
| Add and edit | Global Add starts with asset or debt even for a daily payment. | Thumb-reachable sheet for payment, cash update, transfer and account or asset. Prefill the current account, expose currency, date and direction, then advanced options. A transfer needs an explicit source and destination and duplicate checks against linked alerts. |
| Accounts and cash | Reconciliation, manual entries and review sit in separate flows. | Keep original and converted values legible, show linked status, quick payment and balance actions. Explain impact of backdating, show remaining cash split and prevent accidental over-allocation. Retain balance preview and delete confirmation. |
| Activity and payment detail | Search is inside Expenses. Checking another bank can mean restarting navigation. | Unified chronological list with merchant, person, amount, account, date and category filters. Keep pending messages separate from posted payments. Use one detail screen for identity, nickname, category, split, inclusion and source. |
| SMS repair | Unknown names and missing categories have separate causes. | Follow the SMS extraction plan. Open Review from Activity, Expenses or a transaction. Show name matches, manual decisions and unavailable texts separately. Check names before grouping categories. Preserve per-payment exceptions. Keep SMS bodies on device and hidden until requested. |
| Expenses | Period, account selection and shortcuts occupy much of the first screen. | Retain the current period and account controls, total, comparison and swipeable monthly bars. Keep an obvious route to shops, search, subscriptions and reports, with visible active exclusions. |
| Reports and subscriptions | Long lists push totals and controls out of view. | Sticky filtered total and exclusion count, reset and share actions, clear snapshot date and refresh confirmation. Separate upcoming renewals from history. Show actual charge, frequency, next date and monthly equivalent. |
| Markets and investments | Chart captures touch immediately. Several indicators and small labels compete for space. | Keep vertical scrolling available. Scrub horizontally after direction is clear, long-press for a crosshair. Keep candlesticks, volume and averages under chart tools. Show price freshness, currency and fallback status. |
| Projections and custom indicators | Tools can be far down Home. | Keep configurable shortcuts. Update the projected figure with inputs, label assumptions, and preview which accounts contribute to a custom total. |
| Profile, currency, backups, updates | Long settings page groups data management with preferences. | Separate appearance and currency, linked senders and learned fields, privacy, backup and restore, imports and app updates. Keep search, import previews, update progress and explicit warnings for destructive choices. |

## Motion, gestures and accessibility

- Let monthly bars scroll horizontally and snap. A tap selects a bar. Keep a direct month picker. Swipe years only on deliberate horizontal movement. Avoid global page swipes.
- Swipe a payment row a short distance to reveal Category or Details. A normal tap exposes the same controls. No destructive gesture, automatic approval or silent exclusion.
- Pull down at the top to refresh, keep a visible refresh action and avoid duplicate requests. Drag a sheet down to dismiss from its handle, preserving dirty forms. Long-press a row to select multiple payments for preview.
- Use short 160–240 ms transitions, preserve orientation between list and detail and respect reduced motion. Animate transforms and opacity. Check performance on long histories before adding effects.
- Target 48 dp interactive areas, readable secondary labels, visible focus, screen reader names, textual chart summaries and non-color status cues. Allow large text, safe areas, keyboards, long international names and right-to-left content. Hide balances across charts, review and reports consistently.

## Build and release after approval

1. Establish type, spacing, icons, surfaces, navigation state and shared sheets. Apply them to Home, Accounts, Activity and Add.
2. Implement the approved on-device extractor and historical repair with preview, undo and sender rules. Integrate the review queue and transaction editing.
3. Finish Expenses, reports, subscriptions, markets, profile, setup, data tools and interaction polish.
4. Run parser, ledger, restore and UI tests with fictional data. Check compact and large Android layouts, large type, reduced motion, offline, denied SMS access, keyboard, swipe conflicts, long lists and an upgrade from 1.5.0. Verify that names, splits, hidden items and balances survive.
5. Use GitHub CLI for the existing pull request and signed release workflow. Verify the published APK version, package, digest and signing certificate before recommending installation.
