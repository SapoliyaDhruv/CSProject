#!/usr/bin/env python3
"""
Ensure an Android device or emulator is booted and ready, optionally install an APK,
run a test command, and cleanly tear down any emulator started by this wrapper.

Usage:
    python with_emulator.py --help
    python with_emulator.py -- python my_mobile_test.py
    python with_emulator.py --avd Pixel_8_API_34 --headless --apk app-debug.apk -- ./gradlew connectedDebugAndroidTest
    python with_emulator.py --apk app/build/outputs/apk/debug/app-debug.apk --package com.example.app -- python smoke_test.py
"""

import argparse
import os
import shutil
import subprocess
import sys
import time
from pathlib import Path


def find_adb_bin():
    in_path = shutil.which("adb")
    if in_path:
        return in_path
    exe = "adb.exe" if os.name == "nt" else "adb"
    for env_var in ("ANDROID_HOME", "ANDROID_SDK_ROOT"):
        root = os.environ.get(env_var)
        if root:
            candidate = Path(root) / "platform-tools" / exe
            if candidate.exists():
                return str(candidate)
    if os.name == "nt":
        local_app = os.environ.get("LOCALAPPDATA", "")
        candidate = Path(local_app) / "Android" / "Sdk" / "platform-tools" / exe
        if candidate.exists():
            return str(candidate)
    return "adb"


ADB_BIN = find_adb_bin()


def find_emulator_bin():
    in_path = shutil.which("emulator")
    if in_path:
        return in_path
    for env_var in ("ANDROID_HOME", "ANDROID_SDK_ROOT"):
        root = os.environ.get(env_var)
        if root:
            candidate = Path(root) / "emulator" / ("emulator.exe" if os.name == "nt" else "emulator")
            if candidate.exists():
                return str(candidate)
    if os.name == "nt":
        local_app = os.environ.get("LOCALAPPDATA", "")
        candidate = Path(local_app) / "Android" / "Sdk" / "emulator" / "emulator.exe"
        if candidate.exists():
            return str(candidate)
    return None


def list_connected_devices():
    proc = subprocess.run([ADB_BIN, "devices"], capture_output=True, text=True, check=True)
    devices = []
    for line in proc.stdout.splitlines()[1:]:
        parts = line.strip().split()
        if len(parts) >= 2 and parts[1] == "device":
            devices.append(parts[0])
    return devices


def wait_for_boot(serial=None, timeout=180):
    deadline = time.time() + timeout
    while time.time() < deadline:
        devices = list_connected_devices()
        target = serial if (serial and serial in devices) else (devices[0] if (not serial and devices) else None)
        if target:
            proc = subprocess.run(
                [ADB_BIN, "-s", target, "shell", "getprop", "sys.boot_completed"],
                capture_output=True,
                text=True,
            )
            if proc.stdout.strip() == "1":
                # Dismiss lockscreen if present
                subprocess.run([ADB_BIN, "-s", target, "shell", "wm", "dismiss-keyguard"], capture_output=True)
                return target
        time.sleep(2.0)
    raise RuntimeError(f"Android device did not finish booting within {timeout}s.")


def list_avds(emulator_bin):
    proc = subprocess.run([emulator_bin, "-list-avds"], capture_output=True, text=True, check=True)
    return [line.strip() for line in proc.stdout.splitlines() if line.strip()]


def main():
    parser = argparse.ArgumentParser(description="Run a command against a ready Android device/emulator")
    parser.add_argument("--avd", help="AVD name to launch if no device is already online")
    parser.add_argument("--headless", action="store_true", help="Launch emulator with -no-window")
    parser.add_argument("--apk", help="APK path to install before running command")
    parser.add_argument("--grant-all", action="store_true", help="Grant runtime permissions when installing APK (-g)")
    parser.add_argument("--package", help="Package name to launch before running command")
    parser.add_argument("--timeout", type=int, default=180, help="Boot timeout in seconds (default: 180)")
    parser.add_argument("command", nargs=argparse.REMAINDER, help="Test command to run after '--'")

    args = parser.parse_args()
    cmd = list(args.command)
    if cmd and cmd[0] == "--":
        cmd = cmd[1:]
    if not cmd:
        print("Error: No command specified after '--'", file=sys.stderr)
        sys.exit(1)

    started_process = None
    serial = None

    try:
        existing = list_connected_devices()
        if existing:
            serial = existing[0]
            print(f"Using already-connected Android target: {serial}")
        else:
            emulator_bin = find_emulator_bin()
            if not emulator_bin:
                raise RuntimeError("No Android device connected and 'emulator' binary was not found on PATH or ANDROID_HOME.")

            avd = args.avd
            if not avd:
                avds = list_avds(emulator_bin)
                if not avds:
                    raise RuntimeError("No AVDs configured. Create an AVD or connect a physical device with USB debugging.")
                avd = avds[0]

            emu_cmd = [emulator_bin, "-avd", avd, "-no-boot-anim", "-no-snapshot-save"]
            if args.headless:
                emu_cmd.extend(["-no-window", "-no-audio", "-gpu", "swiftshader_indirect"])
            print(f"Booting Android emulator '{avd}'...")
            started_process = subprocess.Popen(emu_cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            serial = wait_for_boot(timeout=args.timeout)
            print(f"Emulator ready: {serial}")

        if args.apk:
            install_cmd = [ADB_BIN, "-s", serial, "install", "-r"]
            if args.grant_all:
                install_cmd.append("-g")
            install_cmd.append(args.apk)
            print(f"Installing APK: {args.apk}")
            subprocess.run(install_cmd, check=True)

        if args.package:
            print(f"Launching package: {args.package}")
            subprocess.run(
                [ADB_BIN, "-s", serial, "shell", "monkey", "-p", args.package, "-c", "android.intent.category.LAUNCHER", "1"],
                check=True,
                stdout=subprocess.DEVNULL,
            )
            time.sleep(2.0)

        env = os.environ.copy()
        env["ANDROID_SERIAL"] = serial
        print(f"Running command on {serial}: {' '.join(cmd)}\n")
        result = subprocess.run(cmd, env=env)
        sys.exit(result.returncode)

    finally:
        if started_process is not None:
            print("Stopping emulator started by with_emulator.py...")
            if serial:
                subprocess.run([ADB_BIN, "-s", serial, "emu", "kill"], capture_output=True)
            try:
                started_process.wait(timeout=10)
            except subprocess.TimeoutExpired:
                started_process.kill()
                started_process.wait()
            print("Emulator stopped.")


if __name__ == "__main__":
    main()
