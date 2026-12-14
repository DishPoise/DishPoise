"""集中维护饭事有谱的发布命名和版本保留规则"""

from pathlib import Path
import re
import subprocess


ROOT = Path(__file__).resolve().parents[1]
PACKAGE = "com.zaowei.recipe"
REPOSITORY = "Windy-Field/DishPoise"
FORK = "DishPoise/DishPoise"
BRANCH = "main"
# 只处理本项目的正式版本，实验标签和另有用途的文件不参与清理
TAG_PATTERN = re.compile(r"v([0-9]+)\.([0-9]+)\.([0-9]+)")
APK_PATTERN = re.compile(r"DishPoise-(v[0-9]+\.[0-9]+\.[0-9]+)-([1-9][0-9]{0,8})\.apk")


def read_command(arguments):
    """所有 Git 操作都在这个项目里执行，失败时停止后续步骤"""
    result = subprocess.check_output(arguments, cwd=ROOT, encoding="utf-8")
    return result.strip()


def version_numbers(tag):
    """按数字比较三段版本号，保证 1.10.0 排在 1.9.9 之后"""
    match = TAG_PATTERN.fullmatch(tag)
    if not match:
        raise ValueError("版本标签应当类似 v1.16.2")
    return int(match.group(1)), int(match.group(2)), int(match.group(3))


def older_tag(tag, current):
    """远端只保留最新正式版，跳过其他格式的标签和可能刚发布的更高版本"""
    if not TAG_PATTERN.fullmatch(tag):
        return False
    return version_numbers(tag) < version_numbers(current)


def old_patch(tag, current):
    """本机可保留每次功能升级的 x.y.0 标签，删除已有新版替代的补丁标签"""
    return older_tag(tag, current) and version_numbers(tag)[2] > 0


def old_package(name, current, code):
    """版本和安装编号都更小才删除，防止一次清理碰到下一版的上传文件"""
    match = APK_PATTERN.fullmatch(name)
    if not match:
        return False
    return older_tag(match.group(1), current) and int(match.group(2)) < code


def clean_local_tags(current):
    """只清理已经合入当前发布版本的补丁标签，保留分支和完整提交历史"""
    tags = read_command(["git", "tag", "--merged", current])
    for tag in tags.splitlines():
        if old_patch(tag, current):
            read_command(["git", "tag", "--delete", tag])
            print("已清理本地标签", tag)


def clean_local_apks(root, aapt):
    """只清理项目内未纳入版本控制且包名匹配的 APK，包括本次的构建和上传副本"""
    root = root.resolve()
    tracked = read_command(["git", "ls-files", "-z", "--", "*.apk"])
    protected = set(tracked.split("\0"))
    for path in root.rglob("*.apk"):
        if not path.is_file() or path.is_symlink() or path.resolve() != path:
            continue
        relative = path.relative_to(root)
        if ".git" in relative.parts or relative.as_posix() in protected:
            continue
        # 文件名可以被改动，用 Android 包名核对归属
        info = subprocess.run([aapt, "dump", "badging", path], capture_output=True, encoding="utf-8")
        if info.returncode != 0:
            print("无法识别安装包，已保留", relative)
            continue
        if not info.stdout.startswith("package: name='" + PACKAGE + "' "):
            continue
        path.unlink()
        print("已清理本地安装包", relative)
