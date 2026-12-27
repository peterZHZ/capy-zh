# Capy 汉化 · 注入器
# 通过 Chrome DevTools Protocol 把中文词典注入 Capy 桌面版页面
# 不修改 Capy 的任何安装文件
param(
  [int]$Port = 9333,
  [string]$MatchUrl = "capy://app"
)

$ErrorActionPreference = "Stop"
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$logFile = Join-Path $here "capy-zh.log"
function Write-Log($m) {
  try {
    $line = "[" + (Get-Date).ToString("MM-dd HH:mm:ss") + "] " + $m
    Add-Content -LiteralPath $logFile -Value $line -Encoding UTF8
  } catch {}
}

$dictPath = Join-Path $here "dict.json"
$tplPath = Join-Path $here "inject.js"
if (-not (Test-Path -LiteralPath $dictPath)) { Write-Log "缺少 dict.json"; exit 1 }
if (-not (Test-Path -LiteralPath $tplPath)) { Write-Log "缺少 inject.js"; exit 1 }

# 词典用 PowerShell 解析（大小写不敏感），因此 dict.json 里不能出现只差大小写的重复键
try {
  $dictRaw = Get-Content -LiteralPath $dictPath -Raw -Encoding UTF8 | ConvertFrom-Json
} catch {
  Write-Log ("词典解析失败（检查是否大小写重复键）: " + $_.Exception.Message)
  exit 1
}
$dictJson = $dictRaw | ConvertTo-Json -Depth 4 -Compress
$payload = (Get-Content -LiteralPath $tplPath -Raw -Encoding UTF8).Replace("__DICT__", $dictJson)
Write-Log ("载入词典 " + ($dictRaw.PSObject.Properties | Measure-Object).Count + " 条，脚本 " + $payload.Length + " 字符")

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
Write-Log "注入器启动"
while ($true) {
  if (-not (Get-Process Capy -ErrorAction SilentlyContinue)) {
    Write-Log "Capy 已退出，注入器结束"
    break
  }
  try {
    if ($null -eq $ws -or $ws.State -ne "Open") {
      if ($ws) { try { $ws.Dispose() } catch {} }
      $target = Get-CapyTarget
      if ($null -eq $target) { Start-Sleep -Milliseconds 1500; continue }
      $ws = [System.Net.WebSockets.ClientWebSocket]::new()
      $ws.ConnectAsync([Uri]$target.webSocketDebuggerUrl, [Threading.CancellationToken]::None).Wait(8000) | Out-Null
      Write-Log ("已连接页面: " + $target.url)
      $failCount = 0
    }
    $chk = Send-Cdp $ws 1 "Runtime.evaluate" @{ expression = "!!window.__capyZh"; returnByValue = $true }
    $installed = $false
    if ($chk -and $chk.result -and $chk.result.result) { $installed = [bool]$chk.result.result.value }
    if (-not $installed) {
      $r = Send-Cdp $ws 2 "Runtime.evaluate" @{ expression = $payload; returnByValue = $true; awaitPromise = $false }
      $ok = $false
      if ($r -and $r.result -and $r.result.result) { $ok = ($r.result.result.value -eq "installed" -or $r.result.result.value -eq "skip") }
      Write-Log ("注入" + $(if ($ok) { "成功" } else { "失败: " + ($r | ConvertTo-Json -Depth 6 -Compress) }))
    }
    Start-Sleep -Milliseconds 2000
  } catch {
    $failCount++
    Write-Log ("异常(" + $failCount + "): " + $_.Exception.Message)
    if ($ws) { try { $ws.Dispose() } catch {} }
    $ws = $null
    Start-Sleep -Seconds 2
    if ($failCount -gt 30) { Write-Log "连续异常过多，退出"; break }
  }
}