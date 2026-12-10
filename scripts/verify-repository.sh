#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
failures=0

fail() {
  printf 'ERROR: %s\n' "$*" >&2
  failures=$((failures + 1))
}

require_file() {
  [[ -f "$ROOT/$1" ]] || fail "Required file is missing: $1"
}

require_text() {
  local file="$1"
  local pattern="$2"
  local description="$3"
  if [[ ! -f "$ROOT/$file" ]] || ! grep -Eq "$pattern" "$ROOT/$file"; then
    fail "$description ($file)"
  fi
}

require_file settings.gradle.kts
require_file build.gradle.kts
require_file app-public/build.gradle.kts
require_file app-public/src/main/AndroidManifest.xml
require_file app-management/build.gradle.kts
require_file app-management/src/main/AndroidManifest.xml
require_file core/common/build.gradle.kts
require_file core/designsystem/build.gradle.kts

for module in ':app-public' ':app-management' ':core:common' ':core:designsystem'; do
  require_text settings.gradle.kts "[\"']${module}[\"']" "settings.gradle.kts must include ${module}"
done

require_text app-public/build.gradle.kts 'applicationId[[:space:]]*=[[:space:]]*"in\.bsocio\.longlivassist"' \
  'Public applicationId must be in.bsocio.longlivassist'
require_text app-management/build.gradle.kts 'applicationId[[:space:]]*=[[:space:]]*"in\.bsocio\.longlivmanagement"' \
  'Management applicationId must be in.bsocio.longlivmanagement'

for module in app-public app-management; do
  build_file="$module/build.gradle.kts"
  require_text "$build_file" 'compileSdk[[:space:]]*=[[:space:]]*36' "$module compileSdk must be 36"
  require_text "$build_file" 'minSdk[[:space:]]*=[[:space:]]*26' "$module minSdk must be 26"
  require_text "$build_file" 'targetSdk[[:space:]]*=[[:space:]]*36' "$module targetSdk must be 36"
  require_text "$build_file" 'versionCode[[:space:]]*=[[:space:]]*40' "$module versionCode must be 40"
  require_text "$build_file" 'versionName[[:space:]]*=[[:space:]]*"0\.4\.0"' "$module versionName must be 0.4.0"
done

if grep -q 'org.jetbrains.kotlin.android' "$ROOT/build.gradle.kts"; then
  require_text gradle.properties '^android\.builtInKotlin=false$' \
    'AGP 9.x requires opting out of built-in Kotlin while kotlin-android is applied'
  require_text gradle.properties '^android\.newDsl=false$' \
    'kotlin-android is incompatible with the AGP 9.x new DSL'
fi

# Never allow server/admin credentials into a mobile or web source tree. The
# names are checked rather than values so redacted examples remain safe.
secret_matches="$(grep -RInE --exclude-dir=.git --exclude-dir=.gradle --exclude-dir=build --exclude-dir=artifacts \
  --exclude-dir=dist --exclude-dir=node_modules --exclude-dir=outputs --exclude-dir=tmp --exclude-dir=work \
  --exclude='*.md' --exclude='.env.example' --exclude='verify-repository.sh' --exclude='verify-repository.ps1' \
  --include='*.kt' --include='*.kts' --include='*.java' --include='*.xml' --include='*.toml' \
  --include='*.json' --include='*.yaml' --include='*.yml' --include='*.properties' --include='*.sql' \
  --include='*.js' --include='*.ts' --include='*.tsx' --include='*.sh' --include='*.ps1' --include='.env*' \
  '(sb_secret_|BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY)' \
  "$ROOT" || true)"
mobile_secret_refs="$(grep -RInE --include='*.kt' --include='*.kts' --include='*.java' --include='*.xml' \
  'SUPABASE_SERVICE_ROLE_KEY' "$ROOT/app-public" "$ROOT/app-management" "$ROOT/core" 2>/dev/null || true)"
if [[ -n "$mobile_secret_refs" ]]; then
  printf '%s\n' "$mobile_secret_refs" >&2
  fail 'A server-only Supabase credential name is referenced by mobile source'
fi
if [[ -n "$secret_matches" ]]; then
  printf '%s\n' "$secret_matches" >&2
  fail 'A server credential or private key marker exists in distributable source'
fi

if (( failures > 0 )); then
  printf 'Repository contract failed with %d error(s).\n' "$failures" >&2
  exit 1
fi

printf 'Repository contract verified: modules, IDs, SDK levels, and v0.4.0 metadata.\n'
