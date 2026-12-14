"""只使用临时目录和模拟发布记录验证版本保留规则"""

from pathlib import Path
import tempfile
from subprocess import CompletedProcess
from unittest.mock import patch

import android_github
import android_mirror
import android_versions
import publish_android


CURRENT = "v1.16.2"
CODE = 27


def sample_release(tag, code):
    """构造一个符合应用命名规则的正式发布"""
    name = f"DishPoise-{tag}-{code}.apk"
    url = "https://github.com/" + android_versions.REPOSITORY + "/releases/download/" + tag + "/" + name
    asset = {"name": name, "browser_download_url": url, "digest": "sha256:" + "0" * 64, "size": 1}
    return {"draft": False, "prerelease": False, "tag_name": tag, "assets": [asset]}


def check_retention():
    """远端移除旧正式包，本地保留功能版标签，其他用途的文件不能被误删"""
    feature = sample_release("v1.16.0", 25)
    patch_release = sample_release("v1.16.1", 26)
    current = sample_release(CURRENT, CODE)
    future = sample_release("v1.16.3", 28)
    draft = sample_release("v1.15.1", 22)
    draft["draft"] = True
    preview = sample_release("v1.15.2", 23)
    preview["prerelease"] = True
    other = sample_release("v1.15.3", 24)
    other["assets"].append({"name": "unrelated.zip"})
    releases = [current, feature, patch_release, future, draft, preview, other]
    assert android_github.old_release_tags(releases, CURRENT, CODE) == ["v1.16.0", "v1.16.1"]
    assert android_versions.old_patch("v1.9.9", "v1.10.0")
    assert not android_versions.old_patch("v1.16.0", CURRENT)
    assert not android_versions.old_patch(CURRENT, CURRENT)
    assert not android_versions.old_patch("v1.16.3", CURRENT)
    assert not android_versions.old_patch("other-tag", CURRENT)
    assert not android_versions.old_package("DishPoise-v1.16.1-29.apk", CURRENT, CODE)
    assert not android_versions.old_package("Other-v1.16.0-1.apk", CURRENT, CODE)


def fake_package_info(command, capture_output, encoding):
    """模拟 Android SDK 读取包名，临时文件无需包含真实应用"""
    if command[-1].name == "other.apk":
        package = "other.app"
    else:
        package = android_versions.PACKAGE
    text = "package: name='" + package + "' versionCode='1'"
    return CompletedProcess(command, 0, stdout=text)


def check_apks():
    """同一项目的旧包和新包都要清理，受版本控制的文件和其他应用不动"""
    with tempfile.TemporaryDirectory() as work:
        root = Path(work).resolve()
        names = ["app-preview.apk", "DishPoise-v1.16.2-27.apk", "old.apk", "other.apk", "tracked.apk", "keep.txt"]
        for name in names:
            (root / name).write_bytes(b"test")
        with patch.object(android_versions, "read_command", return_value="tracked.apk"):
            with patch.object(android_versions.subprocess, "run", fake_package_info):
                android_versions.clean_local_apks(root, "aapt")
        remaining = []
        for path in root.iterdir():
            remaining.append(path.name)
        assert sorted(remaining) == ["keep.txt", "other.apk", "tracked.apk"]


def check_download_gate():
    """备用包校验失败时不应切换清单，核对成功后才允许发布"""
    release = sample_release(CURRENT, CODE)
    asset = release["assets"][0]
    with tempfile.TemporaryDirectory() as work:
        path = Path(work) / asset["name"]
        with patch.object(android_mirror, "request_action") as action:
            with patch.object(android_mirror, "verify_download", side_effect=[None, ValueError("校验失败")]):
                try:
                    android_mirror.sync_mirror(release, asset, path, True)
                except ValueError as error:
                    assert str(error) == "校验失败"
                else:
                    raise AssertionError("备用包损坏时应停止发布")
            action.assert_called_once_with("sync", CURRENT)


def check_finish_gate():
    """模拟中途断网，不能提前清理 GitHub、更新桶和本机文件"""
    release = sample_release(CURRENT, CODE)
    with patch.object(android_github, "latest_release", return_value=release):
        with patch.object(android_github, "fetch_release_tag"):
            with patch.object(android_github, "sync_fork") as sync_fork:
                verify_failed_finish(sync_fork)


def verify_failed_finish(sync_fork):
    """确认组织仓库已同步，验证清单失败时没有任何删除动作"""
    with patch.object(android_mirror, "sync_mirror", side_effect=OSError("网络中断")):
        with patch.object(android_mirror, "request_action") as action:
            with patch.object(android_github, "clean_github") as cleanup:
                try:
                    publish_android.finish_release(CURRENT, "commit", True)
                except OSError as error:
                    assert str(error) == "网络中断"
                else:
                    raise AssertionError("验证失败后应停止清理")
                sync_fork.assert_called_once_with("commit")
                cleanup.assert_not_called()
                action.assert_not_called()


if __name__ == "__main__":
    check_retention()
    check_apks()
    check_download_gate()
    check_finish_gate()
    print("ANDROID_RELEASE_TESTS_PASSED")
