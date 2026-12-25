<#
.SYNOPSIS
  Compiles the native x64 Windows WebView2 host (`KetXeChayChamCong.exe`) using built-in
  .NET Framework csc.exe (zero bloated runtimes) and stages `store_msix\App\`.
#>
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$csc = "C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
if (-not (Test-Path $csc)) { throw "csc.exe not found at $csc" }

$wvPkg = Join-Path $root "vendor\webview2\pkg"
$wvCore = Join-Path $wvPkg "lib\net462\Microsoft.Web.WebView2.Core.dll"
$wvWinForms = Join-Path $wvPkg "lib\net462\Microsoft.Web.WebView2.WinForms.dll"
$wvLoader = Join-Path $wvPkg "runtimes\win-x64\native\WebView2Loader.dll"

foreach ($f in @($wvCore, $wvWinForms, $wvLoader)) {
    if (-not (Test-Path $f)) { throw "Missing WebView2 SDK file: $f" }
}

$appDir = Join-Path $root "store_msix\App"
if (Test-Path $appDir) { Remove-Item $appDir -Recurse -Force }
New-Item -ItemType Directory -Path $appDir -Force | Out-Null

$exePath = Join-Path $appDir "KetXeChayChamCong.exe"
$icoPath = Join-Path $root "assets\app.ico"
$manifestPath = Join-Path $root "host\app.manifest"
$progCs = Join-Path $root "host\Program.cs"
$asmCs = Join-Path $root "host\AssemblyInfo.cs"

Write-Host "Compiling native x64 host -> $exePath ..." -ForegroundColor Cyan
& $csc `
    /nologo `
    /target:winexe `
    /platform:x64 `
    /optimize+ `
    /highentropyva+ `
    /out:$exePath `
    /win32icon:$icoPath `
    /win32manifest:$manifestPath `
    /reference:System.dll `
    /reference:System.Drawing.dll `
    /reference:System.Windows.Forms.dll `
    /reference:$wvCore `
    /reference:$wvWinForms `
    $progCs $asmCs

if ($LASTEXITCODE -ne 0) { throw "csc.exe failed with exit code $LASTEXITCODE" }

Copy-Item $wvCore $appDir
Copy-Item $wvWinForms $appDir
Copy-Item $wvLoader $appDir
Copy-Item $icoPath $appDir
Copy-Item (Join-Path $root "LICENSE") $appDir
Copy-Item (Join-Path $root "THIRD_PARTY_NOTICES.txt") $appDir
Copy-Item (Join-Path $root "web") (Join-Path $appDir "web") -Recurse

# Also place portable copy in release\portable
$portDir = Join-Path $root "release\KetXeChayChamCong_Portable"
if (Test-Path $portDir) { Remove-Item $portDir -Recurse -Force }
Copy-Item $appDir $portDir -Recurse

$totalBytes = (Get-ChildItem $appDir -Recurse -File | Measure-Object -Property Length -Sum).Sum
Write-Host ("SUCCESS: Built app in $appDir (Total size: {0:N2} MB)" -f ($totalBytes / 1MB)) -ForegroundColor Green
