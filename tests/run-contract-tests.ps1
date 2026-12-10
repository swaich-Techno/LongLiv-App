[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$Root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$Wrapper = Join-Path $Root 'gradlew.bat'
if (Test-Path -LiteralPath $Wrapper -PathType Leaf) {
    $Gradle = $Wrapper
} elseif (Get-Command gradle -ErrorAction SilentlyContinue) {
    $Gradle = 'gradle'
} else {
    throw 'Neither gradlew.bat nor Gradle on PATH was found.'
}

& $Gradle -p (Join-Path $Root 'tests') --no-daemon --stacktrace test
if ($LASTEXITCODE -ne 0) { throw "Contract tests failed with exit code $LASTEXITCODE." }
