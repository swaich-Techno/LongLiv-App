#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
out="${1:-$PWD/artifacts}"
tools="${ANDROID_HOME:?}/build-tools/36.0.0"
mkdir -p "$out"
for flavor in assist management; do
  if [[ "$flavor" = assist ]]; then label=Assist; else label=Management; fi
  file="LongLiv_${label}_Prototype_v1.0.apk"
  cp "android/app/build/outputs/apk/$flavor/debug/app-$flavor-debug.apk" "$out/$file"
  "$tools/apksigner" verify --verbose --print-certs "$out/$file" > "$out/$label.txt"
  "$tools/aapt" dump badging "$out/$file" > "$out/$label-manifest.txt"
  grep "^package: name='in.longliv.v1.$flavor' versionCode='100' versionName='1.0'" "$out/$label-manifest.txt"
  grep "launchable-activity: name='in.longliv.v1.MainActivity'" "$out/$label-manifest.txt"
  if [[ "$flavor" = management ]]; then
    if grep -q ACCESS_FINE_LOCATION "$out/$label-manifest.txt"; then exit 1; fi
  else
    grep ACCESS_FINE_LOCATION "$out/$label-manifest.txt"
  fi
  unzip -tq "$out/$file"
done
(cd "$out"; sha256sum LongLiv_*_Prototype_v1.0.apk > SHA256SUMS; sha256sum -c SHA256SUMS)
