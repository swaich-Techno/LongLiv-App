"""Capture the stock launcher's app drawer on an empty emulator without any logins."""
from pathlib import Path
import subprocess
import time
import xml.etree.ElementTree as ET

def adb(*args):
    return subprocess.check_output(["adb", *args], timeout=30)

time.sleep(8)
adb("shell","input","keyevent","3")
time.sleep(3)
for i in range(5):
    if i:
        adb("shell","input","swipe","500","1800","500","280","380")
        time.sleep(3)
    adb("shell","uiautomator","dump","/sdcard/launcher.xml")
    nodes = ET.fromstring(adb("exec-out","cat","/sdcard/launcher.xml"))
    labels = {node.get("content-desc") or node.get("text"):node.get("bounds")
              for node in nodes.iter("node") if "launcher" in node.get("package","")}
    Path("launcher.png").write_bytes(adb("exec-out","screencap","-p"))
    found = {label:labels.get(label) for label in ["LL Management","LongLiv Assist"]}
    if all(found.values()) and len(set(found.values()))==2:
        print("PASS two distinct app drawer entries",found)
        break
else:
    raise SystemExit("Review launcher screenshot for truncated accessible labels")
