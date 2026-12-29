# Capy 汉化 · 启动器
# 作用：以调试端口启动 Capy，并拉起注入器；已在运行则直接补注入
param([int]$Port = 9333)

$ErrorActionPreference = "Stop"
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
Add-Type -AssemblyName System.Windows.Forms -ErrorAction SilentlyContinue

function Show-Tip($msg, $title = "Capy 汉化") {
  try { [System.Windows.Forms.MessageBox]::Show($msg, $title) | Out-Null } catch { Write-Host $msg }
}

function Find-CapyExe {
  $cands = @()
  $cands += (Join-Path $env:LOCALAPPDATA "Programs\Capy\Capy.exe")
  $cands += (Join-Path $env:LOCALAPPDATA "Capy\Capy.exe")
  $cands += "C:\Program Files\Capy\Capy.exe"
  foreach ($c in $cands) { if (Test-Path -LiteralPath $c) { return $c } }
  $p = Get-Process Capy -ErrorAction SilentlyContinue | Where-Object { $_.Path } | Select-Object -First 1
  if ($p) { return $p.Path }
  return $null
}

function Test-Cdp {
  try {
    $r = Invoke-RestMethod -Uri ("http://127.0.0.1:" + $Port + "/json/version") -TimeoutSec 2
    return [bool]$r.Browser
  } catch { return $false }
}

$exe = Find-CapyExe
if (-not $exe) {
  Show-Tip "没有找到 Capy 桌面版。`n`n请先安装 Capy（https://capy.ai），再运行本脚本。"
  exit 1
}

# 1) 需要一个带调试端口的 Capy 实例。带调试参数启动在已有实例时无效，因此先关闭再启动
if (-not (Test-Cdp)) {
  $running = Get-Process Capy -ErrorAction SilentlyContinue
  if ($running) {
    $running | Stop-Process -Force -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 2
  }
  Start-Process -FilePath $exe -ArgumentList ("--remote-debugging-port=" + $Port)
  for ($i = 0; $i -lt 60; $i++) {
    Start-Sleep -Milliseconds 500
    if (Test-Cdp) { break }
  }
  if (-not (Test-Cdp)) { Show-Tip "Capy 启动后调试端口没有就绪，请重试一次。"; exit 1 }
}

# 2) 拉起注入器（隐藏窗口；已在跑就不重复启动）
$injector = Join-Path $here "injector.ps1"
$already = Get-CimInstance Win32_Process -Filter "Name = 'powershell.exe'" -ErrorAction SilentlyContinue |
  Where-Object { $_.CommandLine -and $_.CommandLine -like "*injector.ps1*" }
if (-not $already) {
  $argLine = '-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "' + $injector + '" -Port ' + $Port
  Start-Process -FilePath "C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe" `
    -ArgumentList $argLine `
    -WindowStyle Hidden
}

# 3) 把 Capy 窗口提到前台
Start-Sleep -Milliseconds 800
$proc = Get-Process Capy -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 } | Select-Object -First 1
if ($proc) {
  Add-Type @"
using System;
using System.Runtime.InteropServices;
public class CapyZhWin {
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
}
"@
  [CapyZhWin]::ShowWindow($proc.MainWindowHandle, 9) | Out-Null
  [CapyZhWin]::SetForegroundWindow($proc.MainWindowHandle) | Out-Null
}