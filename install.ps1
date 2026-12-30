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

# 给快捷方式写入自定义 AppUserModelID：固定到「开始」时 Windows 按它归类应用，
# 不设的话会被认成原版 Capy（原版快捷方式带 ai.capy.desktop），固定出来就是原版
$CZH_AUMID = "CapyZh.Desktop"
try {
  $aumidSrc = @'
using System;
using System.Runtime.InteropServices;
public static class CapyZhAumid {
  [StructLayout(LayoutKind.Sequential)] struct PropertyKey { public Guid fmtid; public uint pid; }
  [StructLayout(LayoutKind.Explicit)] struct PropVariant { [FieldOffset(0)] public ushort vt; [FieldOffset(8)] public IntPtr pointerValue; }
  [ComImport, Guid("886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IPropertyStore {
    uint GetCount();
    void GetAt(uint iProp, out PropertyKey pkey);
    void GetValue(ref PropertyKey key, out PropVariant pv);
    void SetValue(ref PropertyKey key, ref PropVariant pv);
    void Commit();
  }
  [DllImport("shell32.dll", CharSet = CharSet.Unicode, PreserveSig = false)]
  static extern void SHGetPropertyStoreFromParsingName(string path, IntPtr pbc, int flags, ref Guid riid, out IPropertyStore store);
  public static void Set(string lnkPath, string aumid) {
    Guid iid = new Guid("886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99");
    IPropertyStore store;
    SHGetPropertyStoreFromParsingName(lnkPath, IntPtr.Zero, 2, ref iid, out store);
    PropertyKey key = new PropertyKey();
    key.fmtid = new Guid("9F4C2855-9F79-4B39-A8D0-E1D42DE1D5F3");
    key.pid = 5;
    PropVariant pv = new PropVariant();
    pv.vt = 31;
    pv.pointerValue = Marshal.StringToCoTaskMemUni(aumid);
    try { store.SetValue(ref key, ref pv); store.Commit(); }
    finally { Marshal.FreeCoTaskMem(pv.pointerValue); Marshal.ReleaseComObject(store); }
  }
}
'@
  Add-Type -TypeDefinition $aumidSrc -ErrorAction Stop
} catch {}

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
  try { if ("CapyZhAumid" -as [type]) { [CapyZhAumid]::Set($lnkPath, $CZH_AUMID) } } catch {}
}

# 桌面「Capy 汉化版」
$desktop = [Environment]::GetFolderPath("Desktop")
$lnkPath = Join-Path $desktop "Capy 汉化版.lnk"
Set-CapyZhShortcut $lnkPath

# 开始菜单：原版的「Capy」快捷方式先备份成「Capy 原版」，再删掉它，
# 只保留带独立 AppUserModelID 的「Capy 汉化版」，固定到开始时显示的就是汉化版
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
  try { Remove-Item -LiteralPath $startLnk -Force -ErrorAction SilentlyContinue } catch {}
}
Set-CapyZhShortcut $startZhLnk

Write-Host ""
Write-Host "已创建快捷方式：桌面「Capy 汉化版」、开始菜单「Capy 汉化版」（原版快捷方式为「Capy 原版」）" -ForegroundColor Green
if (-not $capy) {
  Write-Host "提示：没有找到 Capy 桌面版，快捷方式暂时使用 PowerShell 默认图标。" -ForegroundColor Yellow
  Write-Host "如尚未安装，请先安装 Capy（https://capy.ai）；装好后重新运行 install.ps1 即可换成 Capy 图标。"
}
Write-Host "以后从桌面或开始菜单里的「Capy 汉化版」启动即可（会自动开启汉化）。"
Write-Host ""
Write-Host "目录：$lnkPath"
