"""验证手机实际使用的公开下载地址，调用只管理更新桶的发布接口"""

import hashlib
import json
import re
import subprocess
import time
from urllib.error import HTTPError
from urllib.request import urlopen

from android_versions import ROOT


# 只从项目的公开下载桶读回文件，签名电脑不保存 Supabase 管理密钥
PUBLIC_ROOT = "https://bnhxopdzwpsdybhayqbt.supabase.co/storage/v1/object/public/dishpoise-updates/"
MANIFEST = "latest.json"
PUBLISHER = ROOT / "scripts/android_publisher.ps1"
# 按十进制 50 MB 预留免费套餐的单文件空间。下载以字节核算，等待时间按秒计
MAX_FILE_BYTES = 50_000_000
TIMEOUT_SECONDS = 180
CHUNK_BYTES = 64 * 1024
# 清单地址固定，存储服务的缓存刷新需要一点时间
CHECK_ATTEMPTS = 16
RETRY_SECONDS = 5


def request_action(action, tag):
    """PowerShell 用当前 Windows 用户解开凭据，Python 只接收操作结果"""
    command = ["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", PUBLISHER]
    command.extend(["-Action", action, "-Tag", tag])
    subprocess.run(command, cwd=ROOT, check=True)


def make_manifest(release, asset):
    """只保留 Android 展示和下载校验需要的公开字段"""
    package = {"name": asset["name"], "digest": asset["digest"], "size": asset["size"]}
    return {
        "tag_name": release["tag_name"],
        "body": release.get("body") or "",
        "assets": [package]
    }


def verify_download(url, asset):
    """分段读取公开文件，同时核对大小和 SHA-256，避免在本机再生成一个 APK"""
    size = asset["size"]
    if not isinstance(size, int) or size <= 0 or size > MAX_FILE_BYTES:
        raise ValueError("安装包大小超出范围")
    if not re.fullmatch("sha256:[0-9a-f]{64}", asset["digest"]):
        raise ValueError("缺少有效的安装包摘要")
    digest = hashlib.sha256()
    total = 0
    with urlopen(url, timeout=TIMEOUT_SECONDS) as response:
        chunk = response.read(CHUNK_BYTES)
        while chunk:
            total = total + len(chunk)
            if total > size:
                raise ValueError("下载内容超出发布文件大小")
            digest.update(chunk)
            chunk = response.read(CHUNK_BYTES)
    if total != size or "sha256:" + digest.hexdigest() != asset["digest"]:
        raise ValueError("公开下载的文件与签名包不一致")
    print("已验证下载", url)


def manifest_matches(expected):
    """读取手机使用的固定地址，避免用绕过缓存的临时链接误判发布成功"""
    try:
        with urlopen(PUBLIC_ROOT + MANIFEST, timeout=TIMEOUT_SECONDS) as response:
            actual = json.load(response)
    except HTTPError as error:
        if error.code in (400, 404):
            return False
        raise
    return actual == expected


def wait_for_manifest(manifest):
    """等到公开地址切换后再清理旧包，暂时无法确认时保留两个版本"""
    for attempt in range(CHECK_ATTEMPTS):
        if manifest_matches(manifest):
            return
        if attempt + 1 < CHECK_ATTEMPTS:
            time.sleep(RETRY_SECONDS)
    raise SystemExit("公开清单尚未刷新，已保留旧版本，请稍后运行 npm run android:finish")


def sync_mirror(release, asset, apk, resume):
    """两个来源的安装包都能完整下载后，再让手机看到新版清单"""
    tag = release["tag_name"]
    manifest = make_manifest(release, asset)
    # 续跑时本地副本可能已清理，两条公开下载链接仍需分别核对
    if apk.name != asset["name"]:
        raise ValueError("文件名与发布记录不符")
    if apk.exists() or not resume:
        if "sha256:" + hashlib.sha256(apk.read_bytes()).hexdigest() != asset["digest"]:
            raise ValueError("本机安装包与正式发布不符")
    verify_download(asset["browser_download_url"], asset)
    request_action("sync", tag)
    verify_download(PUBLIC_ROOT + apk.name, asset)
    if not manifest_matches(manifest):
        request_action("promote", tag)
        wait_for_manifest(manifest)
    if apk.parent.exists():
        path = apk.parent / MANIFEST
        path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    print("手机更新清单已验证", tag)
