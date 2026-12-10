#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUTPUT_DIR="${1:-$ROOT/artifacts}"
mkdir -p "$OUTPUT_DIR"

find_sdk_tool() {
  local tool="$1"
  if command -v "$tool" >/dev/null 2>&1; then
    command -v "$tool"
    return
  fi
  local sdk="${ANDROID_SDK_ROOT:-${ANDROID_HOME:-}}"
  [[ -n "$sdk" ]] || return 1
  find "$sdk" -type f \( -name "$tool" -o -name "$tool.bat" \) 2>/dev/null | sort -V | tail -n 1
}

APKANALYZER="$(find_sdk_tool apkanalyzer || true)"
APKSIGNER="$(find_sdk_tool apksigner || true)"
[[ -n "$APKANALYZER" ]] || { printf 'ERROR: apkanalyzer was not found.\n' >&2; exit 1; }
[[ -n "$APKSIGNER" ]] || { printf 'ERROR: apksigner was not found.\n' >&2; exit 1; }

REPORT="$OUTPUT_DIR/verification-report.txt"
: > "$REPORT"

verify_one() {
  local source_apk="$1" output_name="$2" expected_id="$3"
  [[ -f "$source_apk" ]] || { printf 'ERROR: APK is missing: %s\n' "$source_apk" >&2; exit 1; }

  local application_id version_name version_code min_sdk target_sdk
  application_id="$($APKANALYZER manifest application-id "$source_apk" | tr -d '\r')"
  version_name="$($APKANALYZER manifest version-name "$source_apk" | tr -d '\r')"
  version_code="$($APKANALYZER manifest version-code "$source_apk" | tr -d '\r')"
  min_sdk="$($APKANALYZER manifest min-sdk "$source_apk" | tr -d '\r')"
  target_sdk="$($APKANALYZER manifest target-sdk "$source_apk" | tr -d '\r')"

  [[ "$application_id" == "$expected_id" ]] || { printf 'ERROR: applicationId is %s; expected %s.\n' "$application_id" "$expected_id" >&2; exit 1; }
  [[ "$version_name" == '0.4.0-staging' ]] || { printf 'ERROR: versionName is %s; expected 0.4.0-staging.\n' "$version_name" >&2; exit 1; }
  [[ "$version_code" == '40' ]] || { printf 'ERROR: versionCode is %s; expected 40.\n' "$version_code" >&2; exit 1; }
  [[ "$min_sdk" == '26' ]] || { printf 'ERROR: minSdk is %s; expected 26.\n' "$min_sdk" >&2; exit 1; }
  [[ "$target_sdk" == '36' ]] || { printf 'ERROR: targetSdk is %s; expected 36.\n' "$target_sdk" >&2; exit 1; }

  local output_apk="$OUTPUT_DIR/$output_name"
  cp "$source_apk" "$output_apk"
  "$APKSIGNER" verify --verbose --print-certs "$output_apk" > "$OUTPUT_DIR/${output_name%.apk}-signature.txt"

  local digest
  if command -v sha256sum >/dev/null 2>&1; then
    digest="$(sha256sum "$output_apk" | awk '{print tolower($1)}')"
  else
    digest="$(shasum -a 256 "$output_apk" | awk '{print tolower($1)}')"
  fi
  printf '%s  %s\n' "$digest" "$output_name" > "$output_apk.sha256"
  printf '%s: id=%s versionName=%s versionCode=%s minSdk=%s targetSdk=%s sha256=%s\n' \
    "$output_name" "$application_id" "$version_name" "$version_code" "$min_sdk" "$target_sdk" "$digest" | tee -a "$REPORT"
}

verify_one "$ROOT/app-public/build/outputs/apk/debug/app-public-debug.apk" \
  'LongLiv_Assist_v0.4.0-debug.apk' 'in.bsocio.longlivassist.staging'
verify_one "$ROOT/app-management/build/outputs/apk/debug/app-management-debug.apk" \
  'LongLiv_Management_v0.4.0-debug.apk' 'in.bsocio.longlivmanagement.staging'

printf 'Verified APKs and SHA-256 sidecars are in %s\n' "$OUTPUT_DIR"
