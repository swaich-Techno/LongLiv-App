#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUTPUT_DIR="${1:-$ROOT/artifacts}"

bash "$ROOT/scripts/verify-repository.sh"

if [[ -x "$ROOT/gradlew" ]]; then
  GRADLE=("$ROOT/gradlew")
elif command -v gradle >/dev/null 2>&1; then
  GRADLE=(gradle)
else
  printf 'ERROR: Neither an executable Gradle wrapper nor Gradle on PATH was found.\n' >&2
  exit 1
fi

"${GRADLE[@]}" --no-daemon --stacktrace \
  :app-public:lintDebug \
  :app-management:lintDebug \
  :core:common:lintDebug \
  :core:designsystem:lintDebug \
  :app-public:testDebugUnitTest \
  :app-management:testDebugUnitTest \
  :core:common:testDebugUnitTest \
  :core:designsystem:testDebugUnitTest \
  :app-public:assembleDebug \
  :app-management:assembleDebug

bash "$ROOT/scripts/verify-apks.sh" "$OUTPUT_DIR"
