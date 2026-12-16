@echo off
chcp 65001 >nul
setlocal EnableExtensions EnableDelayedExpansion
cd /d "%~dp0"
set "ROOT=%CD%"
set "WEB=%ROOT%\..\tomshop-web"
if not exist "%WEB%\package.json" if exist "%ROOT%\web\package.json" set "WEB=%ROOT%\web"
set "LOGDIR=%ROOT%\logs"
if not exist "%LOGDIR%" mkdir "%LOGDIR%"
set "CURL=curl.exe"

set "WITH_MQ=0"
set "DO_BACKEND=1"
set "DO_FRONTEND=1"
set "MQ_MIN=0"
set "CHAT_DISABLED=0"

rem ---------- 参数 ----------
:parse
if "%~1"=="" goto parsed
if /i "%~1"=="-WithMq" (set "WITH_MQ=1" & shift & goto parse)
if /i "%~1"=="-NoBackend" (set "DO_BACKEND=0" & shift & goto parse)
if /i "%~1"=="-NoFrontend" (set "DO_FRONTEND=0" & shift & goto parse)
if /i "%~1"=="-MqTimeoutMinutes" (set "MQ_MIN=%~2" & shift & shift & goto parse)
if /i "%~1"=="-h" goto usage
if /i "%~1"=="-help" goto usage
echo 未知参数: %~1
goto usage

:usage
echo.
echo 用法: start-dev.bat [-WithMq] [-NoBackend] [-NoFrontend] [-MqTimeoutMinutes N]
echo   -WithMq             额外拉起 RocketMQ 容器（9876 / 10911 / 8180）
echo   -NoBackend          只起前端
echo   -NoFrontend         只起后端
echo   -MqTimeoutMinutes N 配合 -WithMq，把超时关单压缩到 N 分钟便于演示
exit /b 1

:parsed
echo.
echo === TomShop 开发环境启动 ===

rem ---------- 1. MySQL / Redis ----------
echo [1/4] 检查基础中间件
call :port_listening 3306
if errorlevel 1 (
  echo   MySQL 3306 未监听。请先启动 MySQL（本机为原生服务，不是容器）。
  goto fail
)
call :port_listening 6379
if errorlevel 1 (
  echo   Redis 6379 未监听。请先启动 Redis。
  goto fail
)
echo   MySQL 3306 / Redis 6379 正常

rem ---------- 2. RocketMQ ----------
echo [2/4] RocketMQ
if "%WITH_MQ%"=="0" (
  echo   跳过（未加 -WithMq）：订单超时由 OrderTimeoutScheduler 每分钟兜底扫描
  goto mq_done
)
if not exist "%ROOT%\deploy\docker-compose.yml" (
  echo   找不到 deploy\docker-compose.yml，无法启动 RocketMQ。
  goto fail
)
where docker >nul 2>&1
if errorlevel 1 (
  echo   未安装 Docker，无法启动 RocketMQ。去掉 -WithMq 可只跑应用（关单走兜底扫描）。
  goto fail
)
docker info >nul 2>&1
if errorlevel 1 (
  echo   Docker 已装但引擎没起来（Docker Desktop 未启动？），拉不了 RocketMQ。
  echo   去掉 -WithMq 可以只跑应用：订单超时由 OrderTimeoutScheduler 每分钟兜底扫描。
  goto fail
)
pushd "%ROOT%\deploy"
docker compose up -d
if errorlevel 1 (
  popd
  echo   docker compose up 失败，看上面的报错。
  goto fail
)
popd
call :wait_port 9876 60 NameServer
if errorlevel 1 (
  echo   RocketMQ NameServer 未起来，执行: cd deploy ^&^& docker compose logs rmqnamesrv
  goto fail
)
call :wait_broker 90
if errorlevel 1 echo   Broker 日志未见 boot success，超时消息可能发送失败（继续启动）

:mq_done

rem ---------- 3. 后端 ----------
echo [3/4] 后端 Spring Boot
if "%DO_BACKEND%"=="0" (
  echo   已指定 -NoBackend，跳过
  goto fe_stage
)
call :port_listening 8080
if not errorlevel 1 (
  echo   8080 已被占用，视为后端已在运行，跳过启动
  goto fe_stage
)

rem 8090 是客服 WebSocket 端口。被别的程序（如代理客户端的 8090 混合端口）占住时
rem Spring Boot 会在启动末尾抛 BindException 直接退出，所以先探一次
call :check_chat_port
if "%CHAT_BUSY%"=="1" (
  echo   注意: 8090 已被 !CHAT_OWNER! 占用，本次以 TOMSHOP_CHAT_ENABLED=false 启动。
  echo         商城浏览/下单/支付不受影响，只有「在线客服」不可用。
  echo         想恢复客服：关掉占用程序，或改 CHAT_WS_PORT 并同步 vite.config.ts 的 /ws 代理。
  set "CHAT_DISABLED=1"
  set "TOMSHOP_CHAT_ENABLED=false"
) else (
  set "TOMSHOP_CHAT_ENABLED="
)

set "JH="
if defined JAVA_HOME if exist "%JAVA_HOME%\bin\java.exe" set "JH=%JAVA_HOME%"
if not defined JH if exist "G:\projects\develop\jdk\bin\java.exe" set "JH=G:\projects\develop\jdk"
if not defined JH (
  echo   找不到 JDK：JAVA_HOME 无效且 G:\projects\develop\jdk 不存在。
  goto fail
)
set "JAVA_HOME=%JH%"

set "MVN="
if exist "G:\projects\develop\apache-maven-3.9.16\bin\mvn.cmd" set "MVN=G:\projects\develop\apache-maven-3.9.16\bin\mvn.cmd"
if not defined MVN if defined MAVEN_HOME if exist "%MAVEN_HOME%\bin\mvn.cmd" set "MVN=%MAVEN_HOME%\bin\mvn.cmd"
if not defined MVN for %%i in (mvn.cmd) do set "MVN=%%~$PATH:i"
if not defined MVN (
  echo   找不到 mvn.cmd：MAVEN_HOME 与 PATH 都没有。
  goto fail
)

if "%WITH_MQ%"=="1" (
  set "ROCKETMQ_NAME_SERVER=127.0.0.1:9876"
  echo   ROCKETMQ_NAME_SERVER=127.0.0.1:9876
) else (
  set "ROCKETMQ_NAME_SERVER="
)
if not "%MQ_MIN%"=="0" (
  set "TOMSHOP_MQ_TIMEOUT_MINUTES=%MQ_MIN%"
  echo   TOMSHOP_MQ_TIMEOUT_MINUTES=%MQ_MIN%（演示用，正常应为 30）
) else (
  set "TOMSHOP_MQ_TIMEOUT_MINUTES="
)

echo   正在拉起后端（首次编译约 1 分钟）...
start "TomShop-Backend" /min /d "%ROOT%" cmd /c ""%MVN%" -DskipTests spring-boot:run 1> "%LOGDIR%\backend.log" 2>&1"
echo   日志 logs\backend.log
call :wait_backend 240
if errorlevel 1 (
  echo   后端没起来，日志在这里: %LOGDIR%\backend.log
  goto fail
)

:fe_stage
rem ---------- 4. 前端 ----------
echo [4/4] 前端 Vite
if "%DO_FRONTEND%"=="0" (
  echo   已指定 -NoFrontend，跳过
  goto ready
)
if not exist "%WEB%\package.json" (
  echo   找不到前端工程 %WEB%，跳过
  goto ready
)
call :port_listening 5173
if not errorlevel 1 (
  echo   5173 已被占用，视为前端已在运行，跳过启动
  goto ready
)
if not exist "%WEB%\node_modules" (
  echo   node_modules 不存在，先执行 npm install ...
  pushd "%WEB%"
  call npm install >nul 2>&1
  popd
)
start "TomShop-Frontend" /min /d "%WEB%" cmd /c "npm run dev 1> "%LOGDIR%\frontend.log" 2>&1"
echo   日志 logs\frontend.log
call :wait_port 5173 120 Vite
if errorlevel 1 (
  echo   前端没起来，日志在这里: %LOGDIR%\frontend.log
  goto fail
)

:ready
echo.
echo === 就绪 ===
echo   商城首页    http://localhost:5173/
echo   后台管理    http://localhost:5173/admin
echo   接口文档    http://localhost:8080/doc.html
if "%WITH_MQ%"=="1" echo   MQ 控制台   http://localhost:8180
if "%CHAT_DISABLED%"=="1" echo   在线客服    已禁用（8090 被占用）
echo   演示账号    lihao / 123456    admin / admin123
echo.
echo   停止环境    stop-dev.bat
echo.
exit /b 0

:fail
echo.
echo === 启动中断，按上面提示处理后重试 ===
echo.
exit /b 1

rem ================= 子过程 =================

:port_listening
rem 返回 0 = 在监听。netstat 同时覆盖 127.0.0.1 与 [::1]（Vite 只监听 IPv6）
netstat -ano | findstr /C:":%~1 " | findstr /C:"LISTENING" >nul 2>&1
exit /b %errorlevel%

:pid_by_port
set "PID_BY_PORT="
for /f "tokens=5" %%a in ('netstat -ano ^| findstr /C:":%~1 "') do set "PID_BY_PORT=%%a"
exit /b 0

:name_by_pid
set "PROC_NAME=未知进程"
for /f "tokens=1 delims=," %%a in ('tasklist /FI "PID eq %~1" /NH /FO CSV 2^>NUL') do set "PROC_NAME=%%~a"
exit /b 0

:check_chat_port
rem 有的程序（如 Clash 系代理）只 bind 不 listen，netstat 看不到 LISTENING，所以再真绑一次
set "CHAT_BUSY=0"
set "CHAT_OWNER=某个进程"
netstat -ano | findstr /C:":8090 " >nul 2>&1
if not errorlevel 1 set "CHAT_BUSY=1"
if "%CHAT_BUSY%"=="1" goto chat_busy_known
powershell -NoProfile -Command "try { $l = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Any, 8090); $l.Start(); $l.Stop(); exit 0 } catch { exit 1 }" >nul 2>&1
if errorlevel 1 set "CHAT_BUSY=1"
:chat_busy_known
if "%CHAT_BUSY%"=="1" call :chat_owner
exit /b 0

:chat_owner
call :pid_by_port 8090
if not defined PID_BY_PORT exit /b 0
call :name_by_pid %PID_BY_PORT%
set "CHAT_OWNER=%PROC_NAME%（PID %PID_BY_PORT%）"
exit /b 0

:wait_port
rem %1=端口 %2=秒 %3=名称
set /a "_left=%~2"
<nul set /p "=  等待 %~3 监听 %~1 ..."
:wait_port_loop
call :port_listening %~1
if not errorlevel 1 (
  echo  就绪
  exit /b 0
)
set /a "_left-=2"
if %_left% leq 0 (
  echo  超时
  exit /b 1
)
call :sleep 2
goto :wait_port_loop

:wait_backend
rem %1=秒。健康检查 + 进程存活双判：进程已退出就立刻失败，不用干等 4 分钟
rem 刚 start 出来的窗口 tasklist 要过一会儿才看得到，先等 3 秒再判，且连续两次判定失败才认为退出
set /a "_left=%~1"
set "_miss=0"
call :sleep 3
<nul set /p "=  等待 http://localhost:8080/api/v1/health ..."
:wait_backend_loop
set "_code="
for /f %%c in ('%CURL% -s -o NUL -w "%%{http_code}" --max-time 3 "http://localhost:8080/api/v1/health" 2^>NUL') do set "_code=%%c"
if "%_code%"=="200" (
  echo  200
  exit /b 0
)
rem tasklist 默认不输出窗口标题（只有 /V 才输出），所以只判断有没有匹配到进程行
tasklist /FI "WINDOWTITLE eq TomShop-Backend*" /NH 2>NUL | findstr /B /C:"cmd.exe" >nul
if errorlevel 1 (
  set /a "_miss+=1"
  if !_miss! geq 2 (
    echo  进程已退出
    exit /b 1
  )
) else (
  set "_miss=0"
)
set /a "_left-=2"
if %_left% leq 0 (
  echo  超时
  exit /b 1
)
call :sleep 2
goto :wait_backend_loop

:wait_broker
rem %1=秒
set /a "_left=%~1"
:wait_broker_loop
docker logs tomshop-rmqbroker 2>&1 | findstr /C:"boot success" >nul 2>&1
if not errorlevel 1 (
  echo   Broker 已注册到 NameServer
  exit /b 0
)
set /a "_left-=2"
if %_left% leq 0 exit /b 1
call :sleep 2
goto :wait_broker_loop

:sleep
rem %1=秒。timeout 在输入被重定向时会报错，用 ping 更稳；-n N 约等于 N-1 秒
set /a "_n=%~1+1"
ping -n %_n% 127.0.0.1 >nul 2>&1
exit /b 0
