param(
  [ValidateSet('Development', 'Preview')][string]$Configuration = 'Preview',
  [ValidatePattern('^(arm64-v8a|x86_64)(,(arm64-v8a|x86_64))*$')][string]$Architectures = 'arm64-v8a,x86_64',
  [switch]$SkipPrebuild,
  [ValidateRange(2048, 16384)][int]$JavaHeapMB = 4096,
  [ValidateRange(512, 4096)][int]$JavaMetaspaceMB = 1024,
  [ValidateSet('production', 'preview')][string]$UpdateChannel = 'production'
)
$ErrorActionPreference = 'Stop'
$mobileRoot = Split-Path $PSScriptRoot -Parent
$repoRoot = Split-Path $mobileRoot -Parent
Set-Location -LiteralPath $mobileRoot
if (-not $env:JAVA_HOME) {
  $localJava = Get-ChildItem -LiteralPath (Join-Path $repoRoot '.tools/java') -Directory -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($localJava) { $env:JAVA_HOME = $localJava.FullName }
}
if (-not $env:ANDROID_HOME) { $env:ANDROID_HOME = Join-Path $repoRoot '.tools/android-sdk' }
if (-not $env:JAVA_HOME -or -not (Test-Path -LiteralPath (Join-Path $env:JAVA_HOME 'bin/java.exe'))) { throw 'Set JAVA_HOME to a supported JDK.' }
if (-not (Test-Path -LiteralPath (Join-Path $env:ANDROID_HOME 'platform-tools/adb.exe'))) { throw 'Set ANDROID_HOME to an installed Android SDK.' }
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
$env:Path = "$env:JAVA_HOME\bin;$env:Path"
$env:GRADLE_USER_HOME = Join-Path $repoRoot '.tools/gradle'
$env:EXPO_PUBLIC_DESIGN_PREVIEW = 'false'
$env:EXPO_UPDATE_CHANNEL = $UpdateChannel
try {
  if ($Configuration -eq 'Preview') {
    $signingRoot = Join-Path $repoRoot '.tools/signing'
    New-Item -ItemType Directory -Path $signingRoot -Force | Out-Null
    $passwordPath = Join-Path $signingRoot 'hamid-internal-password.dpapi'
    $env:HAMID_SIGNING_STORE = Join-Path $signingRoot 'hamid-internal.keystore'
    $env:HAMID_SIGNING_ALIAS = 'hamid-internal'
    if (-not (Test-Path -LiteralPath $passwordPath)) {
      if (Test-Path -LiteralPath $env:HAMID_SIGNING_STORE) { throw 'Signing password is missing. Restore the original protected password before building an update.' }
      $randomBytes = [byte[]]::new(32)
      [Security.Cryptography.RandomNumberGenerator]::Fill($randomBytes)
      $password = [Convert]::ToBase64String($randomBytes)
      ConvertTo-SecureString -String $password -AsPlainText -Force | ConvertFrom-SecureString | Set-Content -LiteralPath $passwordPath
    }
    $protected = (Get-Content -LiteralPath $passwordPath -Raw).Trim() | ConvertTo-SecureString
    $env:HAMID_SIGNING_PASSWORD = [Net.NetworkCredential]::new('', $protected).Password
    if (-not (Test-Path -LiteralPath $env:HAMID_SIGNING_STORE)) {
      & "$env:JAVA_HOME/bin/keytool.exe" -genkeypair -keystore $env:HAMID_SIGNING_STORE -alias $env:HAMID_SIGNING_ALIAS -storepass:env HAMID_SIGNING_PASSWORD -keypass:env HAMID_SIGNING_PASSWORD -keyalg RSA -keysize 3072 -validity 10000 -dname 'CN=HAMID OS Internal, O=HAMID OS, C=PK'
      if ($LASTEXITCODE -ne 0) { throw 'Could not generate internal signing identity.' }
    }
  }
  if (-not $SkipPrebuild) {
    # A previous Windows daemon can keep native dependency JARs open across CNG regeneration.
    if ($env:OS -eq 'Windows_NT' -and (Test-Path -LiteralPath 'android/gradlew.bat')) {
      & ./android/gradlew.bat --stop --console=plain | Out-Null
      if ($LASTEXITCODE -ne 0) { throw 'Stop the previous Android build before regenerating native files.' }
      $projectCache = [regex]::Escape((Join-Path $repoRoot '.tools/gradle').Replace('/', '\'))
      Get-CimInstance Win32_Process -Filter "Name='java.exe'" | Where-Object { $_.CommandLine -match $projectCache -and $_.CommandLine -match 'KotlinCompileDaemon' } | ForEach-Object { Stop-Process -Id $_.ProcessId -ErrorAction SilentlyContinue }
    }
    & npx.cmd expo prebuild --platform android --no-install
    if ($LASTEXITCODE -ne 0) { throw 'Expo prebuild failed.' }
  } elseif (-not (Test-Path -LiteralPath 'android/gradlew.bat')) {
    throw 'Generate the native project once before using SkipPrebuild.'
  } elseif ($Configuration -eq 'Preview' -and -not (Select-String -LiteralPath 'android/app/build.gradle' -SimpleMatch 'signingConfigs.hamidInternal' -Quiet)) {
    throw 'Regenerate the native project to configure internal preview signing.'
  }
  $variant = if ($Configuration -eq 'Preview') { 'Release' } else { 'Debug' }
  $gradleMemory = "-Dorg.gradle.jvmargs=-Xmx${JavaHeapMB}m -XX:MaxMetaspaceSize=${JavaMetaspaceMB}m"
  & ./android/gradlew.bat -p android "app:assemble$variant" "-PreactNativeArchitectures=$Architectures" $gradleMemory --max-workers=2 --console=plain
  if ($LASTEXITCODE -ne 0) { throw 'Android compilation failed.' }
  $buildFolder = Join-Path $mobileRoot 'builds'
  New-Item -ItemType Directory -Path $buildFolder -Force | Out-Null
  $name = $Configuration.ToLowerInvariant()
  $sourceApk = Join-Path $mobileRoot "android/app/build/outputs/apk/$($variant.ToLowerInvariant())/app-$($variant.ToLowerInvariant()).apk"
  $targetApk = Join-Path $buildFolder "HAMID-OS-$name.apk"
  Copy-Item -LiteralPath $sourceApk -Destination $targetApk -Force
  Write-Output "Built $targetApk"
  Get-FileHash -LiteralPath $targetApk -Algorithm SHA256
} finally {
  Remove-Item Env:HAMID_SIGNING_PASSWORD -ErrorAction SilentlyContinue
  Remove-Item Env:HAMID_SIGNING_STORE -ErrorAction SilentlyContinue
  Remove-Item Env:HAMID_SIGNING_ALIAS -ErrorAction SilentlyContinue
}
