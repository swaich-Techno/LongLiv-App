[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$Root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$Failures = [System.Collections.Generic.List[string]]::new()

function Require-File([string] $RelativePath) {
    if (-not (Test-Path -LiteralPath (Join-Path $Root $RelativePath) -PathType Leaf)) {
        $Failures.Add("Required file is missing: $RelativePath")
    }
}

function Require-Text([string] $RelativePath, [string] $Pattern, [string] $Description) {
    $Path = Join-Path $Root $RelativePath
    if (-not (Test-Path -LiteralPath $Path -PathType Leaf) -or
        -not ([regex]::IsMatch((Get-Content -LiteralPath $Path -Raw), $Pattern))) {
        $Failures.Add("$Description ($RelativePath)")
    }
}

@(
    'settings.gradle.kts',
    'build.gradle.kts',
    'app-public/build.gradle.kts',
    'app-public/src/main/AndroidManifest.xml',
    'app-management/build.gradle.kts',
    'app-management/src/main/AndroidManifest.xml',
    'core/common/build.gradle.kts',
    'core/designsystem/build.gradle.kts'
) | ForEach-Object { Require-File $_ }

@(':app-public', ':app-management', ':core:common', ':core:designsystem') | ForEach-Object {
    Require-Text 'settings.gradle.kts' ([regex]::Escape($_)) "settings.gradle.kts must include $_"
}

Require-Text 'app-public/build.gradle.kts' 'applicationId\s*=\s*"in\.bsocio\.longlivassist"' `
    'Public applicationId must be in.bsocio.longlivassist'
Require-Text 'app-management/build.gradle.kts' 'applicationId\s*=\s*"in\.bsocio\.longlivmanagement"' `
    'Management applicationId must be in.bsocio.longlivmanagement'

foreach ($Module in @('app-public', 'app-management')) {
    $BuildFile = "$Module/build.gradle.kts"
    Require-Text $BuildFile 'compileSdk\s*=\s*36' "$Module compileSdk must be 36"
    Require-Text $BuildFile 'minSdk\s*=\s*26' "$Module minSdk must be 26"
    Require-Text $BuildFile 'targetSdk\s*=\s*36' "$Module targetSdk must be 36"
    Require-Text $BuildFile 'versionCode\s*=\s*40' "$Module versionCode must be 40"
    Require-Text $BuildFile 'versionName\s*=\s*"0\.4\.0"' "$Module versionName must be 0.4.0"
}

if ((Get-Content -LiteralPath (Join-Path $Root 'build.gradle.kts') -Raw) -match 'org\.jetbrains\.kotlin\.android') {
    Require-Text 'gradle.properties' '(?m)^android\.builtInKotlin=false$' `
        'AGP 9.x requires opting out of built-in Kotlin while kotlin-android is applied'
    Require-Text 'gradle.properties' '(?m)^android\.newDsl=false$' `
        'kotlin-android is incompatible with the AGP 9.x new DSL'
}

$SecretPattern = '(sb_secret_|BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY)'
$SourceDirectories = @(
    '.github', 'ai-skills', 'app-management', 'app-public', 'backend', 'core',
    'demo-portal', 'scripts', 'supabase', 'tests'
) | ForEach-Object { Join-Path $Root $_ } | Where-Object { Test-Path -LiteralPath $_ }
$SecretFiles = @(
    Get-ChildItem -LiteralPath $Root -File -ErrorAction SilentlyContinue
    Get-ChildItem -LiteralPath $SourceDirectories -Recurse -File -ErrorAction SilentlyContinue
)
$SecretMatches = $SecretFiles | Where-Object {
    $_.FullName -notmatch '[\\/](\.git|\.gradle|build|artifacts|dist|node_modules|outputs|tmp|work)[\\/]' -and
    $_.Name -ne '.env.example' -and $_.Extension -ne '.md' -and
    $_.Name -notin @('verify-repository.sh', 'verify-repository.ps1') -and
    ($_.Name -like '.env*' -or $_.Extension -in @(
        '.kt', '.kts', '.java', '.xml', '.toml', '.json', '.yaml', '.yml', '.properties',
        '.sql', '.js', '.ts', '.tsx', '.sh', '.ps1'
    ))
} | Select-String -Pattern $SecretPattern
$MobileSecretRefs = Get-ChildItem -LiteralPath @(
    (Join-Path $Root 'app-public'),
    (Join-Path $Root 'app-management'),
    (Join-Path $Root 'core')
) -Recurse -File -Include @('*.kt', '*.kts', '*.java', '*.xml') -ErrorAction SilentlyContinue |
    Select-String -Pattern 'SUPABASE_SERVICE_ROLE_KEY'
if ($MobileSecretRefs) {
    $MobileSecretRefs | ForEach-Object { Write-Error $_.ToString() -ErrorAction Continue }
    $Failures.Add('A server-only Supabase credential name is referenced by mobile source')
}
if ($SecretMatches) {
    $SecretMatches | ForEach-Object { Write-Error $_.ToString() -ErrorAction Continue }
    $Failures.Add('A server credential or private key marker exists in distributable source')
}

if ($Failures.Count -gt 0) {
    $Failures | ForEach-Object { Write-Error $_ -ErrorAction Continue }
    throw "Repository contract failed with $($Failures.Count) error(s)."
}

Write-Host 'Repository contract verified: modules, IDs, SDK levels, and v0.4.0 metadata.'
