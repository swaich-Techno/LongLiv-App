#!/usr/bin/env bash
set -euo pipefail
export PATH="$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/emulator:$ANDROID_HOME/platform-tools:$PATH"
sudo chgrp "$(id -gn)" /dev/kvm
sudo chmod g+rw /dev/kvm
image="system-images;android-35;google_apis;x86_64"
sdkmanager "emulator" "platform-tools" "$image" >sdk.log 2>&1 || { tail -c 700 sdk.log; exit 1; }
export ANDROID_USER_HOME="$HOME/.android"
export ANDROID_AVD_HOME="$ANDROID_USER_HOME/avd"
export ANDROID_EMULATOR_HOME="$ANDROID_USER_HOME"
mkdir -p "$ANDROID_AVD_HOME"
echo no | avdmanager create avd -n longliv -k "$image" -d pixel_6 -p "$ANDROID_AVD_HOME/longliv.avd"
test -f "$ANDROID_AVD_HOME/longliv.avd/config.ini"
if [[ ! -f "$ANDROID_AVD_HOME/longliv.ini" ]]; then
  printf 'avd.ini.encoding=UTF-8\npath=%s/longliv.avd\ntarget=android-35\n' "$ANDROID_AVD_HOME" > "$ANDROID_AVD_HOME/longliv.ini"
fi
emulator -list-avds | grep -Fx longliv
emulator -avd longliv -no-snapshot -no-window -no-boot-anim -no-audio -gpu swiftshader -no-metrics >emulator.log 2>&1 &
trap 'adb emu kill || true' EXIT
pid=$!
for attempt in {1..75}; do
  kill -0 "$pid" || { tail -25 emulator.log; exit 1; }
  if adb shell getprop sys.boot_completed 2>/dev/null | grep -q 1; then break; fi
  sleep 3
done
adb shell getprop sys.boot_completed | grep -q 1 || { tail -30 emulator.log; exit 1; }
adb shell input keyevent 82
adb shell settings put system screen_off_timeout 600000
adb install packages/LongLiv_Assist_v1.1.apk
adb install packages/LL_Management_v1.1.apk
adb shell settings put secure show_ime_with_hard_keyboard 0
