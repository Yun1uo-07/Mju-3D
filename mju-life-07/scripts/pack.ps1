$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
python scripts/plans076.py
if ($LASTEXITCODE) {throw 'teaching map failed'}
python scripts/shots.py
if ($LASTEXITCODE) {throw 'field map build failed'}
python scripts/community-audit.py
if ($LASTEXITCODE) {throw 'building audit failed'}
node scripts/album-halls.mjs
if ($LASTEXITCODE) {throw 'atrium gallery build failed'}
node scripts/album-field.mjs
if ($LASTEXITCODE) {throw 'gallery build failed'}
node scripts/overview.mjs
if ($LASTEXITCODE) {throw 'photo guide build failed'}
node scripts/shoot-072.mjs
if ($LASTEXITCODE) {throw 'survey page failed'}
node scripts/visit.mjs
if ($LASTEXITCODE) {throw 'photo checklist build failed'}
node build.mjs
if ($LASTEXITCODE) { throw 'bundle failed' }
$compiler = Join-Path $env:windir 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
& $compiler /nologo /target:winexe /platform:anycpu /codepage:65001 /optimize+ /reference:System.Windows.Forms.dll /resource:dist\MJU-Life.html,game /out:dist\MJU-Life.exe scripts\Launcher.cs
if ($LASTEXITCODE) { throw 'launcher failed' }
$exe = (Resolve-Path 'dist\MJU-Life.exe').Path
$p = Start-Process -FilePath $exe -WindowStyle Hidden -ArgumentList '--extract-only' -PassThru -Wait
if ($p.ExitCode) { throw 'extraction failed' }
$again = Start-Process -FilePath $exe -WindowStyle Hidden -ArgumentList '--extract-only' -PassThru -Wait
if ($again.ExitCode) { throw 'repeat launch failed' }
$extracted = Join-Path $env:LOCALAPPDATA 'MjuLife06\MJU-Life.html'
if ((Get-FileHash $extracted).Hash -ne (Get-FileHash 'dist\MJU-Life.html').Hash) { throw 'extracted file mismatch' }
if ((Get-AuthenticodeSignature 'runtime\node.exe').Status -ne 'Valid') { throw 'invalid runtime signature' }
python -X utf8 scripts/archive.py
if ($LASTEXITCODE) { throw 'archive failed' }
Get-ChildItem dist | Select-Object Name,Length
