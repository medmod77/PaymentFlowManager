# Builds the distribution ZIP that install.bat expects.
#   powershell -ExecutionPolicy Bypass -File scripts\build-package.ps1
#
# Output: PaymentFlowManager-Server2025.zip in the project root.
# The ZIP has a single top folder, the same layout the server installs use.

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

$root = Split-Path -Parent $PSScriptRoot
$packageName = 'PaymentFlowManager-Server2025'
$zipPath = Join-Path $root ($packageName + '.zip')

$required = @(
    'app\server.cjs',
    'app\public\index.html',
    'install.bat',
    'uninstall.bat',
    'PfmLauncher.exe',
    'PfmService.exe',
    'runtime\node.exe'
)

$missing = @()
foreach ($rel in $required) {
    if (-not (Test-Path (Join-Path $root $rel))) { $missing += $rel }
}
if ($missing.Count -gt 0) {
    Write-Host 'Cannot build the package. These files are missing:' -ForegroundColor Red
    $missing | ForEach-Object { Write-Host "  - $_" -ForegroundColor Red }
    Write-Host 'Run scripts\fetch-runtime.ps1 to get runtime\node.exe.' -ForegroundColor Yellow
    exit 1
}

if (Test-Path $zipPath) { Remove-Item $zipPath -Force }

$include = @(
    'app',
    'runtime',
    'install.bat',
    'uninstall.bat',
    'PfmLauncher.exe',
    'PfmService.exe'
)

# Files that never go into the package (user data and helper files).
$excludePatterns = @('*.db', '*.db-shm', '*.db-wal', '.gitkeep')

$zip = [System.IO.Compression.ZipFile]::Open($zipPath, [System.IO.Compression.ZipArchiveMode]::Create)
$count = 0

try {
    foreach ($item in $include) {
        $sourcePath = Join-Path $root $item
        if (-not (Test-Path $sourcePath)) {
            Write-Host "Skipping missing item: $item" -ForegroundColor Yellow
            continue
        }

        if (Test-Path $sourcePath -PathType Leaf) {
            $entryName = "$packageName/$item"
            [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
                $zip, $sourcePath, $entryName,
                [System.IO.Compression.CompressionLevel]::Optimal) | Out-Null
            Write-Host "  + $entryName"
            $count++
            continue
        }

        $files = Get-ChildItem -Path $sourcePath -Recurse -File
        foreach ($file in $files) {
            $skip = $false
            foreach ($pattern in $excludePatterns) {
                if ($file.Name -like $pattern) { $skip = $true; break }
            }
            if ($skip) { continue }

            $relative = $file.FullName.Substring($root.Length + 1).Replace('\', '/')
            $entryName = "$packageName/$relative"
            [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
                $zip, $file.FullName, $entryName,
                [System.IO.Compression.CompressionLevel]::Optimal) | Out-Null
            $count++
        }
    }

    # Root text files: installation guide, readme, and so on.
    foreach ($txt in Get-ChildItem -Path $root -Filter '*.txt' -File) {
        $entryName = "$packageName/" + $txt.Name
        [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
            $zip, $txt.FullName, $entryName,
            [System.IO.Compression.CompressionLevel]::Optimal) | Out-Null
        Write-Host "  + $entryName"
        $count++
    }
}
finally {
    $zip.Dispose()
}

$sizeMb = [math]::Round((Get-Item $zipPath).Length / 1MB, 1)
Write-Host ''
Write-Host "Package built: $zipPath" -ForegroundColor Green
Write-Host "Files: $count   Size: $sizeMb MB" -ForegroundColor Green
