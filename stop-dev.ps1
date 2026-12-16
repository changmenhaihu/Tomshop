<#
.SYNOPSIS
    停止 TomShop 开发环境：后端、前端、RocketMQ 容器。

.DESCRIPTION
    优先按 .dev-runtime.json 记录的进程树停止（能连带杀掉 mvn / npm 拉起的子进程），
    再兜底按端口 8080 / 8090 / 5173 清理「手动启动」的实例。
    默认同时 docker compose down 掉 RocketMQ；-KeepMq 可保留。

.EXAMPLE
    .\stop-dev.ps1
    停后端 + 前端 + RocketMQ。

.EXAMPLE
    .\stop-dev.ps1 -KeepMq
    只停应用，RocketMQ 容器留着（下次 -WithMq 启动会更快）。

.EXAMPLE
    .\stop-dev.ps1 -AppsOnly
    只停应用，不碰 Docker（等同于 -KeepMq，语义更直白）。
#>
[CmdletBinding()]
param(
    [switch]$KeepMq,
    [switch]$AppsOnly
)

$ErrorActionPreference = 'Continue'
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$RuntimeFile = Join-Path $Root '.dev-runtime.json'
$keepMq = $KeepMq -or $AppsOnly

function Test-TcpPort {
    # Vite 只监听 ::1，两个地址都试，避免误报「已释放」
    param([int]$Port, [int]$TimeoutMs = 500)
    foreach ($target in @('127.0.0.1', '::1')) {
        $client = New-Object System.Net.Sockets.TcpClient
        try {
            $iar = $client.BeginConnect($target, $Port, $null, $null)
            if ($iar.AsyncWaitHandle.WaitOne($TimeoutMs)) {
                $client.EndConnect($iar)
                return $true
            }
        } catch {
        } finally {
            $client.Close()
        }
    }
    return $false
}

function Stop-Tree {
    param([int]$ProcessId, [string]$Label)
    $proc = Get-Process -Id $ProcessId -ErrorAction SilentlyContinue
    if (-not $proc) { return $false }
    # /T 连带子进程（java、node），/F 强制，避免 mvn 退出后 java 变孤儿
    & taskkill.exe /T /F /PID $ProcessId 2>&1 | Out-Null
    Write-Host "  已停止 $Label（PID $ProcessId）" -ForegroundColor Green
    return $true
}

function Stop-ByPort {
    param([int[]]$Ports, [string]$Label)
    $stopped = $false
    foreach ($port in $Ports) {
        Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue |
            Select-Object -ExpandProperty OwningProcess -Unique |
            ForEach-Object {
                $proc = Get-Process -Id $_ -ErrorAction SilentlyContinue
                if ($proc) {
                    & taskkill.exe /T /F /PID $_ 2>&1 | Out-Null
                    Write-Host "  已停止占用 $port 的 $($proc.ProcessName)（PID $_）" -ForegroundColor Green
                    $stopped = $true
                }
            }
    }
    if (-not $stopped) { Write-Host "  $Label 未在运行" -ForegroundColor DarkGray }
}

Write-Host ''
Write-Host '=== TomShop 开发环境停止 ===' -ForegroundColor Cyan

# ---------- 1. 按记录的进程树停止 ----------
Write-Host '[1/3] 应用进程'
$runtime = $null
if (Test-Path $RuntimeFile) {
    try { $runtime = Get-Content $RuntimeFile -Raw | ConvertFrom-Json } catch { $runtime = $null }
}
$killed = $false
if ($runtime) {
    if ($runtime.frontendPid) { $killed = (Stop-Tree -ProcessId $runtime.frontendPid -Label '前端') -or $killed }
    if ($runtime.backendPid) { $killed = (Stop-Tree -ProcessId $runtime.backendPid -Label '后端') -or $killed }
}
if (-not $killed) { Write-Host '  无记录的运行实例' -ForegroundColor DarkGray }

# ---------- 2. 端口兜底（手动启动或 PID 已失效） ----------
Write-Host '[2/3] 端口兜底清理'
Stop-ByPort -Ports 8080, 8090 -Label '后端'
Stop-ByPort -Ports 5173 -Label '前端'
Start-Sleep -Seconds 2

# ---------- 3. RocketMQ ----------
Write-Host '[3/3] RocketMQ'
$deployDir = Join-Path $Root 'deploy'
if ($keepMq) {
    Write-Host '  按参数保留容器' -ForegroundColor DarkGray
} elseif (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    Write-Host '  未安装 Docker，跳过' -ForegroundColor DarkGray
} elseif (-not (Test-Path (Join-Path $deployDir 'docker-compose.yml'))) {
    Write-Host '  deploy\docker-compose.yml 不存在，跳过' -ForegroundColor DarkGray
} else {
    Push-Location $deployDir
    try {
        $out = docker compose down 2>&1 | Out-String
        if ($out -match 'Removed|Stopped') { Write-Host '  容器与网络已移除' -ForegroundColor Green }
        else { Write-Host '  没有需要停止的容器' -ForegroundColor DarkGray }
    } finally { Pop-Location }
}

# ---------- 结果确认 ----------
Write-Host ''
$ports = @(
    @{ Port = 8080; Name = '后端 API' },
    @{ Port = 8090; Name = '客服 WS' },
    @{ Port = 5173; Name = '前端' },
    @{ Port = 9876; Name = 'MQ NameServer' },
    @{ Port = 10911; Name = 'MQ Broker' },
    @{ Port = 8180; Name = 'MQ 控制台' }
)
foreach ($item in $ports) {
    if (Test-TcpPort -Port $item.Port) {
        Write-Host ("  {0,-16} {1} 仍在监听" -f $item.Name, $item.Port) -ForegroundColor Yellow
    } else {
        Write-Host ("  {0,-16} {1} 已释放" -f $item.Name, $item.Port) -ForegroundColor DarkGray
    }
}

if (Test-Path $RuntimeFile) { Remove-Item $RuntimeFile -Force -ErrorAction SilentlyContinue }
Write-Host ''
Write-Host 'MySQL 3306 / Redis 6379 为本机常驻服务，未做处理。' -ForegroundColor DarkGray
Write-Host '=== 已停止 ===' -ForegroundColor Cyan
