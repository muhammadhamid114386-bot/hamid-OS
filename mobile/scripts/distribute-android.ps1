param(
  [string]$ApkPath = '',
  [Parameter(Mandatory = $true)][ValidateNotNullOrEmpty()][string]$ReleaseNotesFile,
  [string]$TestersFile = '',
  [string]$Groups = '',
  [switch]$SkipNotification
)
$ErrorActionPreference = 'Stop'
$mobileRoot = Split-Path $PSScriptRoot -Parent
Set-Location -LiteralPath $mobileRoot
if (-not $ApkPath) { $ApkPath = Join-Path $mobileRoot 'builds/HAMID-OS-preview.apk' }
if (-not (Test-Path -LiteralPath $ApkPath -PathType Leaf)) { throw 'Build the signed APK before distributing it.' }
if (-not (Test-Path -LiteralPath $ReleaseNotesFile -PathType Leaf)) { throw 'Provide a release notes text file.' }
if (([bool]$TestersFile) -eq ([bool]$Groups)) { throw 'Provide either an authorized testers file or a tester group.' }
if ($TestersFile -and -not (Test-Path -LiteralPath $TestersFile -PathType Leaf)) { throw 'The authorized testers file does not exist.' }
$outputFolder = Join-Path $mobileRoot 'builds'
New-Item -ItemType Directory -Path $outputFolder -Force | Out-Null
$resultPath = Join-Path $outputFolder 'firebase-release.json'
$logPath = Join-Path $outputFolder 'firebase-distribution.log'
$cliArgs = @('appdistribution:distribute', $ApkPath, '--app', '1:494484008412:android:d7e80c6e8667a603cbb319', '--project', 'hamid-os-4386-5a819', '--release-notes-file', $ReleaseNotesFile, '--non-interactive', '--json')
if ($TestersFile) { $cliArgs += @('--testers-file', $TestersFile) }
if ($Groups) { $cliArgs += @('--groups', $Groups) }
# Invites and release emails go only to the supplied, authorized testers.
$json = & npx.cmd -y firebase-tools@latest @cliArgs 2> $logPath
if ($LASTEXITCODE -ne 0) { throw "Firebase distribution failed. Read $logPath before retrying." }
$parsed = ($json -join "`n") | ConvertFrom-Json
$json | Set-Content -LiteralPath $resultPath -Encoding utf8
Write-Output "Distributed the Android release. Result: $resultPath"
# Do not print the temporary, signed binaryDownloadUri.
$parsed.result | Select-Object displayVersion, buildVersion, testingUri, firebaseConsoleUri
if (-not $SkipNotification) {
  & node ../scripts/notify-mobile-update.mjs --source firebase --file $resultPath
  if ($LASTEXITCODE -ne 0) { Write-Warning "The APK is distributed. Retry only its alert with: node ../scripts/notify-mobile-update.mjs --source firebase --file $resultPath" }
}
