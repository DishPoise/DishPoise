# 饭事有谱 本地预览服务开机自启与启停管理脚本
param(
    [ValidateSet("install", "uninstall", "start", "stop", "status")]
    [string]$Action = "status",
    [switch]$OpenBrowser
)

$ErrorActionPreference = "Stop"

# 健康检查超时按秒计，重试间隔和进程退出等待时间按毫秒计
$HealthTimeoutSeconds = 2
$StartupAttempts = 25
$StartupIntervalMs = 200
$ShutdownWaitMs = 300

# 启动器与 Python 服务共用地址，临时换端口只需设置一个环境变量
$ProjectDir = Split-Path -Parent $PSScriptRoot
$ServerScript = Join-Path $ProjectDir "scripts\dev_server.py"
$ContractPath = Join-Path $ProjectDir "backend\api_contract.json"
$Contract = Get-Content -LiteralPath $ContractPath -Encoding UTF8 -Raw | ConvertFrom-Json
$ServerHost = $Contract.preview.host
$ServerPort = $Contract.preview.port
if ($env:DISHPOISE_PORT) {
    $ServerPort = [int]$env:DISHPOISE_PORT
}
$PreviewUrl = "http://" + $ServerHost + ":" + $ServerPort
$HealthUrl = $PreviewUrl + $Contract.endpoints.health.path
# 不向源码目录写入 Python 缓存
$ServerArguments = '-B "' + $ServerScript + '"'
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
    # 按完整脚本路径匹配，避免结束另一份项目的预览服务
    $escapedPath = [regex]::Escape($ServerScript)
    $serverPattern = '(?:^|[\s"])' + $escapedPath + '(?=$|[\s"])'
    foreach ($process in $allPython) {
        $command = [string]$process.CommandLine
        if ($command -match $serverPattern) {
            Write-Output $process
        }
    }
}

# 检查预览服务的健康接口是否返回 200 状态码
function Test-HealthEndpoint {
    try {
        $response = Invoke-WebRequest -Uri $HealthUrl -TimeoutSec $HealthTimeoutSeconds -UseBasicParsing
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
    Start-Sleep -Milliseconds $ShutdownWaitMs
    Write-Output "已停止后台预览服务"
}

# 使用 pythonw 在独立后台启动预览服务并等待健康接口就绪
function Start-PreviewService {
    if (Test-HealthEndpoint) {
        Write-Output ("预览服务已在运行中：" + $PreviewUrl + "/")
        return
    }
    $pythonw = Get-PythonwPath
    Start-Process -FilePath $pythonw -ArgumentList $ServerArguments -WorkingDirectory $ProjectDir -WindowStyle Hidden

    $tryIndex = 0
    while ($tryIndex -lt $StartupAttempts) {
        if (Test-HealthEndpoint) {
            Write-Output ("预览服务启动成功：" + $PreviewUrl + "/")
            return
        }
        Start-Sleep -Milliseconds $StartupIntervalMs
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
    $shortcut.Arguments = $ServerArguments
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
    "start" {
        Start-PreviewService
        if ($OpenBrowser) {
            Start-Process -FilePath $PreviewUrl
        }
    }
    "stop"      { Stop-PreviewService }
    "status"    { Show-Status }
}
