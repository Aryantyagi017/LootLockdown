# Loot Lockdown v0.3.2 Android beta — Windows setup

This is a repository-relative update for the v0.3.1 CrazyGames-integration backend.
It adds a standalone Capacitor 8 mobile project in mobile/, with local JS/canvas
assets, existing gameplay, mobile controls, career, and offline CPU simulation.
It does **not** overwrite the hosted web frontend, remove CrazyGames support,
include ads, or contain a compiled APK.

## 1. Prepare and deploy the multiplayer backend
- Open the existing Git repository, back up or commit any pending changes.
- Extract the ZIP into the repo root (contains server/, web/, package.json).
- Run `npm test` in the repo root (25 tests expected). If the Windows test glob
  still fails, `npm pkg set "scripts.test=node --test"`.
- Commit and push the update. Wait for the new Render deployment.
- Verify https://lootlockdown.onrender.com/api/health returns version 0.3.2.
- CORS allows the exact Capacitor Android origin https://localhost as well as
  the previously approved CrazyGames origins. No cross-origin cookies or
  credentials are used; this is not authentication.

## 2. Android tools
- Node.js 22+ (Node 24 LTS recommended): https://nodejs.org/
- Android Studio 2025.2.1 or newer. Finish Standard setup; SDK Manager:
  install Android 16 (API 36), Android SDK Platform-Tools, Android SDK
  Build-Tools, and Android Emulator. Install an x86_64 API 36 phone image
  in Device Manager, e.g. Pixel 6 or Pixel 7. Android Studio's bundled
  JDK is adequate; avoid pointing Gradle at an arbitrary system JDK.
- See https://capacitorjs.com/docs/v8/getting-started/environment-setup

## 3. Generate native Android project
In PowerShell from the root:
```powershell
cd mobile
npm install
npm run android:prepare
npm run android:open
```
The prepare command creates android/ via Capacitor CLI if needed, configures
the generated manifest for landscape phones and no cleartext, sets an original
launcher icon and versionCode 4/versionName 0.3.2, then syncs local web assets.
First setup downloads dependencies from npm and Gradle, so internet is needed.
If an SDK/Gradle error occurs, share its full error. Do not delete or recreate
a generated project with modifications without a backup. Rerunning
android:prepare is intended to be safe with this generated template.

Android developer ID chosen provisionally: com.aryantyagi017.lootlockdown.
Confirm before a signed Play Console release — changing the ID after publishing
creates a different app. Large-screen Android versions can ignore orientation
locks, so test responsive layout.

## 4. First app test
- Let Android Studio finish Gradle sync. Use Device Manager to create or select
  an Android virtual phone. Click Run with the app module and virtual device.
- The home menu must appear with no connection to Render needed.
- Turn off emulator network and start a CPU heist. Play through, use
  actions, check results, XP, replay. Exit and restart app; profile persists.
- Re-enable network, open a private room on the emulator, join from the
  hosted game in Chrome or an iPhone on another network. Verify both players
  see actions, loot and match results. Render free tier can take a minute to
  wake up; allow that for the first room connection.
- Test multitouch on a physical Android phone before release. Mouse input in
  the emulator cannot fully replace a real two-thumb test. Rotate/resume,
  verify no stuck controls, no menu clipping or unintended exits.

For a debug APK after Gradle sync, in PowerShell from the mobile directory:
```powershell
cd android
.\gradlew.bat assembleDebug
```
Expected APK: mobile/android/app/build/outputs/apk/debug/app-debug.apk
A successful command is required before claiming the APK was built.
Never upload this debug APK to the Play Store. A release AAB, signing,
closed device testing and valid AdMob integration come later.

## Known limitations
The core browser simulation/API and generator helper were tested in Node (25
tests pass). Actual dependency installation, Android Gradle compilation,
WebView layout, native networking, emulator and device tests are not verified
in the source preparation environment. App progress is local to the app,
not automatically synced with browser or CrazyGames career. No production
account database, ads, purchases, analytics, or guaranteed monetization.
