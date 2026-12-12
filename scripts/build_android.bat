@echo off
setlocal
chcp 65001 >nul

rem 优先沿用可用的 Java 设置，旧路径失效时只在本次构建中改用 JDK 21
if not exist "%JAVA_HOME%\bin\javac.exe" (
    for /d %%J in ("%ProgramFiles%\Java\jdk-21*") do (
        if exist "%%J\bin\javac.exe" set "JAVA_HOME=%%J"
    )
)

if not exist "%JAVA_HOME%\bin\javac.exe" (
    echo 请把 JAVA_HOME 指向 JDK 21 的安装目录
    exit /b 1
)

rem 先同步前端资源，失败时避免把旧页面打进安装包
cd /d "%~dp0.."
call npm.cmd run android:sync
if errorlevel 1 exit /b 1

rem 使用项目自带的 Gradle 和本机 SDK 配置，镜像只对本次构建生效
cd android
call gradlew.bat :app:assembleDebug -PuseGoogleMirror --console=plain
if errorlevel 1 exit /b 1
echo 调试安装包已生成 "%CD%\app\build\outputs\apk\debug\app-debug.apk"
