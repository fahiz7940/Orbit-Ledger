# Orbit Ledger

A local-first debt tracker for Android and iOS built with React Native and Expo. Each debt records the lender, original amount in INR, borrowing date, and due date. Open a debt to log a partial or full repayment. Outstanding balances update immediately and fully repaid debts appear under Settled.

## Run on a phone

1. Install Node.js 24 LTS and an Expo Go version supporting SDK 58 on your phone.
2. Extract the ZIP. Open a terminal in the Orbit folder containing package.json.
3. Run `npm ci`, then `npm start`.
4. Connect the phone and computer to the same Wi-Fi. Scan the terminal QR code with Expo Go on Android or Camera on iOS.

For a local native build, use `npx expo run:android` with the Android SDK installed, or `npx expo run:ios` on macOS with Xcode.

## Data

Amounts use integer paise. Due dates use the local calendar. The app saves to SQLite on the device. Android and iOS keep separate ledgers. Clearing app data or uninstalling can erase entries. Overdue amounts are displayed in the app.

## Checks

Run `node --test ledger.test.js` for ledger rules. Run `npx expo export --platform android` and `npx expo export --platform ios` to build the JavaScript bundles.
