package com.zaowei.recipe;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.IOException;
import java.net.URL;

import static org.junit.Assert.*;

/** 用固定的发布样例验证版本筛选和下载校验，全程离线 */
public class UpdateFeedTest implements UpdateTransfer.Progress {
    private static final String DIGEST = "sha256:ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
    private int percent;

    /** 每个测试使用独立的临时下载目录 */
    @Rule
    public TemporaryFolder folder = new TemporaryFolder();

    /** 保存最后一次收到的下载进度 */
    @Override
    public void report(int value) {
        percent = value;
    }

    /** 构造 GitHub 最新版本接口需要的字段 */
    private JSONObject release() throws JSONException {
        JSONObject asset = new JSONObject();
        asset.put("name", "DishPoise-v1.3.0-6.apk");
        asset.put("size", 3);
        asset.put("digest", DIGEST);
        JSONArray assets = new JSONArray();
        assets.put(asset);
        JSONObject root = new JSONObject();
        root.put("tag_name", "v1.3.0");
        root.put("assets", assets);
        return root;
    }

    /** 本机版本编号大于或等于线上时不重复提示 */
    @Test
    public void compareVersions() throws Exception {
        JSONObject root = release();
        UpdateFeed next = UpdateFeed.parse(root.toString(), 5);
        assertEquals(6, next.code);
        assertEquals("1.3.0", next.version);
        assertEquals("https://github.com/Windy-Field/DishPoise/releases/download/v1.3.0/DishPoise-v1.3.0-6.apk", next.address);
        assertNull(UpdateFeed.parse(root.toString(), 6));
        assertNull(UpdateFeed.parse(root.toString(), 7));
        root.put("draft", true);
        assertNull(UpdateFeed.parse(root.toString(), 5));
        root.put("draft", false);
        root.put("prerelease", true);
        assertNull(UpdateFeed.parse(root.toString(), 5));
    }

    /** 文件名与发布标签必须一致 */
    @Test(expected = JSONException.class)
    public void mismatch() throws Exception {
        JSONObject root = release();
        root.put("tag_name", "v1.4.0");
        UpdateFeed.parse(root.toString(), 5);
    }

    /** 资源跳转限制在项目使用的 HTTPS 下载域名 */
    @Test
    public void checkDownloadAddress() throws Exception {
        assertTrue(UpdateTransfer.accepts(new URL("https://release-assets.githubusercontent.com/file")));
        assertFalse(UpdateTransfer.accepts(new URL("http://github.com/file")));
        assertFalse(UpdateTransfer.accepts(new URL("https://example.org/file")));
    }

    /** 校验成功后能看到完整文件和百分之百进度 */
    @Test
    public void downloadComplete() throws Exception {
        UpdateFeed next = UpdateFeed.parse(release().toString(), 5);
        UpdateTransfer download = new UpdateTransfer(next, this);
        File file = folder.newFile();
        download.copy(new ByteArrayInputStream(new byte[] {97, 98, 99}), file);
        assertEquals(3L, file.length());
        assertEquals(100, percent);
    }

    /** 检查不完整的包、内容被改动的包，以及用户中途停止下载 */
    @Test
    public void interruptedDownloads() throws Exception {
        UpdateFeed next = UpdateFeed.parse(release().toString(), 5);
        UpdateTransfer download = new UpdateTransfer(next, this);
        expectFailure(download, new byte[] {97, 98});
        expectFailure(download, new byte[] {97, 98, 100});
        download.cancel();
        expectFailure(download, new byte[] {97, 98, 99});
    }

    /** 根据输入字节验证下载未被接受 */
    private void expectFailure(UpdateTransfer download, byte[] input) throws Exception {
        File file = folder.newFile();
        try {
            download.copy(new ByteArrayInputStream(input), file);
            fail("应当拒绝这次更新");
        } catch (IOException expected) {
            assertNotNull(expected.getMessage());
        }
    }
}
