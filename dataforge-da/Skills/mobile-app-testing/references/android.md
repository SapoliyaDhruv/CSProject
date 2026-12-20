# Android Testing & Diagnostics Reference

## Table of Contents
1. [Gradle Unit & Instrumentation Tests](#gradle-unit--instrumentation-tests)
2. [ADB Diagnostics: Crashes, ANRs & Permissions](#adb-diagnostics-crashes-anrs--permissions)
3. [Background Playback, MediaSession & Battery Checks](#background-playback-mediasession--battery-checks)
4. [Deep Links, Lifecycle & Network Conditions](#deep-links-lifecycle--network-conditions)
5. [Hybrid / WebView Apps (Capacitor / Cordova)](#hybrid--webview-apps-capacitor--cordova)

---

## Gradle Unit & Instrumentation Tests

Run fast JVM unit tests before touching a device whenever logic is pure Kotlin/Java:

```bash
# Linux / macOS
./gradlew testDebugUnitTest

# Windows PowerShell
.\gradlew.bat testDebugUnitTest
```

Run a single test class or method to avoid waiting for the full suite:

```bash
./gradlew :app:testDebugUnitTest --tests "com.example.PlayerViewModelTest"
./gradlew :innertube:test --tests "*MatchParityTest"
```

Run instrumented tests (Compose UI tests / Espresso) on a connected device or emulator:

```bash
./gradlew connectedDebugAndroidTest
```

**Flakiness tip for Espresso / Compose UI tests**: Disable system animations on the test device so transitions never cause idle-timeout flakes:

```bash
adb shell settings put global window_animation_scale 0
adb shell settings put global transition_animation_scale 0
adb shell settings put global animator_duration_scale 0
```

---

## ADB Diagnostics: Crashes, ANRs & Permissions

### Capture crashes immediately after reproduction
```bash
# Fatal exceptions & native crashes only
adb logcat -b crash -d

# Full error log filtered to the app's PID
PID=$(adb shell pidof -s com.example.app)
adb logcat -d --pid=$PID *:E
```

On Windows PowerShell:
```powershell
$pid_val = (adb shell pidof -s com.example.app).Trim()
adb logcat -d --pid=$pid_val *:E
```

### Check for ANRs (Application Not Responding)
```bash
adb shell ls -lt /data/anr/
adb logcat -d | Select-String "ANR in"   # PowerShell (or grep "ANR in")
```

### Test runtime permission grants and denials
```bash
# Grant or revoke runtime permissions without manual dialogs
adb shell pm grant com.example.app android.permission.POST_NOTIFICATIONS
adb shell pm revoke com.example.app android.permission.POST_NOTIFICATIONS

# Reset all permissions to fresh-install state
adb shell pm reset-permissions -p com.example.app
```

---

## Background Playback, MediaSession & Battery Checks

When testing audio/media apps or foreground services:

1. **Verify active MediaSession state & metadata** (even when the screen is off):
   ```bash
   python scripts/android_driver.py media
   ```
   Confirm `playback.state` is `PLAYING` (not `PAUSED`/`ERROR`/`NONE`) and `positionMs` advances over a 3–5 second sleep.

2. **Verify Foreground Service & WakeLocks** (ensure locks release when paused!):
   ```bash
   adb shell dumpsys activity services com.example.app
   adb shell dumpsys power | findstr /i "Wake Locks\|com.example.app"   # grep -i on POSIX
   ```
   When audio is **paused**, a well-behaved app must release `PARTIAL_WAKE_LOCK` and drop foreground status (`isForeground=false`) so Android can enter Doze/deep sleep.

3. **Simulate screen-off and app backgrounding**:
   ```bash
   # Send app to background
   adb shell input keyevent KEYCODE_HOME
   # Toggle screen lock / wake
   adb shell input keyevent KEYCODE_SLEEP
   sleep 5
   python scripts/android_driver.py media
   adb shell input keyevent KEYCODE_WAKEUP
   ```

4. **Test Doze & App Standby**:
   ```bash
   adb shell dumpsys deviceidle force-idle
   # Verify playback / alarms behave under idle, then restore:
   adb shell dumpsys deviceidle unforce
   ```

---

## Deep Links, Lifecycle & Network Conditions

### Test App Links / URI Schemes
```bash
adb shell am start -a android.intent.action.VIEW -d "https://example.com/track/123" com.example.app
```

### Simulate Process Death ("Don't keep activities" / low-memory kill)
```bash
# Background the app, then kill its process to verify state restoration on relaunch
adb shell input keyevent KEYCODE_HOME
adb shell am kill com.example.app
```

### Toggle Network Offline / Airplane Mode
```bash
adb shell svc wifi disable
adb shell svc data disable
# ... run offline error-handling checks ...
adb shell svc wifi enable
adb shell svc data enable
```

---

## Hybrid / WebView Apps (Capacitor / Cordova)

- UIAutomator sees native views and WebView accessibility nodes when WebView accessibility is enabled, though complex canvases or custom overlays may need `screencap` + `adb logcat` inspection of `chromium` / `Capacitor/Console` tags.
- Filter WebView JS console errors over ADB:
  ```bash
  adb logcat -d -s chromium:I Capacitor/Console:V
  ```
- Watch out for WebView autoplay/audio-focus collisions: if native Java services request `AUDIOFOCUS_GAIN` while Chromium already holds audio focus for `<audio>` / YouTube IFrame playback, Android OS revokes focus and causes microsecond self-pauses.
