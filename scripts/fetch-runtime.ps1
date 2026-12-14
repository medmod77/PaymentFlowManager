# Downloads a portable Node.js node.exe into runtime\
# Only needed once, after cloning the repository.
#   powershell -ExecutionPolicy Bypass -File scripts\fetch-runtime.ps1

$ErrorActionPreference = 'Stop'

$version = 'v24.21.0'
$root = Split-Path -Parent $PSScriptRoot
$runtimeDir = Join-Path $root 'runtime'
$target = Join-Path $runtimeDir 'node.exe'
$url = "https://nodejs.org/dist/$version/win-x64/node.exe"

if (Test-Path $target) {
    Write-Host "runtime\node.exe already exists. Delete it first to download again." -ForegroundColor Yellow
    exit 0
}

if (-not (Test-Path $runtimeDir)) {
    New-Item -ItemType Directory -Path $runtimeDir | Out-Null
}

Write-Host "Downloading Node.js $version (about 90 MB)..." -ForegroundColor Cyan
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
Invoke-WebRequest -Uri $url -OutFile $target -UseBasicParsing

$size = [math]::Round((Get-Item $target).Length / 1MB, 1)
Write-Host "Saved $target ($size MB)" -ForegroundColor Green
& $target --version
