param(
  [Parameter(Mandatory = $true)][ValidateNotNullOrEmpty()][string]$Message,
  [ValidateSet('production', 'preview')][string]$Channel = 'production',
  [switch]$SkipNotification
)
$ErrorActionPreference = 'Stop'
$mobileRoot = Split-Path $PSScriptRoot -Parent
Set-Location -LiteralPath $mobileRoot
$env:EXPO_PUBLIC_DESIGN_PREVIEW = 'false'
$env:EXPO_UPDATE_CHANNEL = $Channel
$env:CI = '1'
# Secret file variables cannot be downloaded during a local EAS Update.
# Fingerprinting still needs the same Android client file used by the APK.
if (-not $env:GOOGLE_SERVICES_JSON) {
  $clientFile = Join-Path $mobileRoot 'google-services.json'
  if (-not (Test-Path -LiteralPath $clientFile -PathType Leaf)) { throw 'Restore google-services.json before publishing: the native fingerprint must match the APK.' }
  $env:GOOGLE_SERVICES_JSON = $clientFile
}
if (-not (Test-Path -LiteralPath $env:GOOGLE_SERVICES_JSON -PathType Leaf)) { throw 'GOOGLE_SERVICES_JSON must point to the Android client configuration used by the APK.' }
$outputFolder = Join-Path $mobileRoot 'builds'
New-Item -ItemType Directory -Path $outputFolder -Force | Out-Null
$resultPath = Join-Path $outputFolder "update-$Channel.json"
$logPath = Join-Path $outputFolder "update-$Channel.log"
# The environment is explicit: SDK 58 does not infer it from the channel.
$cliArgs = @('update', '--channel', $Channel, '--environment', $Channel, '--platform', 'android', '--message', $Message, '--non-interactive', '--json')
$json = & npx.cmd -y eas-cli@latest @cliArgs 2> $logPath
if ($LASTEXITCODE -ne 0) { throw "Update publication failed. Read $logPath before retrying." }
$parsed = ($json -join "`n") | ConvertFrom-Json
$json | Set-Content -LiteralPath $resultPath -Encoding utf8
Write-Output "Published Android improvements to $Channel. Result: $resultPath"
$parsed | Select-Object group, platform, runtimeVersion, id
if ($Channel -eq 'production' -and -not $SkipNotification) {
  & node ../scripts/notify-mobile-update.mjs --source eas --file $resultPath
  if ($LASTEXITCODE -ne 0) { Write-Warning "The update is published. Retry only its alert with: node ../scripts/notify-mobile-update.mjs --source eas --file $resultPath" }
}
