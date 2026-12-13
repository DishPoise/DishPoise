"""在签名电脑上构建测试 APK，核对远端提交后发布到 GitHub Releases"""

import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
from zipfile import ZipFile

import android_mirror


# 发布只读取个人主仓库。组织 Fork 用于协作，手机沿用原来的更新地址
ROOT = Path(__file__).resolve().parents[1]
REPOSITORY = "Windy-Field/DishPoise"
PACKAGE = "com.zaowei.recipe"
OUTPUT = ROOT / "android/app/build/outputs/apk/preview"
NOTES = ROOT / "docs/android_release.md"
# 本机测试签名的证书摘要，必须与旧版相同才能覆盖安装
CERTIFICATE = "6a0d0a256bea506bb8342166149e4625b17bb84e0dc810b6cb98d15f337b1422"
BUILD_TOOLS = "35.0.0"


def read_command(arguments):
    """读取命令的标准输出，失败时停止本次发布"""
    return subprocess.check_output(arguments, encoding="utf-8").strip()


def check_commit():
    """将发布标签固定在已经同步到远端 main 的提交上"""
    if read_command(["git", "status", "--porcelain"]):
        raise SystemExit("请先提交当前改动，再构建发布包")
    commit = read_command(["git", "rev-parse", "HEAD"])
    address = "https://github.com/" + REPOSITORY + ".git"
    remote = read_command(["git", "ls-remote", address, "refs/heads/main"])
    if remote.split()[0] != commit:
        raise SystemExit("当前提交和 GitHub main 不一致")
    return commit


def check_version(version, code):
    """新版本的安装编号必须高于已发布的测试包"""
    releases = read_command(["gh", "api", "repos/" + REPOSITORY + "/releases"])
    for release in json.loads(releases):
        if release["tag_name"] == "v" + version:
            raise SystemExit("同名发布已存在，请检查发布页和草稿")
        if release["draft"] or release["prerelease"]:
            continue
        for asset in release["assets"]:
            match = re.fullmatch(r"DishPoise-v[\d.]+-(\d+)\.apk", asset["name"])
            if match and int(match.group(1)) >= code:
                raise SystemExit("请递增 Android versionCode")


def check_package(apk, version, code):
    """验证包名、版本、签名和内置资源，确认旧测试包可以沿用本机签名"""
    sdk = os.environ.get("ANDROID_HOME") or os.environ.get("ANDROID_SDK_ROOT")
    if not sdk:
        raise SystemExit("请设置 ANDROID_HOME")
    tools = Path(sdk) / "build-tools" / BUILD_TOOLS
    manifest = read_command([tools / "aapt.exe", "dump", "badging", apk])
    expected = f"package: name='{PACKAGE}' versionCode='{code}' versionName='{version}'"
    if expected not in manifest or "application-debuggable" in manifest:
        raise SystemExit("发布包版本、包名或调试状态不正确")
    if "android.permission.REQUEST_INSTALL_PACKAGES" not in manifest:
        raise SystemExit("安装包缺少更新入口的系统权限")
    signer = read_command([tools / "apksigner.bat", "verify", "--print-certs", apk])
    if "certificate SHA-256 digest: " + CERTIFICATE not in signer:
        raise SystemExit("签名已变化，不能覆盖现有手机上的测试版")
    subprocess.run([tools / "zipalign.exe", "-c", "4", apk], check=True)

    frontend = ROOT / "frontend"
    with ZipFile(apk) as archive:
        for path in frontend.rglob("*"):
            if path.is_file():
                entry = "assets/public/" + path.relative_to(frontend).as_posix()
                if path.read_bytes() != archive.read(entry):
                    raise SystemExit("打包资源与源码不符：" + entry)


def public_download(tag, apk, digest):
    """发布完成后从正式记录读取下载链接，草稿的临时链接在发布时会改变"""
    endpoint = "repos/" + REPOSITORY + "/releases/tags/" + tag
    release = json.loads(read_command(["gh", "api", endpoint]))
    for asset in release["assets"]:
        if asset["name"] == apk.name and asset.get("digest") == digest:
            android_mirror.sync_mirror(release, asset, apk)
            return asset["browser_download_url"]
    raise SystemExit("已发布，请在 GitHub 发布页核对正式下载地址")


def publish(commit, tag, apk):
    """先把文件传到草稿，远端摘要与本地一致才向手机开放"""
    name = "饭事有谱 " + tag + " · Android 测试版"
    create = ["gh", "release", "create", tag, str(apk), "--draft", "--target", commit]
    create.extend(["--repo", REPOSITORY, "--title", name, "--notes-file", str(NOTES)])
    subprocess.run(create, check=True)
    view = ["gh", "release", "view", tag, "--repo", REPOSITORY, "--json", "assets"]
    assets = json.loads(read_command(view))["assets"]
    digest = "sha256:" + hashlib.sha256(apk.read_bytes()).hexdigest()
    for asset in assets:
        if asset["name"] == apk.name and asset.get("digest") == digest:
            edit = ["gh", "release", "edit", tag, "--repo", REPOSITORY, "--draft=false", "--latest"]
            subprocess.run(edit, check=True)
            address = public_download(tag, apk, digest)
            print("下载地址", address)
            print("校验值", digest)
            return
    raise SystemExit("发布草稿中的 APK 校验未通过，请核对后重试")


def main():
    """先构建当前提交，再用版本号和安装编号命名发布文件"""
    os.chdir(ROOT)
    commit = check_commit()
    package = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))
    version = package["version"]
    if not re.fullmatch(r"\d+\.\d+\.\d+", version):
        raise SystemExit("请使用三段数字版本号")
    if not NOTES.read_text(encoding="utf-8").strip():
        raise SystemExit("请填写本次更新说明")

    subprocess.run(["npm.cmd", "run", "android:preview"], check=True)
    metadata = json.loads((OUTPUT / "output-metadata.json").read_text(encoding="utf-8"))
    code = metadata["elements"][0]["versionCode"]
    check_version(version, code)
    apk = OUTPUT / "app-preview.apk"
    if apk.stat().st_size > android_mirror.MAX_FILE_BYTES:
        raise SystemExit("安装包超过备用下载桶的单文件限制，请先调整包体或存储配置")
    check_package(apk, version, code)
    if check_commit() != commit:
        raise SystemExit("构建期间项目版本发生了变化")

    tag = "v" + version
    target = OUTPUT / f"DishPoise-{tag}-{code}.apk"
    shutil.copyfile(apk, target)
    publish(commit, tag, target)


if __name__ == "__main__":
    main()
