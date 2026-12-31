# Native Packaging Guide (Android `.apk` & Windows `.exe`)

BYD runs as a single React + TypeScript codebase across:
1. **Web / Offline PWA** — built directly with `npm run build` (`vite-plugin-pwa` generates the service worker & web app manifest automatically).
2. **Android Native App** — packaged with **Capacitor** using `/capacitor.config.ts` and the Kotlin templates in `/native/android/`.
3. **Windows Desktop App** — packaged with **Electron** using `/electron/main.cjs`, `/electron/preload.cjs`, and `/electron-builder.json`.

All platforms share the same Firebase Firestore database (`block-your-dopamine-testing`), offline write queue, and strict DEPEX Mode locks.

---

## 1. Android APK (Capacitor)

Run these commands on your local machine (with Node.js 20+, Java 17, and Android Studio installed):

```bash
npm install
npm run build

# Add Capacitor packages & Android project
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap add android
npx cap sync android
```

### Wire Native Strict Blocking Templates
1. Copy the three files from `/native/android/` into:
   `android/app/src/main/java/com/byd/blockyourdopamine/`
   - `BYDBlockerPlugin.kt`
   - `BYDBlockerAccessibilityService.kt`
   - `BYDLocalVpnService.kt`
2. Register `BYDBlockerPlugin` in `MainActivity.kt`:
   ```kotlin
   import android.os.Bundle
   import com.getcapacitor.BridgeActivity

   class MainActivity : BridgeActivity() {
       override fun onCreate(savedInstanceState: Bundle?) {
           registerPlugin(BYDBlockerPlugin::class.java)
           super.onCreate(savedInstanceState)
       }
   }
   ```
3. Declare the permissions and services in `android/app/src/main/AndroidManifest.xml`:
   - `PACKAGE_USAGE_STATS` (Usage Access)
   - `SYSTEM_ALERT_WINDOW` (Display over other apps)
   - `FOREGROUND_SERVICE` & `FOREGROUND_SERVICE_SPECIAL_USE`
   - `BYDBlockerAccessibilityService` (`BIND_ACCESSIBILITY_SERVICE`)
   - `BYDLocalVpnService` (`BIND_VPN_SERVICE`)
   - `BYDDeviceAdminReceiver` (`BIND_DEVICE_ADMIN`)
4. Open in Android Studio to sign and build your APK/AAB:
   ```bash
   npx cap open android
   ```
   > **Note**: Inside the app's **Apps & Protection Hub → Android App**, users must manually grant Usage Access, Accessibility, Overlay, Local VPN, and optional Device Admin permissions in Android settings.

---

## 2. Windows `.exe` Installer (Electron)

Run these commands on a Windows PC (or via GitHub Actions `windows-latest`):

```bash
npm install
npm run build

# Install desktop packaging tools locally (kept out of web bundle)
npm install -D electron electron-builder

# Test locally (run terminal as Administrator to test hosts-file blocking)
npx electron electron/main.cjs

# Build Windows NSIS installer (.exe) into release/
npx electron-builder --config electron-builder.json --win
```

### What `electron/main.cjs` Enforces
- **App blocking**: Monitors running processes every 4s with `tasklist` and terminates blocked `.exe` targets via `taskkill /IM <exe> /F`.
- **Website blocking**: Writes `# BYD-START` / `# BYD-END` rules into `C:\Windows\System32\drivers\etc\hosts` and flushes DNS automatically when rules change or expire.
- **Offline persistence**: Caches rules in `%APPDATA%/BYD/byd-offline-rules.json` so protection keeps working without internet.
- **Anti-bypass**: Blocks tray quit and window close while a strict DEPEX Mode lock is active.

---

## 3. Recommended GitHub Actions CI
- Build Android APK on `ubuntu-latest` with Java 17 + `actions/setup-node` + `./gradlew assembleRelease`.
- Build Windows `.exe` on `windows-latest` with `npx electron-builder --config electron-builder.json --win`.
- Upload both signed artifacts as GitHub Release downloads and link them from the **Apps & Protection Hub** modal.
