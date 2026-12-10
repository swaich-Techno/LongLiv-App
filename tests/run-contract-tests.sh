#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
if [[ -x "$ROOT/gradlew" ]]; then
  GRADLE=("$ROOT/gradlew")
elif command -v gradle >/dev/null 2>&1; then
  GRADLE=(gradle)
else
  printf 'ERROR: Neither an executable Gradle wrapper nor Gradle on PATH was found.\n' >&2
  exit 1
fi

"${GRADLE[@]}" -p "$ROOT/tests" --no-daemon --stacktrace test
