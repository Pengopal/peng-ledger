$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
. ./signing.ps1
npm ci
if ($LASTEXITCODE) { throw 'npm install failed' }
npm test
if ($LASTEXITCODE) { throw 'Tests failed' }
npm run build
if ($LASTEXITCODE) { throw 'UI build failed' }
npx cap sync android
if ($LASTEXITCODE) { throw 'Sync failed' }
try {
  Push-Location android
  .\gradlew.bat :app:assembleRelease
  if ($LASTEXITCODE) { throw 'Android build failed' }
} finally {
  Pop-Location
  Remove-Item Env:LEDGER_PASSWORD
}
$version=(Get-Content package.json -Raw | ConvertFrom-Json).version
$file="Peng-Ledger-$version.apk"
Copy-Item android/app/build/outputs/apk/release/app-release.apk $file
& "$env:ANDROID_HOME/build-tools/36.0.0/apksigner.bat" verify --print-certs $file
if ($LASTEXITCODE) { throw 'Signature verification failed' }
Get-FileHash $file
