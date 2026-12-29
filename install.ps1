# Capy 汉化 · 一键安装（只在桌面建快捷方式，不改系统设置）
$ErrorActionPreference = "Stop"
$here = Split-Path -Parent $MyInvocation.MyCommand.Path

$required = @("src\start-capy-zh.ps1", "src\injector.ps1", "src\dict.json", "src\inject.js")
$missing = @()
foreach ($rel in $required) {
  if (-not (Test-Path -LiteralPath (Join-Path $here $rel))) { $missing += $rel }
}
if ($missing.Count -gt 0) {
  Write-Host ("缺少必需文件：" + ($missing -join "、")) -ForegroundColor Red
  Write-Host "请重新下载完整仓库（不要只复制 install.ps1）。"
  exit 1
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

$target = Join-Path $here "src\start-capy-zh.ps1"
$capy = Find-CapyExe

$desktop = [Environment]::GetFolderPath("Desktop")
$lnkPath = Join-Path $desktop "Capy 汉化版.lnk"
$ws = New-Object -ComObject WScript.Shell
$lnk = $ws.CreateShortcut($lnkPath)
$psArgs = '-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "' + $target + '"'
$conhost = Join-Path $env:SystemRoot "System32\conhost.exe"
if (([Environment]::OSVersion.Version.Build -ge 22000) -and (Test-Path -LiteralPath $conhost)) {
  # Windows 11 默认用 Windows Terminal 承载控制台，会无视 -WindowStyle Hidden；由 conhost 无头启动才能真正隐藏
  $lnk.TargetPath = $conhost
  $lnk.Arguments = '--headless powershell.exe ' + $psArgs
} else {
  $lnk.TargetPath = Join-Path $env:SystemRoot "System32\WindowsPowerShell\v1.0\powershell.exe"
  $lnk.Arguments = $psArgs
}
$lnk.WorkingDirectory = $here
if ($capy) { $lnk.IconLocation = $capy + ",0" }
$lnk.Save()

Write-Host ""
Write-Host "已创建桌面快捷方式：Capy 汉化版" -ForegroundColor Green
if (-not $capy) {
  Write-Host "提示：没有找到 Capy 桌面版，快捷方式暂时使用 PowerShell 默认图标。" -ForegroundColor Yellow
  Write-Host "如尚未安装，请先安装 Capy（https://capy.ai）；装好后重新运行 install.ps1 即可换成 Capy 图标。"
}
Write-Host "以后从桌面这个图标启动 Capy 即可（会自动开启汉化）。"
Write-Host ""
Write-Host "目录：$lnkPath"
