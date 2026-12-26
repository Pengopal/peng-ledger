# Contributing to Peng Ledger

Start from main and open a pull request from a short-lived branch. Include a description, tests and screenshots for visual changes. Use the sample portfolio in screenshots.

- Run `npm ci`, `npm test`, then `npm run android` with Node 24+, JDK 21 and Android SDK 36.
- With an emulator running, run `./gradlew :app:connectedDebugAndroidTest` from the android directory.
- Portfolio math lives in ledger.js, market and storage integrations in services.js, and the Android installer under android/app/src/main/java.
- Keep balances and quantities on the device. Do not include credentials or personal exports in fixtures.
- Keep branches current with main, resolve review conversations and use squash merges. The required checks are test and android-e2e.

See [SECURITY.md](SECURITY.md) for private reports.
