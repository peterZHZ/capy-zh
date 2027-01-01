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

function Get-PortOwnerPid([int]$p) {
  # 只看 IPv4 监听：Capy 用 --remote-debugging-address=127.0.0.1 绑定 IPv4，
  # 浏览器等其他程序监听在 ::1 上并不冲突，不能误判成端口被占
  try {
    $conns = @(Get-NetTCPConnection -LocalPort $p -State Listen -ErrorAction SilentlyContinue)
    if ($conns.Count -gt 0) {
      $v4 = $conns | Where-Object { $_.LocalAddress -eq "127.0.0.1" -or $_.LocalAddress -eq "0.0.0.0" } | Select-Object -First 1
      if ($v4) { return [int]$v4.OwningProcess }
      return 0
    }
  } catch {}
  try {
    $line = netstat -ano | Select-String -Pattern ("^\s*TCP\s+(?:127\.0\.0\.1|0\.0\.0\.0):" + $p + "\s+\S+\s+LISTENING\s+(\d+)") | Select-Object -First 1
    if ($line -and $line.Matches.Count -gt 0) { return [int]$line.Matches[0].Groups[1].Value }
  } catch {}
  return 0
}

function Test-PortFreeV4([int]$p) {
  try {
    $conns = @(Get-NetTCPConnection -LocalPort $p -State Listen -ErrorAction SilentlyContinue | Where-Object { $_.LocalAddress -eq "127.0.0.1" -or $_.LocalAddress -eq "0.0.0.0" })
    return ($conns.Count -eq 0)
  } catch { return $true }
}

function Test-Cdp {
  try {
    $list = Invoke-RestMethod -Uri ("http://127.0.0.1:" + $Port + "/json/list") -TimeoutSec 2
    return [bool]($list | Where-Object { $_.type -eq "page" -and $_.url -like "capy://app*" } | Select-Object -First 1)
  } catch { return $false }
}

$exe = Find-CapyExe
if (-not $exe) {
  Show-Tip "没有找到 Capy 桌面版。`n`n请先安装 Capy（https://capy.ai），再运行本脚本。"
  exit 1
}

# 1) 需要一个带调试端口的 Capy 实例。带调试参数启动在已有实例时无效，因此先关闭再启动
if (-not (Test-Cdp)) {
  # 端口被其他程序占用时不要强行启动，也不要去杀无关进程
  $ownerPid = Get-PortOwnerPid $Port
  if ($ownerPid -gt 0) {
    $owner = Get-Process -Id $ownerPid -ErrorAction SilentlyContinue
    if ($owner -and $owner.ProcessName -ne "Capy") {
      Show-Tip ("端口 " + $Port + " 已被其他程序占用（" + $owner.ProcessName + "）。`n`n请关闭该程序，或用 -Port 指定其他端口后重试。")
      exit 1
    }
    # 属主查不到：被杀进程留下的残留 IPv4 监听，重启 Capy 也不会释放，自动换下一个空闲端口
    if (-not $owner) {
      for ($p = $Port + 1; $p -le $Port + 30; $p++) {
        if (Test-PortFreeV4 $p) { $Port = $p; break }
      }
    }
  }
  $running = Get-Process Capy -ErrorAction SilentlyContinue
  if ($running) {
    $answer = [System.Windows.Forms.DialogResult]::Yes
    try {
      $answer = [System.Windows.Forms.MessageBox]::Show(
        "需要重启已运行的 Capy 才能启用调试端口（未保存的内容请先保存）。`n`n现在重启？",
        "Capy 汉化",
        [System.Windows.Forms.MessageBoxButtons]::YesNo,
        [System.Windows.Forms.MessageBoxIcon]::Question
      )
    } catch {}
    if ($answer.ToString() -ne "Yes") {
      Show-Tip "已取消：需要带调试端口启动 Capy 才能汉化。"
      exit 1
    }
    $running | ForEach-Object { try { $_.CloseMainWindow() | Out-Null } catch {} }
    for ($i = 0; $i -lt 15; $i++) {
      Start-Sleep -Milliseconds 300
      if (-not (Get-Process Capy -ErrorAction SilentlyContinue)) { break }
    }
    $still = Get-Process Capy -ErrorAction SilentlyContinue
    if ($still) { $still | Stop-Process -Force -ErrorAction SilentlyContinue; Start-Sleep -Seconds 1 }
  }
  # 托盘右键菜单是主进程的原生菜单：启动器用 --inspect 打开主进程调试端口，注入器连上去包装 Menu.buildFromTemplate。
  # Capy 关掉了 Electron 的 EnableNodeCliInspectArguments fuse，这里启动前把 exe 里的这一个开关位翻回 1（只改 1 个字节；
  # Capy 自动更新后 exe 会还原，下次从启动器启动时会再翻一次）
  $inspectOk = $false
  try {
    if (-not ("CapyZhFuse" -as [type])) {
      Add-Type -TypeDefinition @"
using System;
using System.IO;
using System.Text;
public static class CapyZhFuse {
  public static string EnableInspect(string path) {
    byte[] buf = File.ReadAllBytes(path);
    byte[] s = Encoding.ASCII.GetBytes("dL7pKGdnNz796PbbjQWNKmHXBZaB9tsX");
    int found = -1;
    for (int i = buf.Length - s.Length; i >= 0; i--) {
      bool ok = true;
      for (int j = 0; j < s.Length; j++) { if (buf[i + j] != s[j]) { ok = false; break; } }
      if (ok) { found = i; break; }
    }
    if (found < 0) { return "no-sentinel"; }
    int verOff = found + s.Length;
    if (buf[verOff] != 1) { return "unknown-version"; }
    int wireLen = buf[verOff + 1];
    if (wireLen < 4) { return "short-wire"; }
    int idx = verOff + 2 + 3;
    if (buf[idx] == 0x31) { return "already"; }
    buf[idx] = 0x31;
    File.WriteAllBytes(path, buf);
    return "flipped";
  }
}
"@
    }
    $fuseState = [CapyZhFuse]::EnableInspect($exe)
    $inspectOk = ($fuseState -eq "flipped" -or $fuseState -eq "already")
  } catch { $inspectOk = $false }
  # 用 CreateProcess(CREATE_NO_WINDOW) 启动 Capy：不继承启动器控制台，也不受 Windows Terminal 影响
  $capyArgs = "--remote-debugging-port=" + $Port + " --remote-debugging-address=127.0.0.1"
  if ($inspectOk) { $capyArgs += " --inspect=127.0.0.1:" + ($Port + 100) }
  $launched = $false
  try {
    if (-not ("CapyZhSpawner" -as [type])) {
      Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public static class CapyZhSpawner {
  [StructLayout(LayoutKind.Sequential, CharSet=CharSet.Unicode)]
  public struct STARTUPINFO {
    public int cb; public string lpReserved; public string lpDesktop; public string lpTitle;
    public int dwX, dwY, dwXSize, dwYSize, dwXCountChars, dwYCountChars, dwFillAttribute, dwFlags;
    public short wShowWindow, cbReserved2; public IntPtr lpReserved2, hStdInput, hStdOutput, hStdError;
  }
  [StructLayout(LayoutKind.Sequential)]
  public struct PROCESS_INFORMATION { public IntPtr hProcess, hThread; public int dwProcessId, dwThreadId; }
  [StructLayout(LayoutKind.Sequential)]
  public struct SECURITY_ATTRIBUTES { public int nLength; public IntPtr lpSecurityDescriptor; public bool bInheritHandle; }
  [DllImport("kernel32.dll", CharSet=CharSet.Unicode, SetLastError=true)]
  public static extern IntPtr CreateFile(string name, uint access, uint share, ref SECURITY_ATTRIBUTES sa, uint disp, uint flags, IntPtr template);
  [DllImport("kernel32.dll", CharSet=CharSet.Unicode, SetLastError=true)]
  public static extern bool CreateProcess(string app, string cmd, IntPtr pa, IntPtr ta, bool inherit, uint flags, IntPtr env, string cwd, ref STARTUPINFO si, out PROCESS_INFORMATION pi);
  [DllImport("kernel32.dll")] public static extern bool CloseHandle(IntPtr h);
  public static bool Start(string exe, string args, string outLog, string errLog) {
    var sa = new SECURITY_ATTRIBUTES(); sa.nLength = Marshal.SizeOf(sa); sa.bInheritHandle = true;
    IntPtr hOut = CreateFile(outLog, 0x40000000, 7, ref sa, 2, 0x80, IntPtr.Zero);
    IntPtr hErr = CreateFile(errLog, 0x40000000, 7, ref sa, 2, 0x80, IntPtr.Zero);
    if (hOut == new IntPtr(-1) || hErr == new IntPtr(-1)) return false;
    var si = new STARTUPINFO(); si.cb = Marshal.SizeOf(si);
    si.dwFlags = 0x100; si.hStdOutput = hOut; si.hStdError = hErr;
    PROCESS_INFORMATION pi;
    bool ok = CreateProcess(exe, "\"" + exe + "\" " + args, IntPtr.Zero, IntPtr.Zero, true, 0x08000000, IntPtr.Zero, null, ref si, out pi);
    if (ok) { CloseHandle(pi.hProcess); CloseHandle(pi.hThread); }
    CloseHandle(hOut); CloseHandle(hErr);
    return ok;
  }
}
"@
    }
    $launched = [CapyZhSpawner]::Start($exe, $capyArgs, (Join-Path $here "capy.log"), (Join-Path $here "capy-error.log"))
  } catch {}
  if (-not $launched) {
    Start-Process -FilePath $exe -ArgumentList $capyArgs `
      -RedirectStandardOutput (Join-Path $here "capy.log") `
      -RedirectStandardError (Join-Path $here "capy-error.log")
  }
  for ($i = 0; $i -lt 60; $i++) {
    Start-Sleep -Milliseconds 500
    if (Test-Cdp) { break }
  }
  if (-not (Test-Cdp)) { Show-Tip "Capy 启动后调试端口没有就绪，请重试一次。"; exit 1 }
}

# 2) 拉起注入器（隐藏窗口；同一脚本路径与端口已在跑就不重复启动）
$injector = Join-Path $here "injector.ps1"
$injectorPattern = [Regex]::Escape($injector) + '.*-Port\s+' + $Port + '(\s|$)'
$already = Get-CimInstance Win32_Process -Filter "Name = 'powershell.exe' OR Name = 'pwsh.exe'" -ErrorAction SilentlyContinue |
  Where-Object { $_.CommandLine -and $_.CommandLine -match $injectorPattern }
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
  if (-not ("CapyZhWin" -as [type])) {
    Add-Type @"
using System;
using System.Runtime.InteropServices;
public class CapyZhWin {
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
}
"@
  }
  [CapyZhWin]::ShowWindow($proc.MainWindowHandle, 9) | Out-Null
  [CapyZhWin]::SetForegroundWindow($proc.MainWindowHandle) | Out-Null
}
