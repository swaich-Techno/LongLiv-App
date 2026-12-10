[CmdletBinding()]
param(
    [string] $OutputDirectory = (Join-Path (Resolve-Path (Join-Path $PSScriptRoot '..')).Path 'artifacts')
)

$ErrorActionPreference = 'Stop'
$Root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
New-Item -ItemType Directory -Force -Path $OutputDirectory | Out-Null

function Find-SdkTool([string] $Name) {
    $Command = Get-Command $Name -ErrorAction SilentlyContinue
    if ($Command) { return $Command.Source }
    $Sdk = if ($env:ANDROID_SDK_ROOT) { $env:ANDROID_SDK_ROOT } else { $env:ANDROID_HOME }
    if (-not $Sdk) { throw "Android SDK is not configured; cannot find $Name." }
    $Tool = Get-ChildItem -LiteralPath $Sdk -Recurse -File -ErrorAction SilentlyContinue |
        Where-Object { $_.Name -in @($Name, "$Name.bat", "$Name.exe") } |
        Sort-Object FullName | Select-Object -Last 1
    if (-not $Tool) { throw "$Name was not found below $Sdk." }
    return $Tool.FullName
}

$ApkAnalyzer = Find-SdkTool 'apkanalyzer'
$ApkSigner = Find-SdkTool 'apksigner'
$Report = Join-Path $OutputDirectory 'verification-report.txt'
Set-Content -LiteralPath $Report -Value ''

function Read-ApkValue([string] $Apk, [string] $Property) {
    $Value = & $ApkAnalyzer manifest $Property $Apk
    if ($LASTEXITCODE -ne 0) { throw "apkanalyzer failed reading $Property from $Apk." }
    return ($Value | Out-String).Trim()
}

function Verify-Apk([string] $SourceApk, [string] $OutputName, [string] $ExpectedApplicationId) {
    if (-not (Test-Path -LiteralPath $SourceApk -PathType Leaf)) { throw "APK is missing: $SourceApk" }
    $Values = @{
        ApplicationId = Read-ApkValue $SourceApk 'application-id'
        VersionName = Read-ApkValue $SourceApk 'version-name'
        VersionCode = Read-ApkValue $SourceApk 'version-code'
        MinSdk = Read-ApkValue $SourceApk 'min-sdk'
        TargetSdk = Read-ApkValue $SourceApk 'target-sdk'
    }
    $Expected = @{
        ApplicationId = $ExpectedApplicationId
        VersionName = '0.4.0-staging'
        VersionCode = '40'
        MinSdk = '26'
        TargetSdk = '36'
    }
    foreach ($Key in $Expected.Keys) {
        if ($Values[$Key] -ne $Expected[$Key]) {
            throw "$OutputName $Key is '$($Values[$Key])'; expected '$($Expected[$Key])'."
        }
    }

    $OutputApk = Join-Path $OutputDirectory $OutputName
    Copy-Item -LiteralPath $SourceApk -Destination $OutputApk -Force
    $SignatureReport = Join-Path $OutputDirectory ($OutputName -replace '\.apk$', '-signature.txt')
    & $ApkSigner verify --verbose --print-certs $OutputApk | Set-Content -LiteralPath $SignatureReport
    if ($LASTEXITCODE -ne 0) { throw "Signature verification failed for $OutputName." }

    $Digest = (Get-FileHash -LiteralPath $OutputApk -Algorithm SHA256).Hash.ToLowerInvariant()
    Set-Content -LiteralPath "$OutputApk.sha256" -Value "$Digest  $OutputName"
    $Line = "$OutputName`: id=$($Values.ApplicationId) versionName=$($Values.VersionName) versionCode=$($Values.VersionCode) minSdk=$($Values.MinSdk) targetSdk=$($Values.TargetSdk) sha256=$Digest"
    Add-Content -LiteralPath $Report -Value $Line
    Write-Host $Line
}

Verify-Apk (Join-Path $Root 'app-public/build/outputs/apk/debug/app-public-debug.apk') `
    'LongLiv_Assist_v0.4.0-debug.apk' 'in.bsocio.longlivassist.staging'
Verify-Apk (Join-Path $Root 'app-management/build/outputs/apk/debug/app-management-debug.apk') `
    'LongLiv_Management_v0.4.0-debug.apk' 'in.bsocio.longlivmanagement.staging'

Write-Host "Verified APKs and SHA-256 sidecars are in $OutputDirectory"
