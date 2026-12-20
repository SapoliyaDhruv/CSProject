# iOS & Cross-Platform Mobile Testing Reference

## Table of Contents
1. [iOS Simulator (`xcrun simctl`) & XCUITest](#ios-simulator-xcrun-simctl--xcuitest)
2. [Maestro (Cross-Platform E2E YAML Flows)](#maestro-cross-platform-e2e-yaml-flows)
3. [Flutter Testing](#flutter-testing)
4. [React Native / Detox](#react-native--detox)
5. [Appium (WebDriver Mobile)](#appium-webdriver-mobile)

---

## iOS Simulator (`xcrun simctl`) & XCUITest

### Manage iOS Simulators (macOS)
```bash
# List available simulators
xcrun simctl list devices available

# Boot a simulator and install/launch an .app bundle
xcrun simctl boot "iPhone 16"
xcrun simctl install booted build/Build/Products/Debug-iphonesimulator/MyApp.app
xcrun simctl launch booted com.example.myapp

# Capture screenshot & inspect logs
xcrun simctl io booted screenshot /tmp/ios_screen.png
xcrun simctl spawn booted log show --predicate 'process == "MyApp"' --last 2m

# Permissions & deep links
xcrun simctl privacy booted grant notifications com.example.myapp
xcrun simctl openurl booted "myapp://track/123"
```

### Run XCUITest / XCTest Suites
```bash
xcodebuild test \
  -scheme MyApp \
  -destination 'platform=iOS Simulator,name=iPhone 16' \
  -resultBundlePath /tmp/TestResults.xcresult
```

---

## Maestro (Cross-Platform E2E YAML Flows)

Maestro runs declarative UI flows against both Android (`adb`) and iOS (`simctl`/idb) using accessibility labels and visible text without recompiling the app.

```yaml
# flow_smoke.yaml
appId: com.example.myapp
---
- launchApp
- assertVisible: "Home"
- tapOn: "Search"
- inputText: "Arijit Singh"
- assertVisible: "Top result"
- tapOn:
    index: 0
    text: "Play"
```

Run a flow:
```bash
maestro test flow_smoke.yaml
```

**Why prefer Maestro for quick E2E suites:** Built-in flakiness tolerance (auto-waits for UI animations and rendering) and single-file portability across Android & iOS.

---

## Flutter Testing

```bash
# Fast widget & unit tests
flutter test

# Specific test file
flutter test test/player_widget_test.dart

# On-device / emulator integration test
flutter test integration_test/app_test.dart -d <device_id>
```

Find device IDs with `flutter devices`.

---

## React Native / Detox

```bash
# Unit / Jest component tests
npx jest

# Detox E2E (build then run on emulator/simulator)
npx detox build --configuration android.emu.debug
npx detox test --configuration android.emu.debug
```

For Metro bundler setups, ensure Metro is running on port `8081` (or run `adb reverse tcp:8081 tcp:8081` on Android physical devices).

---

## Appium (WebDriver Mobile)

Use Appium when the project already uses Selenium/WebDriver or requires cross-app native+webview context switching (`driver.switch_to.context("WEBVIEW_...")`).

Always inspect the page source first (`driver.page_source`) or use `scripts/android_driver.py inspect` to discover stable `accessibility id` / `resource-id` selectors rather than brittle XPath hierarchies.
