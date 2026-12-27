# Capy 汉化 · 一键安装（只在桌面建快捷方式，不改系统设置）
$ErrorActionPreference = "Stop"
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$target = Join-Path $here "src\start-capy-zh.ps1"
$capy = Join-Path $env:LOCALAPPDATA "Programs\Capy\Capy.exe"
if (-not (Test-Path -LiteralPath $target)) { Write-Host "缺少 src\start-capy-zh.ps1"; exit 1 }

$desktop = [Environment]::GetFolderPath("Desktop")
$lnkPath = Join-Path $desktop "Capy 汉化版.lnk"
$ws = New-Object -ComObject WScript.Shell
$lnk = $ws.CreateShortcut($lnkPath)
$lnk.TargetPath = "C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe"
$lnk.Arguments = '-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "' + $target + '"'
$lnk.WorkingDirectory = $here
if (Test-Path -LiteralPath $capy) { $lnk.IconLocation = $capy + ",0" }
$lnk.Save()

Write-Host ""
Write-Host "已创建桌面快捷方式：Capy 汉化版" -ForegroundColor Green
Write-Host "以后从桌面这个图标启动 Capy 即可（会自动开启汉化）。"
Write-Host ""
Write-Host "目录：$lnkPath"