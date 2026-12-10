[CmdletBinding()]
param(
    [string] $OutputDirectory = (Join-Path (Resolve-Path (Join-Path $PSScriptRoot '..')).Path 'artifacts')
)

$ErrorActionPreference = 'Stop'
$Root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
& (Join-Path $PSScriptRoot 'verify-repository.ps1')

$Wrapper = Join-Path $Root 'gradlew.bat'
if (Test-Path -LiteralPath $Wrapper -PathType Leaf) {
    $Gradle = $Wrapper
} elseif (Get-Command gradle -ErrorAction SilentlyContinue) {
    $Gradle = 'gradle'
} else {
    throw 'Neither gradlew.bat nor Gradle on PATH was found.'
}

$Tasks = @(
    '--no-daemon', '--no-build-cache', '--no-watch-fs', '--stacktrace',
    ':app-public:lintDebug',
    ':app-management:lintDebug',
    ':core:common:lintDebug',
    ':core:designsystem:lintDebug',
    ':app-public:testDebugUnitTest',
    ':app-management:testDebugUnitTest',
    ':core:common:testDebugUnitTest',
    ':core:designsystem:testDebugUnitTest',
    ':app-public:assembleDebug',
    ':app-management:assembleDebug'
)
& $Gradle @Tasks
if ($LASTEXITCODE -ne 0) { throw "Gradle failed with exit code $LASTEXITCODE." }

& (Join-Path $PSScriptRoot 'verify-apks.ps1') -OutputDirectory $OutputDirectory
