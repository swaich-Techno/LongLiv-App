#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
out="${1:-$PWD/artifacts}"
tools="${ANDROID_HOME:?}/build-tools/36.0.0"
mkdir -p "$out"
for flavor in assist management; do
  if [[ "$flavor" = assist ]]; then label=Assist; else label=Management; fi
  if [[ "$flavor" = assist ]]; then title="LongLiv Assist"; else title="LL Management"; fi
  file="${title// /_}_v1.1.1.apk"
  test -f "$out/$file"
  cert=$(python3 -c 'import json;print(json.load(open("v111/pins.json"))["certificate"])')
  "$tools/apksigner" verify --min-sdk-version 24 --verbose --print-certs "$out/$file" > "$out/$label.txt"
  grep -F "certificate SHA-256 digest: $cert" "$out/$label.txt"
  grep -F 'Verified using v2 scheme (APK Signature Scheme v2): true' "$out/$label.txt"
  grep -F 'Verified using v3 scheme (APK Signature Scheme v3): true' "$out/$label.txt"
  "$tools/aapt" dump badging "$out/$file" > "$out/$label-manifest.txt"
  grep "^package: name='in.longliv.v1.$flavor.stage111' versionCode='111' versionName='1.1.1'" "$out/$label-manifest.txt"
  grep -F "application-label:'$title'" "$out/$label-manifest.txt"
  "$tools/aapt" dump xmltree "$out/$file" AndroidManifest.xml > "$out/$label-tree.txt"
  grep "launchable-activity: name='in.longliv.v1.MainActivity'" "$out/$label-manifest.txt"
  if [[ "$flavor" = management ]]; then
    if grep -q ACCESS_FINE_LOCATION "$out/$label-manifest.txt"; then exit 1; fi
  else
    grep ACCESS_FINE_LOCATION "$out/$label-manifest.txt"
  fi
  unzip -tq "$out/$file"
done
(cd "$out"; sha256sum *_v1.1.1.apk > SHA256SUMS; sha256sum -c SHA256SUMS)
