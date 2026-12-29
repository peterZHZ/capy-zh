param(
  [int]$Port = 9333,
  [string]$MatchUrl = "capy://app"
)
$ErrorActionPreference = "Stop"
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$logFile = Join-Path $here "capy-zh.log"
function Log($m) { try { Add-Content -LiteralPath $logFile -Value ("[" + (Get-Date).ToString("MM-dd HH:mm:ss") + "] " + $m) -Encoding UTF8 } catch {} }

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

function Get-CapyTarget {
  try {
    $list = Invoke-RestMethod -Uri ("http://127.0.0.1:" + $Port + "/json/list") -TimeoutSec 3
  } catch { return $null }
  $list | Where-Object { $_.type -eq "page" -and $_.url -like ($MatchUrl + "*") } | Select-Object -First 1
}

function Send-Cdp($ws, $id, $method, $params, $timeoutMs = 8000) {
  $msg = @{ id = $id; method = $method; params = $params } | ConvertTo-Json -Depth 6 -Compress
  $bytes = [Text.Encoding]::UTF8.GetBytes($msg)
  $ws.SendAsync([ArraySegment[byte]]::new($bytes), [System.Net.WebSockets.WebSocketMessageType]::Text, $true, [Threading.CancellationToken]::None).Wait($timeoutMs) | Out-Null
  $buf = New-Object byte[] 262144
  $sb = New-Object System.Text.StringBuilder
  $deadline = (Get-Date).AddMilliseconds($timeoutMs)
  while ((Get-Date) -lt $deadline) {
    $t = $ws.ReceiveAsync([ArraySegment[byte]]::new($buf), [Threading.CancellationToken]::None)
    if (-not $t.Wait(1500)) { continue }
    if ($t.IsFaulted) { return $null }
    $null = $sb.Append([Text.Encoding]::UTF8.GetString($buf, 0, $t.Result.Count))
    if ($t.Result.EndOfMessage) {
      $obj = $null
      try { $obj = $sb.ToString() | ConvertFrom-Json } catch { $obj = $null }
      $null = $sb.Clear()
      if ($obj -and $obj.id -eq $id) { return $obj }
    }
  }
  return $null
}

$ws = $null
$failCount = 0
Log "注入器启动"
while ($true) {
  if (-not (Get-Process Capy -ErrorAction SilentlyContinue)) {
    Log "Capy 已退出，注入器结束"
    break
  }
  try {
    if ($null -eq $ws -or $ws.State -ne "Open") {
      if ($ws) { try { $ws.Dispose() } catch {} }
      $target = Get-CapyTarget
      if ($null -eq $target) { Start-Sleep -Milliseconds 1500; continue }
      $ws = [System.Net.WebSockets.ClientWebSocket]::new()
      $ws.ConnectAsync([Uri]$target.webSocketDebuggerUrl, [Threading.CancellationToken]::None).Wait(8000) | Out-Null
      Log ("已连接页面: " + $target.url)
      $failCount = 0
    }
    $chk = Send-Cdp $ws 1 "Runtime.evaluate" @{ expression = "!!window.__capyZh"; returnByValue = $true }
    $installed = $false
    if ($chk -and $chk.result -and $chk.result.result) { $installed = [bool]$chk.result.result.value }
    if (-not $installed) {
      $r = Send-Cdp $ws 2 "Runtime.evaluate" @{ expression = $payload; returnByValue = $true; awaitPromise = $false }
      $val = $null
      if ($r -and $r.result -and $r.result.result) { $val = $r.result.result.value }
      if ($val -eq "installed") { Log "注入成功" }
      elseif ($val -ne "skip") { Log ("注入失败: " + ($r | ConvertTo-Json -Depth 6 -Compress)) }
    }
    Start-Sleep -Milliseconds 2000
  } catch {
    $failCount++
    Log ("异常(" + $failCount + "): " + $_.Exception.Message)
    if ($ws) { try { $ws.Dispose() } catch {} }
    $ws = $null
    Start-Sleep -Seconds 2
    if ($failCount -gt 30) { Log "连续异常过多，退出"; break }
  }
}
