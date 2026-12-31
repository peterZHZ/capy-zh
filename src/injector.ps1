param(
  [int]$Port = 9333,
  [string]$MatchUrl = "capy://app"
)
$ErrorActionPreference = "Stop"
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$logFile = Join-Path $here "capy-zh.log"

function Log($m) {
  try {
    if ((Test-Path -LiteralPath $logFile) -and ((Get-Item -LiteralPath $logFile).Length -gt 1048576)) {
      $old = $logFile + ".old"
      try { Remove-Item -LiteralPath $old -Force -ErrorAction SilentlyContinue } catch {}
      try { Move-Item -LiteralPath $logFile -Destination $old -Force } catch {}
    }
    Add-Content -LiteralPath $logFile -Value ("[" + (Get-Date).ToString("MM-dd HH:mm:ss") + "] " + $m) -Encoding UTF8
  } catch {}
}

$dictPath = Join-Path $here "dict.json"
$tplPath = Join-Path $here "inject.js"
foreach ($p in @($dictPath, $tplPath)) {
  if (-not (Test-Path -LiteralPath $p)) {
    Log ("缺少文件: " + $p)
    exit 1
  }
}

# 词典与脚本的内容戳：任一文件写入后戳变化，注入器据此热更新页面
function Get-SourceStamp {
  $parts = @()
  foreach ($p in @($dictPath, $tplPath)) {
    try {
      $f = Get-Item -LiteralPath $p -ErrorAction Stop
      $parts += ([string]$f.LastWriteTimeUtc.Ticks + ":" + [string]$f.Length)
    } catch {
      $parts += "missing"
    }
  }
  return ($parts -join "-")
}

function Load-Source {
  $stamp = Get-SourceStamp
  $dictRaw = (Get-Content -LiteralPath $dictPath -Raw -Encoding UTF8) | ConvertFrom-Json
  $dictJson = $dictRaw | ConvertTo-Json -Depth 4 -Compress
  $tpl = Get-Content -LiteralPath $tplPath -Raw -Encoding UTF8
  $text = $tpl.Replace("__DICT__", $dictJson).Replace("__VERSION__", $stamp)
  return @{ payload = $text; version = $stamp; stamp = $stamp; count = ($dictRaw.PSObject.Properties | Measure-Object).Count }
}

try {
  $source = Load-Source
} catch {
  Log ("载入词典失败: " + $_.Exception.Message)
  exit 1
}
$payload = $source.payload
$version = $source.version
$loadedStamp = $source.stamp
Log ("载入词典 " + $source.count + " 条，脚本 " + $payload.Length + " 字符")

function Get-CapyTargets {
  try {
    $list = Invoke-RestMethod -Uri ("http://127.0.0.1:" + $Port + "/json/list") -TimeoutSec 3
  } catch { return @() }
  return @($list | Where-Object { $_.type -eq "page" -and $_.url -like ($MatchUrl + "*") })
}

function Send-Cdp($c, $id, $method, $params, $timeoutMs = 8000) {
  $ws = $c.ws
  $msg = @{ id = $id; method = $method; params = $params } | ConvertTo-Json -Depth 6 -Compress
  $bytes = [Text.Encoding]::UTF8.GetBytes($msg)
  $sendTask = $ws.SendAsync([ArraySegment[byte]]::new($bytes), [System.Net.WebSockets.WebSocketMessageType]::Text, $true, [Threading.CancellationToken]::None)
  if (-not $sendTask.Wait($timeoutMs)) { Log ("CDP 发送超时: " + $method); return $null }
  if ($sendTask.IsFaulted -or $sendTask.IsCanceled) { return $null }
  $deadline = (Get-Date).AddMilliseconds($timeoutMs)
  while ((Get-Date) -lt $deadline) {
    # 接收任务保存在连接状态里：超时后不丢弃，下次调用继续等同一个任务，
    # 避免同一个 WebSocket 上出现两个未完成的 ReceiveAsync 而报错
    if ($null -eq $c.recvTask) {
      $c.recvTask = $ws.ReceiveAsync([ArraySegment[byte]]::new($c.buf), [Threading.CancellationToken]::None)
    }
    $remain = [int][Math]::Max(1, ($deadline - (Get-Date)).TotalMilliseconds)
    if ($remain -gt 1500) { $remain = 1500 }
    if (-not $c.recvTask.Wait($remain)) { continue }
    $task = $c.recvTask
    $c.recvTask = $null
    if ($task.IsFaulted -or $task.IsCanceled) { return $null }
    $res = $task.Result
    if ($res.MessageType -eq [System.Net.WebSockets.WebSocketMessageType]::Close) { return $null }
    $null = $c.sb.Append([Text.Encoding]::UTF8.GetString($c.buf, 0, $res.Count))
    if ($res.EndOfMessage) {
      $text = $c.sb.ToString()
      $null = $c.sb.Clear()
      $obj = $null
      try { $obj = $text | ConvertFrom-Json } catch { $obj = $null }
      if ($obj -and $obj.id -eq $id) { return $obj }
    }
  }
  return $null
}

function Describe-CdpError($r) {
  try {
    if ($r -and $r.result -and $r.result.exceptionDetails) {
      $ex = $r.result.exceptionDetails
      $desc = ""
      if ($ex.exception -and $ex.exception.description) { $desc = $ex.exception.description }
      elseif ($ex.text) { $desc = $ex.text }
      return (" [异常] " + $desc)
    }
  } catch {}
  return ""
}

function Show-FailureTip($msg) {
  try {
    Add-Type -AssemblyName System.Windows.Forms -ErrorAction SilentlyContinue
    [System.Windows.Forms.MessageBox]::Show($msg, "Capy 汉化") | Out-Null
  } catch {}
}

$conns = @{}
$failCount = 0
$failedStamp = ""
# 主进程 Node inspector 端口（启动器用 --inspect 打开），用于翻译原生托盘右键菜单
$inspectPort = $Port + 100
$trayPatched = $false
$trayConn = $null
$trayPatchScript = @'
(() => {
  try {
    if (globalThis.__capyZhTray) { return "skip"; }
    let req = null;
    try { if (typeof require === "function") { req = require; } } catch (e) {}
    if (!req && process.getBuiltinModule) {
      try { req = process.getBuiltinModule("module").createRequire(process.cwd() + "/capy-zh-inspect.js"); } catch (e) {}
    }
    if (!req) { return "no-require"; }
    const el = req("electron");
    const Menu = el && el.Menu;
    if (!Menu || typeof Menu.buildFromTemplate !== "function") { return "no-menu"; }
    const D = {"New Thread":"新建会话","Needs you":"待你处理","Unread":"未读","View all threads…":"查看所有会话…","Stop computer use":"停止电脑操作","Computer Use":"电脑操作","Permissions granted":"已授予权限","Two permissions needed":"需要两项权限","Permission needed":"需要一项权限"};
    const RES = [[/^Stop · (.+)$/,"停止 · $1"],[/^Quit (.+)$/,"退出 $1"],[/^Keeping awake · recent activity$/,"保持唤醒 · 最近有活动"],[/^Keeping awake · (\d+) workspaces? running$/,"保持唤醒 · $1 个工作区运行中"],[/^Grant (.+)…$/,"授予 $1…"]];
    const tr = (s) => {
      if (typeof s !== "string") { return s; }
      if (Object.prototype.hasOwnProperty.call(D, s)) { return D[s]; }
      for (let i = 0; i < RES.length; i++) {
        const mm = s.match(RES[i][0]);
        if (mm) { return RES[i][1].replace(/\$(\d)/g, (_, k) => mm[k]); }
      }
      return s;
    };
    const walk = (arr) => Array.isArray(arr) ? arr.map((it) => {
      if (!it || typeof it !== "object") { return it; }
      const out = Object.assign({}, it);
      if (typeof out.label === "string") { out.label = tr(out.label); }
      if (Array.isArray(out.submenu)) { out.submenu = walk(out.submenu); }
      return out;
    }) : arr;
    const orig = Menu.buildFromTemplate;
    if (!orig.__capyZhWrapped) {
      const wrapped = function (tpl) { return orig.call(Menu, walk(tpl)); };
      wrapped.__capyZhWrapped = true;
      Menu.buildFromTemplate = wrapped;
    }
    globalThis.__capyZhTray = true;
    try {
      const pm = el.powerMonitor;
      if (pm && typeof pm.emit === "function") {
        pm.emit("lock-screen");
        setTimeout(() => { try { pm.emit("unlock-screen"); } catch (e) {} }, 150);
      }
    } catch (e) {}
    return "patched";
  } catch (e) { return "err:" + String(e && e.message || e); }
})()
'@
Log "注入器启动"
while ($true) {
  if (-not (Get-Process Capy -ErrorAction SilentlyContinue)) {
    Log "Capy 已退出，注入器结束"
    break
  }
  # 词典或模板被保存后自动重载，并在下一轮把新版本推到所有页面（无需重启 Capy）
  $stampNow = Get-SourceStamp
  if ($stampNow -ne $loadedStamp -and $stampNow -ne $failedStamp) {
    try {
      $source = Load-Source
      $payload = $source.payload
      $version = $source.version
      $loadedStamp = $source.stamp
      $failedStamp = ""
      Log ("检测到词典/脚本变更，热更新：" + $source.count + " 条，" + $payload.Length + " 字符")
    } catch {
      $failedStamp = $stampNow
      Log ("热更新读取失败，继续使用旧版本：" + $_.Exception.Message)
    }
  }
  $targets = @(Get-CapyTargets)
  if ($targets.Count -eq 0) {
    foreach ($k in @($conns.Keys)) {
      $c = $conns[$k]
      if ($c.ws) { try { $c.ws.Dispose() } catch {} }
    }
    $conns.Clear()
    Start-Sleep -Milliseconds 1500; continue
  }
  $alive = @{}
  foreach ($target in $targets) {
    $key = [string]$target.id
    $alive[$key] = $true
    if (-not $conns.ContainsKey($key)) {
      $conns[$key] = @{ ws = $null; injectFail = 0; warned = $false; waitLogged = $false; buf = (New-Object byte[] 262144); recvTask = $null; sb = (New-Object System.Text.StringBuilder) }
    }
    $c = $conns[$key]
    try {
      if ($null -eq $c.ws -or $c.ws.State -ne "Open") {
        if ($c.ws) { try { $c.ws.Dispose() } catch {} }
        $c.ws = [System.Net.WebSockets.ClientWebSocket]::new()
        $c.recvTask = $null
        $null = $c.sb.Clear()
        $connectTask = $c.ws.ConnectAsync([Uri]$target.webSocketDebuggerUrl, [Threading.CancellationToken]::None)
        if (-not $connectTask.Wait(8000)) { throw "连接超时" }
        Log ("已连接页面: " + $target.url)
        $c.injectFail = 0
        $c.waitLogged = $false
      }
      $chk = Send-Cdp $c 1 "Runtime.evaluate" @{ expression = "window.__capyZh ? String(window.__capyZhVersion || '') : ''"; returnByValue = $true }
      if ($null -eq $chk) { throw "CDP 无响应（检查注入状态）" }
      $curVer = ""
      if ($chk.result -and $chk.result.result) { $curVer = [string]$chk.result.result.value }
      if ($curVer -ne $version) {
        $r = Send-Cdp $c 2 "Runtime.evaluate" @{ expression = $payload; returnByValue = $true; awaitPromise = $false }
        $val = $null
        if ($r -and $r.result -and $r.result.result) { $val = $r.result.result.value }
        if ($val -eq "installed" -or $val -eq "reloaded") {
          if ($val -eq "reloaded") { Log ("热更新成功（版本 " + $version + "）") } else { Log "注入成功" }
          $c.injectFail = 0
          $c.warned = $false
          $c.waitLogged = $false
          $failCount = 0
        } elseif ($val -eq "skip") {
          if (-not $c.waitLogged) { $c.waitLogged = $true; Log "页面报告已注入，等待 __capyZh 就绪" }
        } else {
          $c.injectFail++
          Log ("注入失败(" + $c.injectFail + "): " + (($r | ConvertTo-Json -Depth 6 -Compress)) + (Describe-CdpError $r))
          if ($c.injectFail -ge 5 -and -not $c.warned) {
            $c.warned = $true
            Log "注入连续失败，提示用户查看日志"
            Show-FailureTip ("Capy 汉化注入连续失败，请查看日志：" + $logFile)
          }
          if ($c.injectFail -gt 30) { Log "注入连续失败过多，退出"; exit 1 }
        }
      } else {
        $failCount = 0
      }
    } catch {
      $failCount++
      Log ("连接/请求异常(" + $failCount + "): " + $_.Exception.Message)
      if ($c.ws) { try { $c.ws.Dispose() } catch {} }
      $c.ws = $null
      $c.recvTask = $null
      $null = $c.sb.Clear()
      if ($failCount -gt 30) { Log "连续异常过多，退出"; exit 1 }
    }
  }
  foreach ($k in @($conns.Keys)) {
    if (-not $alive.ContainsKey($k)) {
      $c = $conns[$k]
      if ($c.ws) { try { $c.ws.Dispose() } catch {} }
      $conns.Remove($k)
    }
  }
  # 托盘右键菜单是主进程的原生菜单，页面 DOM 注入够不到；通过 --inspect 连主进程，
  # 包装 Menu.buildFromTemplate 把菜单项标签翻成中文（只打一次，重复注入返回 skip）
  if (-not $trayPatched) {
    try {
      $ml = Invoke-RestMethod -Uri ("http://127.0.0.1:" + $inspectPort + "/json/list") -TimeoutSec 1
      $mt = @($ml | Where-Object { $_.webSocketDebuggerUrl } | Select-Object -First 1)
      if ($mt.Count -gt 0) {
        if ($null -eq $trayConn) {
          $trayConn = @{ ws = $null; buf = (New-Object byte[] 65536); recvTask = $null; sb = (New-Object System.Text.StringBuilder) }
        }
        if ($null -eq $trayConn.ws -or $trayConn.ws.State -ne "Open") {
          if ($trayConn.ws) { try { $trayConn.ws.Dispose() } catch {} }
          $trayConn.ws = [System.Net.WebSockets.ClientWebSocket]::new()
          $trayConn.recvTask = $null
          $null = $trayConn.sb.Clear()
          $ct = $trayConn.ws.ConnectAsync([Uri]$mt[0].webSocketDebuggerUrl, [Threading.CancellationToken]::None)
          if (-not $ct.Wait(3000)) { throw "inspect 连接超时" }
        }
        $tr = Send-Cdp $trayConn 21 "Runtime.evaluate" @{ expression = $trayPatchScript; returnByValue = $true }
        $tv = $null
        if ($tr -and $tr.result -and $tr.result.result) { $tv = [string]$tr.result.result.value }
        if ($tv -eq "patched") {
          $trayPatched = $true
          Log "托盘菜单汉化已注入"
          try { $trayConn.ws.Dispose() } catch {}
          $trayConn = $null
        } elseif ($tv -eq "skip") {
          $trayPatched = $true
          try { $trayConn.ws.Dispose() } catch {}
          $trayConn = $null
        }
      }
    } catch {
      if ($trayConn -and $trayConn.ws) { try { $trayConn.ws.Dispose() } catch {} }
      $trayConn = $null
    }
  }
  Start-Sleep -Milliseconds 2000
}
