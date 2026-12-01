# Builds a clean zip for Chrome Web Store upload, containing only the files the extension needs.
# Usage (from this folder):  powershell -ExecutionPolicy Bypass -File .\package-store.ps1
# Writes entries with forward slashes (Compress-Archive in Windows PowerShell 5.1 uses
# backslashes, which the Chrome Web Store and non-Windows tools can reject).

$ErrorActionPreference = 'Stop'
Set-Location -Path $PSScriptRoot
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

$version = (Get-Content -Raw -Path 'manifest.json' | ConvertFrom-Json).version
$outDir = Join-Path $PSScriptRoot 'store-assets'
$out = Join-Path $outDir "resumematch-v$version.zip"
$include = @('manifest.json', 'service-worker.js', 'LICENSE', 'sidepanel', 'lib', 'icons')

New-Item -ItemType Directory -Force -Path $outDir | Out-Null
if (Test-Path $out) { Remove-Item -Force $out }

$files = foreach ($item in $include) {
    if (Test-Path $item -PathType Container) { Get-ChildItem -Recurse -File -Path $item }
    else { Get-Item $item }
}

$zip = [System.IO.Compression.ZipFile]::Open($out, [System.IO.Compression.ZipArchiveMode]::Create)
try {
    foreach ($f in $files) {
        $rel = $f.FullName.Substring($PSScriptRoot.Length + 1).Replace('\', '/')
        [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $f.FullName, $rel, [System.IO.Compression.CompressionLevel]::Optimal) | Out-Null
    }
} finally {
    $zip.Dispose()
}

$size = [math]::Round((Get-Item $out).Length / 1KB, 1)
Write-Host "Packaged $out ($size KB, $($files.Count) files)"
