$ErrorActionPreference='Stop'
$folder=Join-Path $HOME '.peng-ledger'
$key=Join-Path $folder 'release.p12'
$pass=Join-Path $folder 'password.dpapi'
if (!(Test-Path $folder)) { New-Item -ItemType Directory $folder | Out-Null }
if (!(Test-Path $key) -and !(Test-Path $pass)) {
  $bytes=New-Object byte[] 32
  [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
  $env:LEDGER_PASSWORD=[Convert]::ToBase64String($bytes)
  ConvertTo-SecureString $env:LEDGER_PASSWORD -AsPlainText -Force | ConvertFrom-SecureString | Set-Content $pass
  keytool -genkeypair -keystore $key -storetype PKCS12 -alias ledger -keyalg RSA -keysize 3072 -validity 12000 -storepass:env LEDGER_PASSWORD -dname 'CN=Peng Ledger,O=Pengopal Technologies'
  if ($LASTEXITCODE) {throw 'Signing setup failed'}
}
if (!(Test-Path $key) -or !(Test-Path $pass)) { throw 'Restore your original release key and password' }
$env:LEDGER_KEY=$key
$env:LEDGER_PASSWORD=[Net.NetworkCredential]::new('',(Get-Content $pass | ConvertTo-SecureString)).Password
