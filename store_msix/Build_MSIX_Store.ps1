<#
.SYNOPSIS
  Packs `store_msix` into an official Microsoft Store `.msix` package using `makeappx.exe`
  and runs a Windows Defender malware scan (`MpCmdRun.exe`).
#>
param(
    [string]$OutputMsix = "..\release\KetXeChayChamCong_v1.2.0_x64.msix"
)

$ErrorActionPreference = "Stop"
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$manifest = Join-Path $scriptDir "AppxManifest.xml"
$appExe = Join-Path $scriptDir "App\KetXeChayChamCong.exe"

if (-not (Test-Path $manifest)) { throw "Missing AppxManifest.xml at $manifest" }
if (-not (Test-Path $appExe)) {
    throw "Missing App\KetXeChayChamCong.exe. Run tools\Build_Game.ps1 first."
}

$makeappx = @(
    (Get-Item "C:\Program Files (x86)\Windows Kits\10\bin\*\x64\makeappx.exe" -ErrorAction SilentlyContinue),
    (Get-Item "$env:LOCALAPPDATA\ViPDF_Tools\WindowsSDKBuildTools\bin\*\x64\makeappx.exe" -ErrorAction SilentlyContinue)
) | Where-Object { $_ } | Sort-Object FullName -Descending | Select-Object -First 1

if (-not $makeappx) {
    throw "makeappx.exe not found! Install Windows 11 SDK via: winget install Microsoft.WindowsSDK.10.0.26100"
}

$outFull = [System.IO.Path]::GetFullPath((Join-Path $scriptDir $OutputMsix))
$outDir = Split-Path -Parent $outFull
if (-not (Test-Path $outDir)) { New-Item -ItemType Directory -Path $outDir -Force | Out-Null }

$stageDir = Join-Path $env:TEMP ("ketxe_msix_stage_" + [guid]::NewGuid().ToString("N").Substring(0, 8))
New-Item -ItemType Directory -Path $stageDir -Force | Out-Null

try {
    Copy-Item $manifest $stageDir
    Copy-Item (Join-Path $scriptDir "Assets") $stageDir -Recurse
    Copy-Item (Join-Path $scriptDir "App") $stageDir -Recurse

    # Remove StoreListing-only helper image from inside the MSIX binary
    $listingIcon = Join-Path $stageDir "Assets\StoreListing_Icon_300x300.png"
    if (Test-Path $listingIcon) { Remove-Item $listingIcon -Force }

    Write-Host "Packing MSIX with $($makeappx.FullName) ..." -ForegroundColor Cyan
    & $makeappx.FullName pack /d $stageDir /p $outFull /o
    if ($LASTEXITCODE -ne 0) { throw "makeappx pack failed with ExitCode $LASTEXITCODE" }

    $sizeMB = (Get-Item $outFull).Length / 1MB
    Write-Host ("SUCCESS: Built Microsoft Store MSIX at $outFull ({0:N2} MB)" -f $sizeMB) -ForegroundColor Green

    $defender = "C:\Program Files\Windows Defender\MpCmdRun.exe"
    if (Test-Path $defender) {
        Write-Host "Running Windows Defender scan on $outFull ..." -ForegroundColor Cyan
        & $defender -Scan -ScanType 3 -File $outFull
        if ($LASTEXITCODE -ne 0) { throw "Windows Defender scan reported issue (ExitCode $LASTEXITCODE)" }
        Write-Host "Defender scan clean (0 threats)." -ForegroundColor Green
    }
} finally {
    Remove-Item $stageDir -Recurse -Force -ErrorAction SilentlyContinue
}
