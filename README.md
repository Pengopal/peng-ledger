<div align="center">

<img src="docs/images/ledger.svg" alt="Peng Ledger" width="320">

**Track your net worth, investments and debts across currencies on Android. Your ledger stays on your phone.**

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
  <img src="docs/images/portfolio.png" width="30%" alt="Balances and investments in a sample portfolio">
  <img src="docs/images/markets.png" width="30%" alt="Watchlist with market prices and sparklines">
</p>

## The problem

Your savings might be in rupees, your stock portfolio in dollars and your credit card balance in euros. How much do you own after subtracting what you owe? Peng Ledger converts the balances into one display currency and shows how your net worth changes over time.

## Features

| Screen | What you can do |
| --- | --- |
| Overview | Explore the net worth chart, compare asset categories or currencies, pin balances and build custom totals. |
| Portfolio | Find accounts, update dated balances and share counts, and compare investment values with average purchase costs. |
| Markets | Watch symbols, check the latest quote time and set price alerts. |
| Projections | Adjust savings, annual growth and the number of years to explore different scenarios. |
| Settings | Change currency, customize category colors, encrypt the ledger, transfer backups or check for updates. |

## Install

Download the signed APK from [GitHub Releases](https://github.com/Pengopal/peng-ledger/releases/latest). Android 7 or newer and an up-to-date Android System WebView are required. Open the APK and confirm installation. Future releases appear inside the app.

## Getting started

1. Explore the fictional portfolio, then choose **Start fresh**. Pick your display currency at the top.
2. Use **+** to record an asset, investment or debt. Enter positive balances for debts. For investments, use a Yahoo Finance symbol and your total units. Average unit cost is optional and must use the instrument's trading currency.
3. Tap a holding to update its balance, star it or review history. Each day stores one closing balance per item. Saving again on the same date replaces that balance.
4. Open **Markets** to watch a symbol or set a one-time threshold. Check the timestamp on the quote detail screen.
5. Under **Settings**, set a passphrase and save a backup somewhere safe before changing phones or clearing app data.

## Data and limitations

- No account, analytics or finance server. The Android WebView stores the ledger on the phone. Uninstalling or clearing storage deletes it. No automatic cloud sync. JSON backups include cached quotes. Optional passphrase protection uses PBKDF2 and AES-GCM. There is no passphrase recovery. CSV exports are plaintext. Shared files can remain in the app cache.
- The device contacts GitHub for updates. Automatic market requests send symbols to Yahoo Finance, never balances or quantities. This unofficial endpoint can be delayed, blocked or unavailable. Manual prices and cached quotes work offline. Futures tickers such as GC=F represent futures quotes, not physical bullion valuations.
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

