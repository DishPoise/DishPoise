"""核对 GitHub 正式发布、同步组织仓库，并清理已被新版替代的下载"""

import json
import subprocess

from android_versions import APK_PATTERN, BRANCH, FORK, REPOSITORY, ROOT
from android_versions import old_package, older_tag, read_command, version_numbers


# 所有远端操作都指定仓库，不依赖签名电脑是否改过 origin 的地址
RELEASES = "repos/" + REPOSITORY + "/releases"
UPSTREAM_URL = "https://github.com/" + REPOSITORY + ".git"


def list_releases():
    """读取所有分页，避免遗漏很久以前的公开版本或同名草稿"""
    output = read_command(["gh", "api", RELEASES, "--paginate", "--slurp"])
    result = []
    for page in json.loads(output):
        result.extend(page)
    return result


def check_version(tag, code):
    """同时检查用户看到的版本号和 Android 安装编号，防止回退"""
    for release in list_releases():
        previous = release["tag_name"]
        if previous == tag:
            raise SystemExit("存在同名发布。已正式发布时可用 npm run android:finish 继续同步")
        if release["draft"] or release["prerelease"]:
            continue
        for asset in release["assets"]:
            match = APK_PATTERN.fullmatch(asset["name"])
            if not match:
                continue
            if version_numbers(match.group(1)) >= version_numbers(tag):
                raise SystemExit("请递增应用版本号")
            if int(match.group(2)) >= code:
                raise SystemExit("请递增 Android versionCode")


def latest_release(tag):
    """只允许使用当前最新的正式版，旧任务晚到时不能改动新版"""
    latest = json.loads(read_command(["gh", "api", RELEASES + "/latest"]))
    if latest["tag_name"] != tag or latest["draft"] or latest["prerelease"]:
        raise SystemExit("最新正式版已经变化，已停止清理")
    return latest


def release_asset(release):
    """只接受一个与版本标签匹配的 Android 安装包"""
    if len(release["assets"]) != 1:
        raise SystemExit("正式版文件数量异常")
    asset = release["assets"][0]
    match = APK_PATTERN.fullmatch(asset["name"])
    if not match or match.group(1) != release["tag_name"]:
        raise SystemExit("安装包与发布标签不符")
    url = "https://github.com/" + REPOSITORY + "/releases/download/"
    if asset["browser_download_url"] != url + release["tag_name"] + "/" + asset["name"]:
        raise SystemExit("安装包下载地址异常")
    return asset


def sync_fork(commit):
    """同步组织主分支并核对发布提交，保留组织成员已经合入的其他工作"""
    repo = "repos/" + FORK
    parent = read_command(["gh", "api", repo, "--jq", ".parent.full_name"])
    if parent != REPOSITORY:
        raise SystemExit("组织仓库的上游已变化")
    read_command(["gh", "api", "--method", "POST", repo + "/merge-upstream", "-f", "branch=" + BRANCH])
    comparison = repo + "/compare/" + commit + "..." + BRANCH
    state = read_command(["gh", "api", comparison, "--jq", ".status"])
    if state not in ("identical", "ahead"):
        raise SystemExit("组织仓库还没有包含本次提交，请检查合并冲突")
    print("组织仓库已同步", FORK, commit)


def fetch_release_tag(tag, commit, resume):
    """保留新标签，先核对远端提交，避免覆盖本机已有的同名标签"""
    ref = "refs/tags/" + tag
    read_command(["git", "fetch", "--no-tags", UPSTREAM_URL, ref + ":" + ref])
    actual = read_command(["git", "rev-list", "-n", "1", ref])
    if actual == commit:
        return
    if not resume:
        raise SystemExit("发布标签未指向待发布的提交")
    # 续跑时主分支可能已经有新提交，仍须确认发布的版本属于当前分支
    read_command(["git", "merge-base", "--is-ancestor", actual, commit])


def old_release_tags(releases, tag, code):
    """仅选择旧的正式 APK 发布。草稿、预发布和混有其他附件的记录保留"""
    result = []
    for release in releases:
        name = release["tag_name"]
        if release["draft"] or release["prerelease"] or not older_tag(name, tag):
            continue
        assets = release["assets"]
        if len(assets) != 1:
            continue
        filename = assets[0]["name"]
        if filename.startswith("DishPoise-" + name + "-") and old_package(filename, tag, code):
            result.append(name)
    return result


def clean_github(tag, asset):
    """确认新包仍在发布页，按版本清理旧记录。重试时只处理剩余的项目"""
    match = APK_PATTERN.fullmatch(asset["name"])
    tags = old_release_tags(list_releases(), tag, int(match.group(2)))
    for previous in tags:
        latest = release_asset(latest_release(tag))
        if latest["digest"] != asset["digest"]:
            raise SystemExit("安装包已变化，已停止清理")
        command = ["gh", "release", "delete", previous, "--repo", REPOSITORY, "--cleanup-tag", "--yes"]
        subprocess.run(command, cwd=ROOT, check=True)
        print("已清理旧发布", previous)
    if old_release_tags(list_releases(), tag, int(match.group(2))):
        raise SystemExit("GitHub 仍有旧安装包，请稍后继续清理")
