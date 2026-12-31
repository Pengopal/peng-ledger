<div align="center">

<img src="docs/images/ledger.svg" alt="Peng Ledger" width="320">

**Track your net worth, spending, investments and debts across currencies on Android. Your ledger stays on your phone.**

<sub><b>Built with</b></sub><br>
[![Android](https://img.shields.io/badge/Android-237349?logo=android&logoColor=white)](https://developer.android.com)
[![React](https://img.shields.io/badge/React-087ea4?logo=react&logoColor=white)](https://react.dev)
[![Capacitor](https://img.shields.io/badge/Capacitor-119eff?logo=capacitor&logoColor=white)](https://capacitorjs.com)
[![Vite](https://img.shields.io/badge/Vite-646cff?logo=vite&logoColor=white)](https://vite.dev)
[![Recharts](https://img.shields.io/badge/Recharts-6356ec)](https://recharts.org)

[**Download the Android APK**](https://github.com/Pengopal/peng-ledger/releases/latest) · [Release history](CHANGELOG.md) · [Security](SECURITY.md)

</div>

<p align="center">
  <img src="docs/images/overview.png" width="30%" alt="Net worth history and asset allocation">
  <img src="docs/images/expenses.png" width="30%" alt="Spending this month with a monthly chart and categories">
  <img src="docs/images/report.png" width="30%" alt="A saved report with one category left out of the total">
</p>

## The problem

Your savings might be in rupees, your stock portfolio in dollars and your credit card balance in euros. How much do you own after subtracting what you owe? Peng Ledger converts the balances into one display currency and shows how your net worth changes over time. It also sorts your bank and cash payments into categories, so you can see where the money went.

## Features

| Screen | What you can do |
| --- | --- |
| Home | See net worth, favorites, categories and currencies on one page. Choose what appears and in which order. |
| Activity | Search payments across accounts and cash by name, amount, date or category. Swipe a row or tap it for details. Hold an eligible payment to select several and choose a category. |
| Expenses | Swipe through months, or choose a year or any dates. See spending by category and by shop, for all accounts and cash or only some, and search every payment. |
| Subscriptions | Regular payments are found for you. Set each as monthly, every 3 months, yearly or any number of months. |
| Reports | Save a period as a report, untick categories or payments to leave them out, or share it as a PDF. |
| Portfolio | Find accounts, update dated balances and share counts, and compare investment values with average purchase costs. |
| Bank accounts | Link your bank's text alerts, review unclear ones, see transactions and reconcile from a known balance. |
| Markets | Recognize companies by logo, inspect price and volume charts, and set alerts. |
| Projections | Adjust savings, annual growth and the number of years to explore different scenarios. |
| Profile | Search currencies by name or code, change category colors, encrypt the ledger, import data or check for updates. |

## Install

Download the signed APK from [GitHub Releases](https://github.com/Pengopal/peng-ledger/releases/latest). Android 7 or newer and an up-to-date Android System WebView are required. Open the APK and confirm installation. Future releases appear inside the app.

Peng Ledger can read bank alerts, so it declares Android's SMS permission. In some countries Google Play Protect blocks a first install of any downloaded APK with that permission. Keep Play Protect on and install over ADB instead: `adb install Peng-Ledger-<version>.apk`. SMS access stays off until you link a chat and allow it.

## Getting started

1. Explore the fictional portfolio, then choose **Start fresh**. Tap the profile icon and choose **Display currency**. Search by name or code.
2. On **Home**, tap **Add → Account or asset** and choose an account type. Enter positive balances for debts. For investments, search by company or ticker, select the correct exchange and enter total units. The app verifies the listing online and fills in its price and currency. Average cost is optional under **More options**.
3. Tap a holding to update its balance, star it or review history. Each day stores one closing balance per item. Saving again on the same date replaces that balance.
4. Open **Markets** and tap a symbol. Switch between line and candlestick charts, select a range from one day to five years, or drag to inspect a price. MA shows 5-, 10- and 20-bar moving averages. Vol shows trading volume when available.
5. Open **Expenses** once a bank chat is linked. Payments get a category on their own. Tap any payment to change it, for every payment from that shop or only that one, or split it over several categories. Mark large one-time costs, and transfers to yourself or family, so they stay out of normal spending. After you lower a cash balance, you can split what you spent over several categories.
6. Under **Profile**, set a passphrase and save a backup somewhere safe before changing phones or clearing app data.

## Review bank alerts and repair old names

Open **Activity → Fix payment details**. Choose the account and dates, then tap **Scan original messages**. The app reads linked senders on this device and looks for the original message of each saved payment. It never imports extra payments during this scan. You can also open one payment and choose **Fix payment details**.

- Review the proposed shop or person and category. Preview how the changes affect spending before you apply them. Balances, original amounts and saved reports stay as they were. **Undo last repair** is available until you leave this screen or apply another repair.
- When a bank uses an unfamiliar labeled field, select it and enable **Remember** to reuse that field for matching layouts from that sender. Forget a field at the bottom of the repair screen.
- If a text is missing or permission is off, enter a name yourself. Unclear new messages appear separately under Activity. Verify the amount and currency before counting one.

The reader recognizes common English, Arabic and Urdu patterns. Coverage varies by sender. Currency symbols and number formats can be ambiguous. Check the source message before accepting a suggestion. The ledger stores extracted information and learned field labels locally. SMS bodies are never included in the backup.

Choose **Dark**, **Light** or **Follow system** under **Profile → Appearance**. The **Hide balances** switch is also in Profile.

## Transfer a portfolio

Tap **Profile → Import from Sumio or CSV** and select **Sumio JSON** for a version 1 export. Review each native balance, the record count and any warnings. Replace samples, merge new IDs into an existing ledger, or explicitly replace the ledger. Keep the original file and export a backup before replacing personal data.

The importer reads local dates using the phone's time zone. It keeps archived accounts separate and carries over item and category favorites. Supported US listings use automatic prices. Unrecognized exchange symbols remain unlinked. Where Sumio supplies units without historical prices, earlier values use the exported price until historical quotes are available. Display totals can differ with market prices and FX. Sumio account settings, watchlists and custom indicators are excluded.

Use **Peng Ledger CSV** for a history export from this app. Use **Restore backup** for a full Peng Ledger JSON backup, including encrypted files.

## Data and limitations

- Selected company and cryptocurrency marks come from [Simple Icons](https://simpleicons.org/) and are bundled locally. Other listings use ticker initials. Trademarks belong to their respective owners.

- No account, analytics or finance server. The Android WebView stores the ledger on the phone. Uninstalling or clearing storage deletes it. No automatic cloud sync. JSON backups include cached quotes. Optional passphrase protection uses PBKDF2 and AES-GCM. There is no passphrase recovery. CSV exports are plaintext. Shared files can remain in the app cache.
- The device contacts GitHub for updates. Yahoo Finance receives search terms and symbols. Balances and quantities stay local. This unofficial endpoint can be delayed, blocked or unavailable. Saved balances and cached quotes work offline. Metal futures track contracts rather than physical bullion.
- SMS updates are optional. The app lists business senders, then reads only the chats you link, on the device. It saves the date, amount, type, merchant and card ending of each payment, not the message text. Banks may not text about every fee, so reconcile now and then. Plain JSON backups include these transactions.
- Expense totals are worked out on the phone from your saved transactions, using the latest exchange rates. Categories come from shop names, so check the ones the app isn't sure about. A shared PDF is not encrypted.
- Quotes refresh at launch and every 15 minutes while open. Alerts are evaluated at refresh time. No background trading or always-on alert service. The sample ledger uses simulated balances.
- [ExchangeRate-API](https://www.exchangerate-api.com) provides daily rates. Conversion uses the last available rates for all dates. Historical charts combine saved balances with available daily prices. Changes include deposits and withdrawals. Gains use supplied average costs and exclude realized trades, fees, tax and dividends. Projections are hypothetical.
- This is an independent app. The feature survey used [Sumio on Google Play](https://play.google.com/store/apps/details?id=com.fiduciaryapps.sumio) and [Sumio's website](https://www.sumio.app/). No third-party portfolio AI or cloud account is integrated.

## Architecture

```mermaid
flowchart LR
    App[Android app] <--> Storage[(Local ledger)]
    App -->|Ticker symbols| Yahoo[Yahoo Finance]
    App -->|Daily USD rates| FX[ExchangeRate-API]
    App -->|Update check| GH[GitHub Releases]
    GH -->|Signed APK| Installer[Android installer]
```

## Android development

Use Node 24+, JDK 21 and Android SDK 36. Run `npm ci`, `npm test` and `npm run android` for a debug APK. The Android UI uses React, Recharts and Capacitor with native HTTP, notifications, file sharing and a Java installer. Debug packages have a separate application ID and cannot self-update.

## Releases

The permanent ID is `com.pengopal.ledger`. Keep the same signing certificate for every release. On the original Windows signing machine, run `.\release.ps1` in PowerShell to build locally. Signing material is stored under `~/.peng-ledger`, outside the checkout. The password file is protected by Windows DPAPI and bound to that user profile. Keep a secure independent backup of the key and password. Never regenerate the published identity.

1. Update the semantic version and increase versionCode in package.json, update the lockfile and changelog, then merge tested changes into main.
2. Tag the commit with the matching version, for example `git tag v1.0.1`, and push the tag to origin.
3. GitHub Actions checks tests, builds Android, signs using LEDGER_KEY_BASE64 and LEDGER_PASSWORD, verifies the APK and publishes the APK and SHA-256 checksum.
4. The release app checks the latest stable GitHub release on launch and from Settings. The user starts the download. The installer verifies the digest, package ID, version and certificate, then opens Android's confirmation screen. If Android requests permission to install from this source, grant it and tap Update again.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for setup, tests and pull requests. Use [issues](https://github.com/Pengopal/peng-ledger/issues/new/choose) for bugs and feature requests. Report vulnerabilities [privately](SECURITY.md).

## Licence

Copyright © 2026 Pengopal Technologies. See the [MIT licence](LICENSE).

