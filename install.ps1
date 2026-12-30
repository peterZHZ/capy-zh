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

$psArgs = '-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "' + $target + '"'
$conhost = Join-Path $env:SystemRoot "System32\conhost.exe"
$useConhost = ([Environment]::OSVersion.Version.Build -ge 22000) -and (Test-Path -LiteralPath $conhost)
$ws = New-Object -ComObject WScript.Shell

# 编译一个无窗口的启动器 exe。直接以 conhost/powershell 为快捷方式目标时，Windows 会把快捷方式归到系统程序上，
# 固定到「开始」会认成别的应用（表现为固定出来的是原版 Capy）；有自己的 exe 后固定行为就正常了
$launcher = Join-Path $here "capy-zh-launcher.exe"
$launcherOk = $false
try {
  $launcherSrc = @'
using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Text;
public static class CapyZhLauncher {
  public static int Main(string[] args) {
    try {
      string dir = Path.GetDirectoryName(Assembly.GetExecutingAssembly().Location);
      string script = Path.Combine(Path.Combine(dir, "src"), "start-capy-zh.ps1");
      var sb = new StringBuilder();
      sb.Append("-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File \"");
      sb.Append(script);
      sb.Append("\"");
      foreach (string a in args) {
        sb.Append(" \"");
        sb.Append(a.Replace("\"", "\"\""));
        sb.Append("\"");
      }
      var psi = new ProcessStartInfo("powershell.exe", sb.ToString());
      psi.UseShellExecute = false;
      psi.CreateNoWindow = true;
      psi.WindowStyle = ProcessWindowStyle.Hidden;
      psi.WorkingDirectory = dir;
      Process.Start(psi);
    } catch {}
    return 0;
  }
}
'@
  if (Test-Path -LiteralPath $launcher) { Remove-Item -LiteralPath $launcher -Force -ErrorAction SilentlyContinue }
  Add-Type -TypeDefinition $launcherSrc -OutputAssembly $launcher -OutputType WindowsApplication -ErrorAction Stop
  $launcherOk = Test-Path -LiteralPath $launcher
} catch { $launcherOk = $false }

function Set-CapyZhShortcut([string]$lnkPath) {
  $lnk = $ws.CreateShortcut($lnkPath)
  if ($launcherOk) {
    $lnk.TargetPath = $launcher
    $lnk.Arguments = ""
  } elseif ($useConhost) {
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
}

# 桌面「Capy 汉化版」
$desktop = [Environment]::GetFolderPath("Desktop")
$lnkPath = Join-Path $desktop "Capy 汉化版.lnk"
Set-CapyZhShortcut $lnkPath

# 开始菜单：把原来指向 Capy.exe 的「Capy」快捷方式也接到启动器上，
# 从开始菜单照旧点 Capy 就能带汉化启动（原快捷方式备份为「Capy 原版」）
$programs = [Environment]::GetFolderPath("Programs")
$startLnk = Join-Path $programs "Capy.lnk"
$startZhLnk = Join-Path $programs "Capy 汉化版.lnk"
if (Test-Path -LiteralPath $startLnk) {
  try {
    $old = $ws.CreateShortcut($startLnk)
    if ($old.TargetPath -and ($old.TargetPath -notmatch "conhost\.exe$") -and ($old.TargetPath -notmatch "powershell\.exe$") -and ($old.TargetPath -notmatch "capy-zh-launcher\.exe$")) {
      Copy-Item -LiteralPath $startLnk -Destination (Join-Path $programs "Capy 原版.lnk") -Force
    }
  } catch {}
}
Set-CapyZhShortcut $startLnk
Set-CapyZhShortcut $startZhLnk

Write-Host ""
Write-Host "已创建快捷方式：桌面「Capy 汉化版」、开始菜单「Capy」与「Capy 汉化版」" -ForegroundColor Green
if (-not $capy) {
  Write-Host "提示：没有找到 Capy 桌面版，快捷方式暂时使用 PowerShell 默认图标。" -ForegroundColor Yellow
  Write-Host "如尚未安装，请先安装 Capy（https://capy.ai）；装好后重新运行 install.ps1 即可换成 Capy 图标。"
}
Write-Host "以后从桌面或开始菜单里的 Capy 图标启动即可（会自动开启汉化）。"
Write-Host ""
Write-Host "目录：$lnkPath"
