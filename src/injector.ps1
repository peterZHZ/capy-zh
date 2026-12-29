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
$dictRaw = Get-Content -LiteralPath $dictPath -Raw -Encoding UTF8 | ConvertFrom-Json
$dictJson = $dictRaw | ConvertTo-Json -Depth 4 -Compress
$payload = (Get-Content -LiteralPath $tplPath -Raw -Encoding UTF8).Replace("__DICT__", $dictJson)
Log ("载入词典 " + ($dictRaw.PSObject.Properties | Measure-Object).Count + " 条，脚本 " + $payload.Length + " 字符")

function Get-CapyTargets {
  try {
    $list = Invoke-RestMethod -Uri ("http://127.0.0.1:" + $Port + "/json/list") -TimeoutSec 3
  } catch { return @() }
  return @($list | Where-Object { $_.type -eq "page" -and $_.url -like ($MatchUrl + "*") })
}

function Send-Cdp($ws, $id, $method, $params, $timeoutMs = 8000) {
  $msg = @{ id = $id; method = $method; params = $params } | ConvertTo-Json -Depth 6 -Compress
  $bytes = [Text.Encoding]::UTF8.GetBytes($msg)
  $sendTask = $ws.SendAsync([ArraySegment[byte]]::new($bytes), [System.Net.WebSockets.WebSocketMessageType]::Text, $true, [Threading.CancellationToken]::None)
  if (-not $sendTask.Wait($timeoutMs)) { Log ("CDP 发送超时: " + $method); return $null }
  if ($sendTask.IsFaulted -or $sendTask.IsCanceled) { return $null }
  $buf = New-Object byte[] 262144
  $sb = New-Object System.Text.StringBuilder
  $deadline = (Get-Date).AddMilliseconds($timeoutMs)
  $recv = $ws.ReceiveAsync([ArraySegment[byte]]::new($buf), [Threading.CancellationToken]::None)
  while ((Get-Date) -lt $deadline) {
    $remain = [int][Math]::Max(1, ($deadline - (Get-Date)).TotalMilliseconds)
    if ($remain -gt 1500) { $remain = 1500 }
    if (-not $recv.Wait($remain)) { continue }
    if ($recv.IsFaulted -or $recv.IsCanceled) { return $null }
    $res = $recv.Result
    if ($res.MessageType -eq [System.Net.WebSockets.WebSocketMessageType]::Close) { return $null }
    $null = $sb.Append([Text.Encoding]::UTF8.GetString($buf, 0, $res.Count))
    if ($res.EndOfMessage) {
      $text = $sb.ToString()
      $null = $sb.Clear()
      $obj = $null
      try { $obj = $text | ConvertFrom-Json } catch { $obj = $null }
      if ($obj -and $obj.id -eq $id) { return $obj }
      $recv = $ws.ReceiveAsync([ArraySegment[byte]]::new($buf), [Threading.CancellationToken]::None)
    } else {
      $recv = $ws.ReceiveAsync([ArraySegment[byte]]::new($buf), [Threading.CancellationToken]::None)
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
Log "注入器启动"
while ($true) {
  if (-not (Get-Process Capy -ErrorAction SilentlyContinue)) {
    Log "Capy 已退出，注入器结束"
    break
  }
  $targets = @(Get-CapyTargets)
  if ($targets.Count -eq 0) { Start-Sleep -Milliseconds 1500; continue }
  $alive = @{}
  foreach ($target in $targets) {
    $key = [string]$target.id
    $alive[$key] = $true
    if (-not $conns.ContainsKey($key)) {
      $conns[$key] = @{ ws = $null; injectFail = 0; warned = $false }
    }
    $c = $conns[$key]
    try {
      if ($null -eq $c.ws -or $c.ws.State -ne "Open") {
        if ($c.ws) { try { $c.ws.Dispose() } catch {} }
        $c.ws = [System.Net.WebSockets.ClientWebSocket]::new()
        $connectTask = $c.ws.ConnectAsync([Uri]$target.webSocketDebuggerUrl, [Threading.CancellationToken]::None)
        if (-not $connectTask.Wait(8000)) { throw "连接超时" }
        Log ("已连接页面: " + $target.url)
        $c.injectFail = 0
      }
      $chk = Send-Cdp $c.ws 1 "Runtime.evaluate" @{ expression = "!!window.__capyZh"; returnByValue = $true }
      if ($null -eq $chk) { throw "CDP 无响应（检查注入状态）" }
      $installed = $false
      if ($chk.result -and $chk.result.result) { $installed = [bool]$chk.result.result.value }
      if (-not $installed) {
        $r = Send-Cdp $c.ws 2 "Runtime.evaluate" @{ expression = $payload; returnByValue = $true; awaitPromise = $false }
        $val = $null
        if ($r -and $r.result -and $r.result.result) { $val = $r.result.result.value }
        if ($val -eq "installed") {
          Log "注入成功"
          $c.injectFail = 0
          $c.warned = $false
          $failCount = 0
        } elseif ($val -eq "skip") {
          Log "页面报告已注入，等待 __capyZh 就绪"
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
  Start-Sleep -Milliseconds 2000
}
