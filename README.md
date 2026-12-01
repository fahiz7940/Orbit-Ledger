# Orbit Ledger

Orbit Ledger tracks debts, daily expenses, and recurring Sodhi contributions on your phone.

## Install Orbit Ledger

- **Android**. [Download the signed APK](https://expo.dev/artifacts/eas/zYK465US-hfgBM_X8Bn41NHRJhSNK89ejWxIpFtPmTk.apk) on your phone. Open the download and tap **Install**. If Android prompts you, allow your browser to install this app. For updates, install over your existing copy to keep your ledger.
- **iPhone**. A public iPhone build is pending. The TestFlight invitation or App Store download will appear here when available.

Standalone builds starting with version 1.0.1 check for updates when you open or return to Orbit. When a newer build is available for your phone, tap **Get update**. Your ledger works offline.

## Run on a phone

1. Install Node.js 24 LTS and an Expo Go version supporting SDK 58 on your phone.
2. Clone or download this repository. Open a terminal in the Orbit folder containing package.json.
3. Run `npm ci`, then `npm start`.
4. Connect the phone and computer to the same Wi-Fi. Scan the terminal QR code with Expo Go on Android or Camera on iOS.

For a local native build, use `npx expo run:android` with the Android SDK installed, or `npx expo run:ios` on macOS with Xcode.

## Data

Amounts use integer paise. Due dates use the local calendar. The app saves to SQLite on the device. Android and iOS keep separate ledgers. Clearing app data or uninstalling can erase entries. Overdue amounts are displayed in the app.

## Checks

Run `node --test` for the ledger and release checks. Run `npx expo export --platform android` and `npx expo export --platform ios` to build the JavaScript bundles.

## Publish an update

1. Set the user-facing version in `app.json`. Build Android with `eas build -p android --profile preview` using the existing package and signing key. The preview profile increments the Android build number.
2. For public iPhone distribution, build with `eas build -p ios --profile production` and submit through App Store Connect. Use a public TestFlight invitation for beta releases or the App Store listing for a public launch.
3. Once a build is available for installation, update its platform entry in [releases.json](./releases.json) on `main` with its native version, build number, and HTTPS install URL. The Android URL can point to the signed Expo APK or an APK attached to this repository's GitHub Releases. For iOS, use the live TestFlight or App Store URL.
4. In the same commit, update the corresponding download link under **Install Orbit Ledger**. Devices read the catalog independently for each platform, so the Android and iPhone releases can ship on different dates.
