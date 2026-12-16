@echo off
chcp 65001 >nul
setlocal EnableExtensions
cd /d "%~dp0"
set "ROOT=%CD%"
set "KEEP_MQ=0"

:parse
if "%~1"=="" goto parsed
if /i "%~1"=="-KeepMq" (set "KEEP_MQ=1" & shift & goto parse)
if /i "%~1"=="-AppsOnly" (set "KEEP_MQ=1" & shift & goto parse)
if /i "%~1"=="-h" goto usage
echo 未知参数: %~1
goto usage

:usage
echo.
echo 用法: stop-dev.bat [-KeepMq]
echo   -KeepMq    保留 RocketMQ 容器，只停后端与前端（下次启动更快）
exit /b 1

:parsed
echo.
echo === TomShop 开发环境停止 ===

echo [1/3] 应用进程
call :kill_window "TomShop-Frontend"
call :kill_window "TomShop-Backend"

echo [2/3] 端口兜底清理
call :kill_port 8080
call :kill_port 8090
call :kill_port 5173
call :sleep 2

echo [3/3] RocketMQ
if "%KEEP_MQ%"=="1" (
  echo   按参数保留容器
  goto report
)
if not exist "%ROOT%\deploy\docker-compose.yml" (
  echo   deploy\docker-compose.yml 不存在，跳过
  goto report
)
where docker >nul 2>&1
if errorlevel 1 (
  echo   未安装 Docker，跳过
  goto report
)
pushd "%ROOT%\deploy"
docker compose down 2>&1 | findstr /C:"Removed" /C:"Stopped" >nul
if errorlevel 1 (echo   没有需要停止的容器) else (echo   容器与网络已移除)
popd

:report
echo.
call :status 8080 "后端 API"
call :status 8090 "客服 WS"
call :status 5173 "前端"
call :status 9876 "MQ NameServer"
call :status 10911 "MQ Broker"
call :status 8180 "MQ 控制台"
echo.
echo MySQL 3306 / Redis 6379 为本机常驻服务，未做处理。
echo === 已停止 ===
echo.
exit /b 0

rem ================= 子过程 =================

:kill_window
rem 按启动窗口标题整棵树结束（连带 mvn -^> java、cmd -^> node）
taskkill /FI "WINDOWTITLE eq %~1*" /T /F >nul 2>&1
if errorlevel 1 (echo   %~1 未在运行) else (echo   已停止 %~1)
exit /b 0

:kill_port
rem %1=端口
set "PID_BY_PORT="
for /f "tokens=5" %%a in ('netstat -ano ^| findstr /C:":%~1 " ^| findstr /C:"LISTENING"') do set "PID_BY_PORT=%%a"
if not defined PID_BY_PORT (
  echo   端口 %~1 未占用
  exit /b 0
)
taskkill /T /F /PID %PID_BY_PORT% >nul 2>&1
if errorlevel 1 (echo   端口 %~1：无法结束 PID %PID_BY_PORT%，可能需要管理员权限) else (echo   已结束占用 %~1 的进程 PID %PID_BY_PORT%)
exit /b 0

:status
rem %1=端口 %2=名称
call :port_listening %~1
if errorlevel 1 (echo   %~2 ^( %~1 ^) 已释放) else (echo   %~2 ^( %~1 ^) 仍在监听)
exit /b 0

:port_listening
netstat -ano | findstr /C:":%~1 " | findstr /C:"LISTENING" >nul 2>&1
exit /b %errorlevel%

:sleep
set /a "_n=%~1+1"
ping -n %_n% 127.0.0.1 >nul 2>&1
exit /b 0
