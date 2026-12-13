# 饭事有谱 本地预览服务开机自启与启停管理脚本
param(
    [ValidateSet("install", "uninstall", "start", "stop", "status")]
    [string]$Action = "status"
)

$ErrorActionPreference = "Stop"

# 可配置参数集中在脚本开头
$ProjectDir = Split-Path -Parent $PSScriptRoot
$ServerScript = Join-Path $ProjectDir "scripts\dev_server.py"
$ServerHost = "127.0.0.1"
$ServerPort = 18080
$HealthUrl = "http://" + $ServerHost + ":" + $ServerPort + "/api/v1/health"
$StartupDir = [Environment]::GetFolderPath("Startup")
$ShortcutPath = Join-Path $StartupDir "ZaoWeiPreviewServer.lnk"
$LogFilePath = Join-Path $env:TEMP "zaowei_dev_server.log"

# 查找当前系统的 pythonw.exe，用于无控制台黑框常驻后台
function Get-PythonwPath {
    $projectPython = Join-Path $ProjectDir ".venv\Scripts\pythonw.exe"
    if (Test-Path -LiteralPath $projectPython) {
        return $projectPython
    }
    $cmd = Get-Command pythonw.exe -ErrorAction SilentlyContinue
    if ($null -eq $cmd) {
        throw "未找到 pythonw.exe，请先安装 Python 3 并加入系统 PATH"
    }
    return $cmd.Source
}

# 精确查找本项目的 dev_server.py 后台进程列表，避免误伤其他项目进程
function Get-PreviewProcesses {
    $allPython = Get-CimInstance Win32_Process -Filter "Name = 'pythonw.exe' OR Name = 'python.exe'" -ErrorAction SilentlyContinue
    $matched = New-Object System.Collections.ArrayList
    foreach ($proc in $allPython) {
        $cmdLine = [string]$proc.CommandLine
        if ($cmdLine -like "*dev_server.py*" -and $cmdLine -like "*Recipe*") {
            [void]$matched.Add($proc)
        }
    }
    return ,$matched.ToArray()
}

# 检查预览服务的健康接口是否返回 200 状态码
function Test-HealthEndpoint {
    try {
        $response = Invoke-WebRequest -Uri $HealthUrl -TimeoutSec 2 -UseBasicParsing
        return ($response.StatusCode -eq 200)
    } catch {
        return $false
    }
}

# 停止当前正在运行的所有本项目预览服务进程
function Stop-PreviewService {
    $procs = @(Get-PreviewProcesses)
    if ($procs.Count -eq 0) {
        Write-Output "预览服务当前未运行"
        return
    }
    foreach ($proc in $procs) {
        Stop-Process -Id $proc.ProcessId -Force -ErrorAction SilentlyContinue
    }
    Start-Sleep -Milliseconds 300
    Write-Output "已停止后台预览服务"
}

# 使用 pythonw 在独立后台启动预览服务并等待健康接口就绪
function Start-PreviewService {
    if (Test-HealthEndpoint) {
        Write-Output ("预览服务已在运行中：http://" + $ServerHost + ":" + $ServerPort + "/")
        return
    }
    $pythonw = Get-PythonwPath
    $quotedScript = '"' + $ServerScript + '"'
    Start-Process -FilePath $pythonw -ArgumentList $quotedScript -WorkingDirectory $ProjectDir -WindowStyle Hidden

    # 最长等待 5 秒确认服务完成启动
    $maxTries = 25
    $tryIndex = 0
    while ($tryIndex -lt $maxTries) {
        if (Test-HealthEndpoint) {
            Write-Output ("预览服务启动成功：http://" + $ServerHost + ":" + $ServerPort + "/")
            return
        }
        Start-Sleep -Milliseconds 200
        $tryIndex = $tryIndex + 1
    }
    throw ("启动超时，请查看日志：" + $LogFilePath)
}

# 在当前用户开机启动目录生成无窗口快捷方式并立即启动服务
function Install-Autostart {
    $pythonw = Get-PythonwPath
    $shell = New-Object -ComObject WScript.Shell
    $shortcut = $shell.CreateShortcut($ShortcutPath)
    $shortcut.TargetPath = $pythonw
    $shortcut.Arguments = '"' + $ServerScript + '"'
    $shortcut.WorkingDirectory = $ProjectDir
    $shortcut.WindowStyle = 7
    $shortcut.Description = "饭事有谱本地预览服务"
    $shortcut.Save()
    Write-Output ("已写入开机自启快捷方式：" + $ShortcutPath)
    Start-PreviewService
}

# 停止服务并移除开机启动目录里的快捷方式
function Uninstall-Autostart {
    Stop-PreviewService
    if (Test-Path $ShortcutPath) {
        Remove-Item -Path $ShortcutPath -Force
        Write-Output ("已移除开机自启快捷方式：" + $ShortcutPath)
    } else {
        Write-Output "未发现开机自启快捷方式，无需移除"
    }
}

# 输出开机自启配置状态、后台进程编号与接口连通状态
function Show-Status {
    $hasShortcut = Test-Path $ShortcutPath
    $procs = @(Get-PreviewProcesses)
    $isHealthy = Test-HealthEndpoint

    $shortcutText = "未安装"
    if ($hasShortcut) {
        $shortcutText = "已安装 (" + $ShortcutPath + ")"
    }
    Write-Output ("开机自启快捷方式: " + $shortcutText)

    if ($procs.Count -gt 0) {
        $pids = New-Object System.Collections.ArrayList
        foreach ($proc in $procs) {
            [void]$pids.Add($proc.ProcessId)
        }
        Write-Output ("后台服务进程 PID: " + ($pids -join ", "))
    } else {
        Write-Output "后台服务进程 PID: 无"
    }

    $healthText = "未响应"
    if ($isHealthy) {
        $healthText = "正常 (200 OK)"
    }
    Write-Output ("服务接口状态 (" + $HealthUrl + "): " + $healthText)
}

switch ($Action) {
    "install"   { Install-Autostart }
    "uninstall" { Uninstall-Autostart }
    "start"     { Start-PreviewService }
    "stop"      { Stop-PreviewService }
    "status"    { Show-Status }
}
