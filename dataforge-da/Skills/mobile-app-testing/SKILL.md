---
name: mobile-app-testing
description: Toolkit for testing, automating, and debugging Android and iOS mobile apps across unit tests, UI/accessibility automation, emulators/simulators, and physical devices. Use whenever the user asks to test a mobile app or APK/IPA, inspect mobile UI or screenshots on a phone or emulator, drive ADB / UIAutomator / Maestro / Appium / Espresso / Compose UI / XCUITest flows, capture logcat/crash logs/ANRs, verify background playback/notifications/permissions/battery, or debug mobile regressions—even if they don't ask for a formal test suite.
---

# Mobile App Testing

Verify mobile apps systematically from fast local tests up to real device/emulator interaction, UI inspection, and system diagnostics.

**Helper Scripts Available**:
- `scripts/android_driver.py` — Black-box ADB + UIAutomator driver (`devices`, `inspect`, `screenshot`, `tap`, `type`, `swipe`, `key`, `launch`, `install`, `wait-for`, `logcat`, `media`)
- `scripts/with_emulator.py` — Manages Android emulator boot, optional APK install/launch, test execution, and clean shutdown

**Always run scripts with `--help` first** to inspect exact flags before calling them. Use them as black-box tools rather than reading or rewriting boilerplate XML/ADB parsing inline.

---

## Decision Tree: Choosing Your Approach

```
What are you verifying?
├─ Pure business logic, parsers, ViewModels, or matching rules?
│   └─ Run fast local tests first (no device needed):
│       • Android/Kotlin: ./gradlew testDebugUnitTest (or .\gradlew.bat on Windows)
│       • Flutter: flutter test
│       • React Native: npx jest
│
├─ Layout, navigation, playback, notifications, or native integration?
│   ├─ Is the project Android?
│   │   ├─ Has Espresso / Compose UI tests? → ./gradlew connectedDebugAndroidTest
│   │   └─ Exploratory / smoke / E2E UI check?
│   │       ├─ Device or emulator already online? → Use scripts/android_driver.py
│   │       └─ No device online? → Wrap run with scripts/with_emulator.py
│   │
│   ├─ Is the project iOS (macOS)?
│   │   └─ Use xcrun simctl + xcodebuild test (see references/ios-and-cross-platform.md)
│   │
│   └─ Cross-platform E2E suite requested (Maestro / Detox / Appium)?
│       └─ See references/ios-and-cross-platform.md
│
└─ Diagnosing a crash, freeze (ANR), background kill, or battery drain?
    └─ Clear logcat → Reproduce flow → Capture logcat/dumpsys & screenshots (see references/android.md)
```

---

## Core Workflow: Reconnaissance-Then-Action

Guessing touch coordinates or tapping blindly fails across screen densities and dynamic layouts. Always inspect the rendered hierarchy first so every action targets real accessibility labels, resource IDs, or verified bounds:

1. **Confirm target & prepare clean logs**:
   ```bash
   python scripts/android_driver.py devices
   python scripts/android_driver.py logcat --clear
   ```

2. **Install / launch (if testing a fresh APK or cold start)**:
   ```bash
   python scripts/android_driver.py install path/to/app-debug.apk --grant-all
   python scripts/android_driver.py launch com.example.app
   python scripts/android_driver.py wait-for --text "Home" --timeout 15
   ```

3. **Inspect rendered UI + capture visual baseline**:
   ```bash
   python scripts/android_driver.py inspect --clickable-only
   python scripts/android_driver.py screenshot screen_before.png
   ```
   Read the screenshot image when checking visual overlap, clipped text, dark-box artifacts, or layout issues that accessibility XML alone cannot reveal.

4. **Drive the flow step-by-step using discovered selectors**:
   ```bash
   python scripts/android_driver.py tap --desc "Search"
   python scripts/android_driver.py wait-for --id "search_input"
   python scripts/android_driver.py type "Arijit Singh"
   python scripts/android_driver.py key KEYCODE_ENTER
   python scripts/android_driver.py wait-for --text "Songs" --timeout 10
   ```

5. **Verify side effects beyond the pixels**:
   - **Media / Audio apps**: Check Android's native `MediaSession` (`python scripts/android_driver.py media`) across two checkpoints a few seconds apart to prove audio actually progresses rather than stalling at `0ms` or pausing immediately.
   - **Errors / Crashes**: Pull `logcat` errors after the run (`python scripts/android_driver.py logcat --package com.example.app --level E --lines 150`).
   - **Visual regressions**: Capture `screenshot screen_after.png` and inspect it directly.

---

## Using `with_emulator.py` for Automated Runs

When automating CI or running against a cold environment without an already-booted phone/emulator, let `with_emulator.py` handle boot detection, APK installation, and cleanup:

```bash
python scripts/with_emulator.py \
  --avd Pixel_8_API_34 \
  --headless \
  --apk app/build/outputs/apk/debug/app-debug.apk \
  --grant-all \
  --package com.example.app \
  -- python your_e2e_check.py
```

If a physical phone or emulator is already connected (`adb devices`), `with_emulator.py` reuses it automatically and leaves it running when finished.

---

## Common Pitfalls

- **Tapping by hardcoded `(x, y)` coordinates** breaks across screen sizes and keyboard/navigation-bar insets. Prefer `--text`, `--desc`, or `--id`, falling back to `--xy` only when a custom view/canvas omits accessibility nodes.
- **Inspecting UI immediately after launch or tap** reads an incomplete transition tree. Always wait with `wait-for` before calling `inspect` or `tap`.
- **Treating "UI shows Playing" as proof of audio playback** hides real failures (stream stalls, audio-focus loss, DRM/origin blocks). Always cross-check `android_driver.py media` (`PlaybackState` and advancing `positionMs`) plus `logcat`.
- **Leaving background WakeLocks unverified**: If testing a media or tracking app, pause the action, wait/lock the screen, and confirm foreground service / wake lock behavior (see `references/android.md`).
- **Ignoring animations in Compose/Espresso tests**: System transition animations cause flaky timing failures; disable animation scales via `adb shell settings` before running instrumentation suites.

---

## Reference Files

Load the relevant reference file when diving deeper into platform-specific checks:

- **[references/android.md](references/android.md)** — Gradle unit & instrumentation test commands, ADB crash/ANR triage, `MediaSession` & battery/WakeLock verification, runtime permission toggles, deep links, process-death testing, and Capacitor/WebView debugging.
- **[references/ios-and-cross-platform.md](references/ios-and-cross-platform.md)** — `xcrun simctl` & `xcodebuild test`, Maestro cross-platform YAML flows, Flutter tests, React Native / Detox, and Appium selector guidance.
