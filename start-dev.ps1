<#
.SYNOPSIS
    TomShop 开发环境一键启动：RocketMQ（可选）→ 后端（8080/8090）→ 前端（5173）。

.DESCRIPTION
    按依赖顺序拉起，每一步都会等端口/健康检查就绪再继续，失败时给出可读的原因，
    不会出现「窗口一闪而过」的情况。启动信息写入 .dev-runtime.json，供 stop-dev.ps1 停止。

.EXAMPLE
    .\start-dev.ps1
    只起后端 + 前端（不装/不起 RocketMQ，订单超时走兜底扫描）。

.EXAMPLE
    .\start-dev.ps1 -WithMq
    连 RocketMQ 一起起，下单会发 30 分钟延迟消息。

.EXAMPLE
    .\start-dev.ps1 -WithMq -MqTimeoutMinutes 1
    演示用：超时改成 1 分钟，下完单等一分钟就能看到订单自动关闭。

.EXAMPLE
    .\start-dev.ps1 -NoFrontend
    只起后端（配合已有前端进程或只调接口）。
#>
[CmdletBinding()]
param(
    [switch]$WithMq,
    [switch]$NoFrontend,
    [switch]$NoBackend,
    [int]$MqTimeoutMinutes = 0
)

$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$WebRoot = Join-Path (Split-Path -Parent $Root) 'tomshop-web'
if (-not (Test-Path $WebRoot)) {
    # 没有同级前端目录时，回退到仓库内的 web/
    $inner = Join-Path $Root 'web'
    if (Test-Path $inner) { $WebRoot = $inner }
}
$LogDir = Join-Path $Root 'logs'
$RuntimeFile = Join-Path $Root '.dev-runtime.json'
New-Item -ItemType Directory -Force -Path $LogDir | Out-Null

$runtime = [ordered]@{
    startedAt    = (Get-Date).ToString('yyyy-MM-dd HH:mm:ss')
    mq           = [bool]$WithMq
    backendPid   = $null
    frontendPid  = $null
}

function Test-TcpPort {
    # Vite 默认只监听 ::1（Node 把 localhost 解析成 IPv6），所以两个地址都要试
    param([int]$Port, [int]$TimeoutMs = 800)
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

function Wait-TcpPort {
    param([int]$Port, [int]$Seconds, [string]$Name)
    Write-Host "  等待 $Name 监听 $Port ..." -NoNewline
    $deadline = (Get-Date).AddSeconds($Seconds)
    while ((Get-Date) -lt $deadline) {
        if (Test-TcpPort -Port $Port) { Write-Host " 就绪" -ForegroundColor Green; return $true }
        Write-Host "." -NoNewline
        Start-Sleep -Milliseconds 800
    }
    Write-Host " 超时" -ForegroundColor Red
    return $false
}

function Wait-HttpOk {
    param([string]$Url, [int]$Seconds)
    Write-Host "  等待 $Url ..." -NoNewline
    $deadline = (Get-Date).AddSeconds($Seconds)
    while ((Get-Date) -lt $deadline) {
        try {
            $resp = Invoke-WebRequest -Uri $Url -TimeoutSec 3 -UseBasicParsing
            if ($resp.StatusCode -eq 200) { Write-Host " 200" -ForegroundColor Green; return $true }
        } catch { }
        Write-Host "." -NoNewline
        Start-Sleep -Seconds 2
    }
    Write-Host " 超时" -ForegroundColor Red
    return $false
}

function Resolve-JavaHome {
    $candidates = @(
        $env:JAVA_HOME,
        'G:\projects\develop\jdk',
        (Split-Path -Parent (Split-Path -Parent (Get-Command java -ErrorAction SilentlyContinue).Source))
    ) | Where-Object { $_ -and (Test-Path (Join-Path $_ 'bin\java.exe')) }
    return $candidates | Select-Object -First 1
}

function Resolve-Maven {
    $candidates = @(
        (Join-Path $env:MAVEN_HOME 'bin\mvn.cmd'),
        'G:\projects\develop\apache-maven-3.9.16\bin\mvn.cmd',
        (Get-Command mvn.cmd -ErrorAction SilentlyContinue).Source,
        (Get-Command mvn -ErrorAction SilentlyContinue).Source
    ) | Where-Object { $_ -and (Test-Path $_) }
    return $candidates | Select-Object -First 1
}

Write-Host ''
Write-Host '=== TomShop 开发环境启动 ===' -ForegroundColor Cyan

# ---------- 1. 前置检查：MySQL / Redis ----------
Write-Host '[1/4] 检查基础中间件'
if (-not (Test-TcpPort -Port 3306)) {
    throw 'MySQL 3306 未监听。请先启动 MySQL（本机为原生服务，不是容器）。'
}
if (-not (Test-TcpPort -Port 6379)) {
    throw 'Redis 6379 未监听。请先启动 Redis。'
}
Write-Host '  MySQL 3306 / Redis 6379 正常' -ForegroundColor Green

# ---------- 2. RocketMQ（可选） ----------
Write-Host '[2/4] RocketMQ'
if ($WithMq) {
    $deployDir = Join-Path $Root 'deploy'
    if (-not (Test-Path (Join-Path $deployDir 'docker-compose.yml'))) {
        throw "找不到 $deployDir\docker-compose.yml，无法启动 RocketMQ。"
    }
    if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
        throw '未安装 Docker，无法启动 RocketMQ。去掉 -WithMq 参数可只跑应用（关单走兜底扫描）。'
    }
    Push-Location $deployDir
    try {
        docker compose up -d 2>&1 | Out-Null
    } finally { Pop-Location }

    if (-not (Wait-TcpPort -Port 9876 -Seconds 60 -Name 'NameServer')) {
        throw 'RocketMQ NameServer 未起来，执行 cd deploy; docker compose logs rmqnamesrv 查看原因。'
    }
    # Broker 注册需要几秒，等到日志出现 boot success 再启动应用，避免生产者启动时找不到路由
    $deadline = (Get-Date).AddSeconds(90)
    while ((Get-Date) -lt $deadline) {
        $log = docker logs tomshop-rmqbroker 2>&1 | Out-String
        if ($log -match 'boot success') { Write-Host '  Broker 已注册到 NameServer' -ForegroundColor Green; break }
        Start-Sleep -Seconds 2
    }
    $runtime.mq = $true
} else {
    Write-Host '  跳过（未加 -WithMq）：订单超时由 OrderTimeoutScheduler 每分钟兜底扫描' -ForegroundColor DarkGray
}

# ---------- 3. 后端 ----------
Write-Host '[3/4] 后端 Spring Boot'
if ($NoBackend) {
    Write-Host '  已指定 -NoBackend，跳过' -ForegroundColor DarkGray
} elseif (Test-TcpPort -Port 8080) {
    Write-Host '  8080 已被占用，视为后端已在运行，跳过启动' -ForegroundColor Yellow
} else {
    $javaHome = Resolve-JavaHome
    $maven = Resolve-Maven
    if (-not $javaHome) { throw '找不到 JDK（JAVA_HOME 无效，且默认路径不存在）。' }
    if (-not $maven) { throw '找不到 mvn.cmd（MAVEN_HOME 或默认路径均无效）。' }

    $env:JAVA_HOME = $javaHome
    if ($runtime.mq) {
        $env:ROCKETMQ_NAME_SERVER = '127.0.0.1:9876'
        Write-Host "  ROCKETMQ_NAME_SERVER=127.0.0.1:9876" -ForegroundColor DarkGray
    } else {
        Remove-Item Env:ROCKETMQ_NAME_SERVER -ErrorAction SilentlyContinue
    }
    if ($MqTimeoutMinutes -gt 0) {
        $env:TOMSHOP_MQ_TIMEOUT_MINUTES = "$MqTimeoutMinutes"
        Write-Host "  TOMSHOP_MQ_TIMEOUT_MINUTES=$MqTimeoutMinutes（演示用，正常应为 30）" -ForegroundColor Yellow
    } else {
        Remove-Item Env:TOMSHOP_MQ_TIMEOUT_MINUTES -ErrorAction SilentlyContinue
    }

    $bootLog = Join-Path $LogDir 'backend.log'
    $bootErr = Join-Path $LogDir 'backend.err.log'
    $mvnArgs = "/c `"`"$maven`" -DskipTests spring-boot:run > `"$bootLog`" 2> `"$bootErr`"`""
    $proc = Start-Process -FilePath 'cmd.exe' -ArgumentList $mvnArgs -WorkingDirectory $Root -WindowStyle Hidden -PassThru
    $runtime.backendPid = $proc.Id
    Write-Host "  已启动（PID $($proc.Id)），日志 logs\backend.log" -ForegroundColor DarkGray

    if (-not (Wait-HttpOk -Url 'http://localhost:8080/api/v1/health' -Seconds 240)) {
        Write-Host '  启动失败，最后 20 行日志：' -ForegroundColor Red
        Get-Content $bootLog -Tail 20 -ErrorAction SilentlyContinue
        throw '后端未能在 240 秒内就绪。'
    }
}

# ---------- 4. 前端 ----------
Write-Host '[4/4] 前端 Vite'
if ($NoFrontend) {
    Write-Host '  已指定 -NoFrontend，跳过' -ForegroundColor DarkGray
} elseif (-not (Test-Path $WebRoot)) {
    Write-Host "  找不到前端工程 $WebRoot，跳过" -ForegroundColor Yellow
} elseif (Test-TcpPort -Port 5173) {
    Write-Host '  5173 已被占用，视为前端已在运行，跳过启动' -ForegroundColor Yellow
} else {
    if (-not (Test-Path (Join-Path $WebRoot 'node_modules'))) {
        Write-Host '  node_modules 不存在，先执行 npm install ...' -ForegroundColor Yellow
        Push-Location $WebRoot
        try { npm install 2>&1 | Out-Null } finally { Pop-Location }
    }
    $feLog = Join-Path $LogDir 'frontend.log'
    $npmArgs = "/c `"npm run dev > `"$feLog`" 2>&1`""
    $proc = Start-Process -FilePath 'cmd.exe' -ArgumentList $npmArgs -WorkingDirectory $WebRoot -WindowStyle Hidden -PassThru
    $runtime.frontendPid = $proc.Id
    Write-Host "  已启动（PID $($proc.Id)），日志 logs\frontend.log" -ForegroundColor DarkGray
    if (-not (Wait-TcpPort -Port 5173 -Seconds 120 -Name 'Vite')) {
        Get-Content $feLog -Tail 15 -ErrorAction SilentlyContinue
        throw '前端未能在 120 秒内就绪。'
    }
}

$runtime | ConvertTo-Json | Set-Content -Path $RuntimeFile -Encoding UTF8

Write-Host ''
Write-Host '=== 就绪 ===' -ForegroundColor Cyan
Write-Host '  商城首页    http://localhost:5173/'
Write-Host '  后台管理    http://localhost:5173/admin'
Write-Host '  接口文档    http://localhost:8080/doc.html'
if ($runtime.mq) { Write-Host '  MQ 控制台   http://localhost:8180' }
Write-Host '  演示账号    lihao / 123456    admin / admin123'
Write-Host ''
Write-Host '  停止环境    .\stop-dev.ps1' -ForegroundColor DarkGray
