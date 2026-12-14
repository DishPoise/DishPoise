@echo off
chcp 65001 >nul
setlocal

REM 预览地址由 PowerShell 管理，双击启动时默认打开浏览器
set "PROJECT_DIR=%~dp0"
set "MANAGE_SCRIPT=%PROJECT_DIR%scripts\manage_autostart.ps1"
set "OPEN_BROWSER=-OpenBrowser"

REM 允许传入 --no-browser 参数，供命令行静默拉起服务而不自动弹出浏览器
if /i "%~1"=="--no-browser" (
    set "OPEN_BROWSER="
)

REM 校验后台管理脚本是否存在，避免路径错误导致静默退出
if not exist "%MANAGE_SCRIPT%" (
    echo [错误] 未找到启动管理脚本：%MANAGE_SCRIPT%
    if defined OPEN_BROWSER (
        pause
    )
    exit /b 1
)

echo 正在检查并启动饭事有谱 本地预览服务...

REM 复用现有 PowerShell 启停脚本，防止重复启动占用端口
powershell -NoProfile -ExecutionPolicy Bypass -File "%MANAGE_SCRIPT%" start %OPEN_BROWSER%
if errorlevel 1 (
    echo [错误] 预览服务启动失败，请查看日志：%TEMP%\zaowei_dev_server.log
    if defined OPEN_BROWSER (
        pause
    )
    exit /b 1
)

endlocal
exit /b 0
