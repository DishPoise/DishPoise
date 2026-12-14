# 只为当前 Windows 用户保存发布凭据。电脑和账号都相同时才能解开它
param(
    [ValidateSet("init", "status", "sync", "promote", "clean")]
    [string]$Action = "status",
    [string]$Tag = ""
)

$ErrorActionPreference = "Stop"
$Folder = Join-Path $env:LOCALAPPDATA "DishPoise"
$CredentialFile = Join-Path $Folder "android-publisher.xml"
$Endpoint = "https://bnhxopdzwpsdybhayqbt.supabase.co/functions/v1/android-publisher"
# 上传将近 50 MB 的安装包时要给云端留出下载和校验时间，单位为秒
$RequestSeconds = 165
$RandomByteCount = 32

# 生成一次专用随机口令。重新运行时复用当前凭据，避免已有的云函数失效
function Initialize-AndroidPublisher {
    if (-not (Test-Path -LiteralPath $CredentialFile)) {
        New-Item -ItemType Directory -Path $Folder -Force | Out-Null
        $bytes = New-Object byte[] $RandomByteCount
        $generator = [Security.Cryptography.RandomNumberGenerator]::Create()
        try {
            $generator.GetBytes($bytes)
        } finally {
            $generator.Dispose()
        }
        $token = [Convert]::ToBase64String($bytes)
        $secret = ConvertTo-SecureString -String $token -AsPlainText -Force
        $identity = [PSCredential]::new("android-publisher", $secret)
        $identity | Export-Clixml -LiteralPath $CredentialFile -NoClobber
    }

    # 控制台只需要口令的摘要，原文不写入源码或命令输出
    $identity = Import-Clixml -LiteralPath $CredentialFile
    $token = $identity.GetNetworkCredential().Password
    $hasher = [Security.Cryptography.SHA256]::Create()
    try {
        $digest = $hasher.ComputeHash([Text.Encoding]::UTF8.GetBytes($token))
        return [Convert]::ToBase64String($digest)
    } finally {
        $hasher.Dispose()
    }
}

# 只向固定的发布接口传递凭据，拒绝跳转到其他地址
function Invoke-AndroidPublisher {
    if (-not (Test-Path -LiteralPath $CredentialFile)) {
        throw "当前用户尚未配置更新桶发布凭据"
    }
    if ($Tag -notmatch '^v[0-9]+\.[0-9]+\.[0-9]+$') {
        throw "版本标签格式无效"
    }
    $identity = Import-Clixml -LiteralPath $CredentialFile
    $headers = @{ "X-DishPoise-Publisher" = $identity.GetNetworkCredential().Password }
    $request = @{
        action = $Action
        tag = $Tag
    }
    $body = $request | ConvertTo-Json -Compress
    $result = Invoke-RestMethod -Method Post -Uri $Endpoint -Headers $headers -Body $body `
        -ContentType "application/json" -MaximumRedirection 0 -TimeoutSec $RequestSeconds
    if ($result.ok -ne $true -or $result.tag -ne $Tag) {
        throw "更新桶没有确认本次操作"
    }
    Write-Output "OK $Action $Tag"
}

if ($Action -eq "init") {
    Initialize-AndroidPublisher
} else {
    Invoke-AndroidPublisher
}
