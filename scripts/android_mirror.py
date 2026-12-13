"""把正式发布的安装包和小清单同步到东京项目的公开下载桶"""

import hashlib
import json
import os
from urllib.request import Request, urlopen

# 只向本项目的更新目录写入，上传凭据仅在签名电脑的发布进程中使用
STORAGE_ROOT = "https://bnhxopdzwpsdybhayqbt.supabase.co/storage/v1/object/"
BUCKET = "dishpoise-updates/"
MANIFEST = "latest.json"
# 按十进制 50 MB 预留免费套餐的单文件空间，上传和回读各有独立的超时
MAX_FILE_BYTES = 50_000_000
TIMEOUT_SECONDS = 180
CHUNK_BYTES = 64 * 1024


def make_manifest(release, asset, apk):
    """核对正式发布记录和本机文件，只把手机展示与校验会用到的字段写入清单"""
    if release["draft"] or release["prerelease"]:
        raise ValueError("草稿和预发布不能同步到手机")
    digest = "sha256:" + hashlib.sha256(apk.read_bytes()).hexdigest()
    if asset["name"] != apk.name or asset["digest"] != digest or asset["size"] != apk.stat().st_size:
        raise ValueError("发布记录与本机安装包不一致")
    package = {"name": apk.name, "digest": digest, "size": asset["size"]}
    manifest = {
        "tag_name": release["tag_name"],
        "body": release.get("body") or "",
        "assets": [package]
    }
    path = apk.parent / MANIFEST
    path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    return path


def upload(path, content_type, key):
    """安装包按版本号存放，只有最新版本清单需要覆盖同名文件"""
    headers = {"apikey": key, "Content-Type": content_type}
    if path.name == MANIFEST:
        headers["x-upsert"] = "true"
        headers["Cache-Control"] = "max-age=60"
    address = STORAGE_ROOT + BUCKET + path.name
    request = Request(address, data=path.read_bytes(), headers=headers, method="POST")
    with urlopen(request, timeout=TIMEOUT_SECONDS) as response:
        if response.status not in (200, 201):
            raise OSError("备用源写入失败")


def verify_public_file(path):
    """从手机使用的公开地址分段读回文件，计算摘要，无需在磁盘再存一个 APK"""
    address = STORAGE_ROOT + "public/" + BUCKET + path.name
    expected = hashlib.sha256(path.read_bytes()).digest()
    actual = hashlib.sha256()
    with urlopen(address, timeout=TIMEOUT_SECONDS) as response:
        chunk = response.read(CHUNK_BYTES)
        while chunk:
            actual.update(chunk)
            chunk = response.read(CHUNK_BYTES)
    if actual.digest() != expected:
        raise OSError("备用源内容与发布文件不一致")
    print("备用源已核对", address)


def sync_mirror(release, asset, apk):
    """先上线并验证 APK，再更新清单，避免手机收到提醒却下载不到对应的文件"""
    manifest = make_manifest(release, asset, apk)
    key = os.environ.get("DISHPOISE_STORAGE_SECRET", "").strip()
    if not key:
        print("请通过项目控制台依次上传安装包和清单到", BUCKET)
        print(apk)
        print(manifest)
        return
    upload(apk, "application/vnd.android.package-archive", key)
    verify_public_file(apk)
    upload(manifest, "application/json", key)
    verify_public_file(manifest)
