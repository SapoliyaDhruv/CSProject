#!/usr/bin/env python3
"""
Deterministic Android UI reconnaissance and driving helper over ADB + UIAutomator.

Usage:
    python android_driver.py --help
    python android_driver.py devices
    python android_driver.py inspect [--clickable-only] [--json]
    python android_driver.py screenshot <output.png>
    python android_driver.py tap --text "Search" [--index 0]
    python android_driver.py tap --id "com.example:id/play_btn"
    python android_driver.py tap --desc "Play"
    python android_driver.py tap --xy 540 1200
    python android_driver.py type "hello world" [--clear]
    python android_driver.py swipe <x1> <y1> <x2> <y2> [--duration-ms 300]
    python android_driver.py key <KEYCODE_BACK|KEYCODE_HOME|KEYCODE_ENTER|...>
    python android_driver.py launch <package_name> [--activity <.MainActivity>]
    python android_driver.py install <path/to/app.apk> [--grant-all]
    python android_driver.py wait-for --text "Home" [--timeout 15]
    python android_driver.py logcat [--package <pkg>] [--level E] [--lines 120] [--clear]
    python android_driver.py media
"""

import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import time
import xml.etree.ElementTree as ET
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


def run_adb(args, serial=None, check=True, capture_bytes=False):
    cmd = [ADB_BIN]
    if serial:
        cmd.extend(["-s", serial])
    cmd.extend(args)
    if capture_bytes:
        proc = subprocess.run(cmd, capture_output=True)
        if check and proc.returncode != 0:
            err = proc.stderr.decode("utf-8", errors="replace").strip()
            raise RuntimeError(f"Command failed ({' '.join(cmd)}): {err}")
        return proc.stdout
    proc = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace")
    if check and proc.returncode != 0:
        raise RuntimeError(f"Command failed ({' '.join(cmd)}): {proc.stderr.strip()}")
    return proc.stdout


def parse_bounds(bounds_str):
    nums = [int(x) for x in re.findall(r"-?\d+", bounds_str or "")]
    if len(nums) != 4:
        return None
    x1, y1, x2, y2 = nums
    return {"x1": x1, "y1": y1, "x2": x2, "y2": y2, "cx": (x1 + x2) // 2, "cy": (y1 + y2) // 2}


def dump_ui_nodes(serial=None):
    # exec-out uiautomator dump /dev/tty avoids writing temp files when supported,
    # falling back to /data/local/tmp/uidump.xml for older Android images.
    xml_text = ""
    try:
        raw = run_adb(["exec-out", "uiautomator", "dump", "/dev/tty"], serial=serial, check=False)
        if "<hierarchy" in raw:
            xml_text = raw[raw.index("<hierarchy"):]
            end = xml_text.rfind("</hierarchy>")
            if end != -1:
                xml_text = xml_text[: end + len("</hierarchy>")]
    except Exception:
        xml_text = ""

    if not xml_text:
        for remote_path in ("/sdcard/aw_uidump.xml", "/data/local/tmp/aw_uidump.xml"):
            try:
                run_adb(["shell", "uiautomator", "dump", remote_path], serial=serial)
                xml_text = run_adb(["shell", "cat", remote_path], serial=serial)
                if "<hierarchy" in xml_text:
                    break
            except Exception:
                xml_text = ""

    if "<hierarchy" not in xml_text:
        raise RuntimeError("UIAutomator did not return a valid hierarchy XML.")

    root = ET.fromstring(xml_text[xml_text.index("<hierarchy"):])
    nodes = []
    for elem in root.iter("node"):
        attrib = elem.attrib
        bounds = parse_bounds(attrib.get("bounds", ""))
        if not bounds:
            continue
        text = (attrib.get("text") or "").strip()
        desc = (attrib.get("content-desc") or "").strip()
        res_id = (attrib.get("resource-id") or "").strip()
        cls = (attrib.get("class") or "").split(".")[-1]
        clickable = attrib.get("clickable") == "true"
        enabled = attrib.get("enabled") == "true"
        focused = attrib.get("focused") == "true"
        nodes.append(
            {
                "class": cls,
                "text": text,
                "desc": desc,
                "id": res_id,
                "clickable": clickable,
                "enabled": enabled,
                "focused": focused,
                "bounds": bounds,
            }
        )
    return nodes


def cmd_devices(args):
    out = run_adb(["devices", "-l"], check=True)
    print(out.strip())


def cmd_inspect(args):
    nodes = dump_ui_nodes(serial=args.serial)
    filtered = []
    for n in nodes:
        if args.clickable_only and not n["clickable"]:
            continue
        if not args.all and not (n["text"] or n["desc"] or n["id"] or n["clickable"]):
            continue
        filtered.append(n)

    if args.json:
        print(json.dumps(filtered, indent=2, ensure_ascii=False))
        return

    for i, n in enumerate(filtered):
        label = n["text"] or (f"[{n['desc']}]" if n["desc"] else "")
        rid = n["id"].split(":id/")[-1] if ":id/" in n["id"] else n["id"]
        flags = []
        if n["clickable"]:
            flags.append("click")
        if n["focused"]:
            flags.append("focus")
        if not n["enabled"]:
            flags.append("disabled")
        b = n["bounds"]
        flag_str = ",".join(flags)
        print(f"{i:03d} | {n['class']:16} | {label[:40]:40} | id={rid[:24]:24} | ({b['cx']},{b['cy']}) [{flag_str}]")


def find_matching_nodes(nodes, text=None, desc=None, res_id=None):
    hits = []
    for n in nodes:
        if text is not None and text.lower() in n["text"].lower():
            hits.append(n)
        elif desc is not None and desc.lower() in n["desc"].lower():
            hits.append(n)
        elif res_id is not None and (res_id == n["id"] or n["id"].endswith(f":id/{res_id}") or res_id in n["id"]):
            hits.append(n)
    return hits


def cmd_tap(args):
    if args.xy:
        x, y = args.xy
        run_adb(["shell", "input", "tap", str(x), str(y)], serial=args.serial)
        print(f"Tapped ({x}, {y})")
        return

    nodes = dump_ui_nodes(serial=args.serial)
    hits = find_matching_nodes(nodes, text=args.text, desc=args.desc, res_id=args.id)
    if not hits:
        criteria = args.text or args.desc or args.id
        raise RuntimeError(f"Element not found on screen for: {criteria}")
    if args.index >= len(hits):
        raise RuntimeError(f"Requested --index {args.index}, but only {len(hits)} match(es) found.")

    chosen = hits[args.index]
    cx, cy = chosen["bounds"]["cx"], chosen["bounds"]["cy"]
    run_adb(["shell", "input", "tap", str(cx), str(cy)], serial=args.serial)
    print(f"Tapped ({cx}, {cy}) -> text={chosen['text']!r} desc={chosen['desc']!r} id={chosen['id']!r}")


def cmd_type(args):
    if args.clear:
        run_adb(["shell", "input", "keyevent", "KEYCODE_MOVE_END"], serial=args.serial)
        for _ in range(40):
            run_adb(["shell", "input", "keyevent", "KEYCODE_DEL"], serial=args.serial)

    # Escape spaces and shell metacharacters for `adb shell input text`
    escaped = args.text.replace("\\", "\\\\").replace(" ", "%s")
    for ch in ['"', "'", "&", "|", ";", "(", ")", "<", ">", "$", "`"]:
        escaped = escaped.replace(ch, f"\\{ch}")
    run_adb(["shell", "input", "text", escaped], serial=args.serial)
    print(f"Typed {len(args.text)} character(s)")


def cmd_swipe(args):
    run_adb(
        ["shell", "input", "swipe", str(args.x1), str(args.y1), str(args.x2), str(args.y2), str(args.duration_ms)],
        serial=args.serial,
    )
    print(f"Swiped ({args.x1},{args.y1}) -> ({args.x2},{args.y2}) in {args.duration_ms}ms")


def cmd_key(args):
    run_adb(["shell", "input", "keyevent", args.keycode], serial=args.serial)
    print(f"Sent keyevent {args.keycode}")


def cmd_screenshot(args):
    out_path = Path(args.output)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    png_bytes = run_adb(["exec-out", "screencap", "-p"], serial=args.serial, capture_bytes=True)
    out_path.write_bytes(png_bytes)
    print(f"Saved screenshot to {out_path} ({len(png_bytes)} bytes)")


def cmd_launch(args):
    if args.activity:
        comp = f"{args.package}/{args.activity}"
        out = run_adb(["shell", "am", "start", "-n", comp], serial=args.serial)
    else:
        out = run_adb(
            ["shell", "monkey", "-p", args.package, "-c", "android.intent.category.LAUNCHER", "1"],
            serial=args.serial,
        )
    print(out.strip())


def cmd_install(args):
    adb_args = ["install", "-r"]
    if args.grant_all:
        adb_args.append("-g")
    adb_args.append(args.apk)
    out = run_adb(adb_args, serial=args.serial)
    print(out.strip())


def cmd_wait_for(args):
    deadline = time.time() + args.timeout
    while time.time() < deadline:
        try:
            nodes = dump_ui_nodes(serial=args.serial)
            hits = find_matching_nodes(nodes, text=args.text, desc=args.desc, res_id=args.id)
            if hits:
                print(f"Found {len(hits)} match(es): {hits[0]['text'] or hits[0]['desc'] or hits[0]['id']}")
                return
        except Exception:
            pass
        time.sleep(0.75)
    raise RuntimeError(f"Timed out after {args.timeout}s waiting for element.")


def cmd_logcat(args):
    if args.clear:
        run_adb(["logcat", "-c"], serial=args.serial)
        print("Cleared logcat buffer")
        return

    adb_args = ["logcat", "-d", "-t", str(args.lines)]
    if args.package:
        pid = run_adb(["shell", "pidof", "-s", args.package], serial=args.serial, check=False).strip()
        if pid:
            adb_args.extend(["--pid", pid])
    if args.level:
        adb_args.append(f"*:{args.level}")
    out = run_adb(adb_args, serial=args.serial)
    print(out)


def cmd_media(args):
    out = run_adb(["shell", "dumpsys", "media_session"], serial=args.serial)
    section = out
    if args.package:
        # Split into indented session blocks inside "Sessions Stack" and pick the matching package block.
        blocks = re.split(r"(?=^\s{4}\S)", out, flags=re.MULTILINE)
        matched = [b for b in blocks if f"package={args.package}" in b]
        if not matched:
            matched = [b for b in blocks if args.package in b and "PlaybackState" in b]
        section = matched[0] if matched else ""
    state_match = re.search(r"state=PlaybackState \{state=(\w+)\(\d+\), position=(-?\d+), buffered position=(-?\d+)", section)
    meta_match = re.search(r"metadata: size=\d+, description=(.*)", section)
    pkg_match = re.search(r"package=([^\s]+)", section)
    print(
        json.dumps(
            {
                "package": pkg_match.group(1) if pkg_match else args.package,
                "playback": {
                    "state": state_match.group(1),
                    "positionMs": int(state_match.group(2)),
                    "bufferedMs": int(state_match.group(3)),
                }
                if state_match
                else None,
                "metadata": meta_match.group(1).strip() if meta_match else None,
            },
            indent=2,
            ensure_ascii=False,
        )
    )


def build_parser():
    parser = argparse.ArgumentParser(description="Android ADB & UIAutomator test driver")
    parser.add_argument("--serial", help="Target device/emulator serial (adb -s <serial>)")
    sub = parser.add_subparsers(dest="command", required=True)

    sub.add_parser("devices", help="List connected Android devices and emulators")

    p_inspect = sub.add_parser("inspect", help="Inspect current UI hierarchy")
    p_inspect.add_argument("--clickable-only", action="store_true", help="Show only clickable nodes")
    p_inspect.add_argument("--all", action="store_true", help="Include empty structural container nodes")
    p_inspect.add_argument("--json", action="store_true", help="Output JSON")

    p_tap = sub.add_parser("tap", help="Tap an element by text, content-desc, resource-id, or XY coordinates")
    grp = p_tap.add_mutually_exclusive_group(required=True)
    grp.add_argument("--text", help="Case-insensitive substring match on node text")
    grp.add_argument("--desc", help="Case-insensitive substring match on content-desc")
    grp.add_argument("--id", help="Match on resource-id (full or short ID)")
    grp.add_argument("--xy", nargs=2, type=int, metavar=("X", "Y"), help="Explicit screen coordinates")
    p_tap.add_argument("--index", type=int, default=0, help="Match index if multiple nodes match (default: 0)")

    p_type = sub.add_parser("type", help="Type text into the focused input field")
    p_type.add_argument("text", help="Text to input")
    p_type.add_argument("--clear", action="store_true", help="Delete existing text before typing")

    p_swipe = sub.add_parser("swipe", help="Perform a touch swipe gesture")
    p_swipe.add_argument("x1", type=int)
    p_swipe.add_argument("y1", type=int)
    p_swipe.add_argument("x2", type=int)
    p_swipe.add_argument("y2", type=int)
    p_swipe.add_argument("--duration-ms", type=int, default=300)

    p_key = sub.add_parser("key", help="Send Android keyevent (e.g. KEYCODE_BACK)")
    p_key.add_argument("keycode")

    p_shot = sub.add_parser("screenshot", help="Capture PNG screenshot from device")
    p_shot.add_argument("output", help="Local output file path (.png)")

    p_launch = sub.add_parser("launch", help="Launch app by package name")
    p_launch.add_argument("package")
    p_launch.add_argument("--activity", help="Optional activity class name")

    p_install = sub.add_parser("install", help="Install or replace an APK")
    p_install.add_argument("apk")
    p_install.add_argument("--grant-all", action="store_true", help="Grant all runtime permissions on install (-g)")

    p_wait = sub.add_parser("wait-for", help="Wait until an element appears on screen")
    wgrp = p_wait.add_mutually_exclusive_group(required=True)
    wgrp.add_argument("--text")
    wgrp.add_argument("--desc")
    wgrp.add_argument("--id")
    p_wait.add_argument("--timeout", type=float, default=15.0)

    p_log = sub.add_parser("logcat", help="Inspect or clear Android logcat")
    p_log.add_argument("--package", help="Filter logs to running package PID")
    p_log.add_argument("--level", choices=["V", "D", "I", "W", "E", "F"], help="Minimum log priority")
    p_log.add_argument("--lines", type=int, default=120, help="Tail line count (default: 120)")
    p_log.add_argument("--clear", action="store_true", help="Clear existing logcat buffer")

    p_media = sub.add_parser("media", help="Inspect active Android MediaSession playback state & metadata")
    p_media.add_argument("--package", help="Filter MediaSession output to a specific package name")
    return parser


def main():
    parser = build_parser()
    args = parser.parse_args()
    dispatch = {
        "devices": cmd_devices,
        "inspect": cmd_inspect,
        "tap": cmd_tap,
        "type": cmd_type,
        "swipe": cmd_swipe,
        "key": cmd_key,
        "screenshot": cmd_screenshot,
        "launch": cmd_launch,
        "install": cmd_install,
        "wait-for": cmd_wait_for,
        "logcat": cmd_logcat,
        "media": cmd_media,
    }
    try:
        dispatch[args.command](args)
    except Exception as exc:
        print(f"Error: {exc}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
