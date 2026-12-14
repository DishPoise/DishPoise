"""在签名电脑上构建测试 APK，核对远端提交后发布到 GitHub Releases"""

import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
from zipfile import ZipFile

import android_github
import android_mirror
from android_versions import PACKAGE, REPOSITORY, ROOT, clean_local_apks, clean_local_tags
from android_versions import read_command, version_numbers


# 发布只读取个人主仓库。组织 Fork 用于协作，手机沿用原来的更新地址
OUTPUT = ROOT / "android/app/build/outputs/apk/preview"
NOTES = ROOT / "docs/android_release.md"
# 本机测试签名的证书摘要，必须与旧版相同才能覆盖安装
CERTIFICATE = "6a0d0a256bea506bb8342166149e4625b17bb84e0dc810b6cb98d15f337b1422"
BUILD_TOOLS = "35.0.0"
SDK_FILE = ROOT / "android/local.properties"


def check_commit():
    """将发布标签固定在已经同步到远端 main 的提交上"""
    if read_command(["git", "status", "--porcelain"]):
        raise SystemExit("请先提交当前改动，再构建发布包")
    commit = read_command(["git", "rev-parse", "HEAD"])
    remote = read_command(["git", "ls-remote", android_github.UPSTREAM_URL, "refs/heads/main"])
    if not remote or remote.split()[0] != commit:
        raise SystemExit("当前提交和 GitHub main 不一致")
    return commit


def android_tools():
    """核对工具位置，避免发布完成后才发现无法识别本地 APK"""
    sdk = os.environ.get("ANDROID_HOME") or os.environ.get("ANDROID_SDK_ROOT")
    # Android Studio 通常把 SDK 写在项目里，命令行也可以复用这个路径
    if not sdk and SDK_FILE.is_file():
        for line in SDK_FILE.read_text(encoding="utf-8").splitlines():
            if line.startswith("sdk.dir="):
                value = line.split("=", 1)[1].strip()
                sdk = value.replace("\\:", ":").replace("\\\\", "\\")
                break
    if not sdk:
        raise SystemExit("请设置 ANDROID_HOME 或 android/local.properties 中的 sdk.dir")
    tools = Path(sdk) / "build-tools" / BUILD_TOOLS
    if not (tools / "aapt.exe").is_file():
        raise SystemExit("未找到 Android 构建工具，请核对 ANDROID_HOME")
    return tools


def check_package(apk, version, code):
    """核对同一份安装包的身份、签名和内置资源，确认旧手机可以覆盖安装"""
    tools = android_tools()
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
            return
    raise SystemExit("发布草稿中的 APK 校验未通过，请核对后重试")


def finish_release(tag, commit, resume):
    """重试时从正式发布记录开始，两个下载源和组织仓库均可用才回收旧文件"""
    release = android_github.latest_release(tag)
    asset = android_github.release_asset(release)
    android_github.fetch_release_tag(tag, commit, resume)
    android_github.sync_fork(commit)
    apk = OUTPUT / asset["name"]
    android_mirror.sync_mirror(release, asset, apk, resume)

    # 等待上传期间可能有另一台电脑发布。新版已经更换时必须停止
    current = android_github.latest_release(tag)
    if android_github.release_asset(current)["digest"] != asset["digest"]:
        raise SystemExit("最新安装包有变化，已停止清理")
    android_mirror.request_action("clean", tag)
    android_github.clean_github(tag, asset)
    clean_local_tags(tag)
    clean_local_apks(ROOT, android_tools() / "aapt.exe")
    print("发布完成", tag, asset["browser_download_url"])


def build_release(version, tag, commit):
    """先检查备用源可用性，再用当前签名构建并发布"""
    if not NOTES.read_text(encoding="utf-8").strip():
        raise SystemExit("请填写本次更新说明")
    android_mirror.request_action("status", tag)
    subprocess.run(["npm.cmd", "run", "android:preview"], check=True)
    metadata = json.loads((OUTPUT / "output-metadata.json").read_text(encoding="utf-8"))
    code = metadata["elements"][0]["versionCode"]
    android_github.check_version(tag, code)
    apk = OUTPUT / "app-preview.apk"
    if apk.stat().st_size > android_mirror.MAX_FILE_BYTES:
        raise SystemExit("安装包超过备用下载桶的单文件限制，请先调整包体或存储配置")
    check_package(apk, version, code)
    if check_commit() != commit:
        raise SystemExit("构建期间项目版本发生了变化")

    target = OUTPUT / f"DishPoise-{tag}-{code}.apk"
    shutil.copyfile(apk, target)
    publish(commit, tag, target)


def main():
    """正式发布用默认命令，网络中断后可以跳过重新构建和创建 Release"""
    parser = argparse.ArgumentParser(description="发布饭事有谱并清理已被替代的版本")
    parser.add_argument("--finish", action="store_true", help="继续已公开版本的同步和清理")
    args = parser.parse_args()
    os.chdir(ROOT)
    android_tools()
    commit = check_commit()
    package = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))
    version = package["version"]
    tag = "v" + version
    version_numbers(tag)
    if not args.finish:
        build_release(version, tag, commit)
    finish_release(tag, commit, args.finish)


if __name__ == "__main__":
    main()
