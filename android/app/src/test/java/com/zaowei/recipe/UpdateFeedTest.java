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
import java.net.HttpURLConnection;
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

    /** 用两份独立的响应模拟清单故障和安装包截断，不依赖外网 */
    private static class TestSource extends UpdateSource {
        String mirror;
        String original;
        int reads;
        int downloads;
        boolean corruptBackup;

        /** 缺少模拟响应时当作网络中断 */
        @Override
        String read(String address) throws IOException {
            reads = reads + 1;
            if (address.equals(MIRROR)) {
                if (mirror == null) {
                    throw new IOException("清单请求超时");
                }
                return mirror;
            }
            assertEquals(ORIGINAL, address);
            return original;
        }

        /** 主站只发出第一个字节，备用站点发送完整文件或错误内容 */
        @Override
        HttpURLConnection openDownload(String address) throws IOException {
            downloads = downloads + 1;
            URL target = new URL(address);
            if (downloads == 1) {
                assertEquals("github.com", target.getHost());
                return new TestConnection(target, new byte[] {97});
            }
            assertEquals(UpdateFeed.STORAGE + "DishPoise-v1.3.0-6.apk", address);
            if (corruptBackup) {
                return new TestConnection(target, new byte[] {97, 98, 100});
            }
            return new TestConnection(target, new byte[] {97, 98, 99});
        }
    }

    /** 只在内存中模拟 HTTP 连接，让正式下载逻辑负责文件写入和校验 */
    private static class TestConnection extends HttpURLConnection {
        private final byte[] body;

        /** 将本次请求与测试内容配对 */
        TestConnection(URL url, byte[] body) {
            super(url);
            this.body = body;
        }

        /** 记录连接状态，不打开真实网络 */
        @Override
        public void connect() {
            connected = true;
        }

        /** 模拟本次连接结束 */
        @Override
        public void disconnect() {
            connected = false;
        }

        /** 测试只读取本地数据 */
        @Override
        public boolean usingProxy() {
            return false;
        }

        /** 服务器返回成功时，文件仍有可能只收到一部分 */
        @Override
        public int getResponseCode() {
            return HTTP_OK;
        }

        /** 返回本次模拟的文件内容 */
        @Override
        public ByteArrayInputStream getInputStream() {
            return new ByteArrayInputStream(body);
        }
    }

    /** 正常只读一份清单，超时或损坏时改查主仓库 */
    @Test
    public void checkBothSources() throws Exception {
        TestSource source = new TestSource();
        source.original = release().toString();
        source.mirror = source.original;
        assertEquals(6, source.latest(5).code);
        assertEquals(1, source.reads);
        assertNull(source.latest(6));
        assertEquals(2, source.reads);
        source.mirror = null;
        assertEquals(6, source.latest(5).code);
        source.mirror = "{";
        assertEquals(6, source.latest(5).code);
        assertEquals(6, source.reads);
        source.original = null;
        assertNull(source.latest(5));
    }

    /** 主站截断后从零开始下载备用包，两份都损坏时清理临时文件 */
    @Test
    public void retryDownload() throws Exception {
        UpdateFeed next = UpdateFeed.parse(release().toString(), 5);
        TestSource source = new TestSource();
        UpdateTransfer download = new UpdateTransfer(next, this, source);
        File file = folder.newFile();
        download.download(file);
        assertEquals(2, source.downloads);
        assertEquals(3L, file.length());
        source.downloads = 0;
        source.corruptBackup = true;
        try {
            download.download(file);
            fail("备用文件也必须核对摘要");
        } catch (IOException expected) {
            assertFalse(file.exists());
            assertEquals(2, source.downloads);
        }
        download.cancel();
        try {
            download.download(file);
            fail("已经取消的任务不能再下载");
        } catch (IOException expected) {
            assertEquals(2, source.downloads);
        }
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
