package com.zaowei.recipe;

import org.json.JSONException;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

/** 手机先读小清单，只有连接失败或清单无法识别时才需要访问 GitHub */
class UpdateSource {
    static final String MIRROR = UpdateFeed.STORAGE + "latest.json";
    static final String ORIGINAL = "https://api.github.com/repos/" + UpdateFeed.REPOSITORY + "/releases/latest";

    // 版本清单很小，尽快换源。安装包较大，每次等待下一段数据的时间可以长一些
    private static final int CONNECT_MS = 6000;
    private static final int FEED_READ_MS = 7000;
    private static final int APK_READ_MS = 15000;
    // 分段读取清单，并在转成字符串之前限制总字节数
    private static final int BUFFER_BYTES = 8192;
    private static final int MAX_FEED_BYTES = 512 * 1024;

    /** 传入手机已安装的编号。请求出错和没有新版需要分开处理，避免断网时误报已是最新版 */
    UpdateFeed latest(long installed) throws IOException, JSONException {
        try {
            return UpdateFeed.parse(read(MIRROR), installed);
        } catch (IOException | JSONException unavailable) {
            String body = read(ORIGINAL);
            if (body == null) {
                return null;
            }
            return UpdateFeed.parse(body, installed);
        }
    }

    /** 备用桶没有清单时还要查主站。只有主仓库没有公开发布时才把 404 当作空列表 */
    String read(String address) throws IOException {
        HttpURLConnection connection = open(address, FEED_READ_MS);
        try {
            connection.setRequestProperty("Accept", "application/json");
            int status = connection.getResponseCode();
            if (status == HttpURLConnection.HTTP_NOT_FOUND && ORIGINAL.equals(address)) {
                return null;
            }
            if (status != HttpURLConnection.HTTP_OK) {
                throw new IOException("版本服务返回 " + status);
            }
            try (InputStream input = connection.getInputStream()) {
                return readBody(input);
            }
        } finally {
            connection.disconnect();
        }
    }

    /** 两个来源都用 UTF-8 保存中文更新说明 */
    private String readBody(InputStream input) throws IOException {
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        byte[] buffer = new byte[BUFFER_BYTES];
        int count = input.read(buffer);
        while (count != -1) {
            if (output.size() + count > MAX_FEED_BYTES) {
                throw new IOException("版本说明过长");
            }
            output.write(buffer, 0, count);
            count = input.read(buffer);
        }
        return output.toString(StandardCharsets.UTF_8.name());
    }

    /** 打开下载连接，跳转由下载模块逐次核对目标地址 */
    HttpURLConnection openDownload(String address) throws IOException {
        return open(address, APK_READ_MS);
    }

    /** 两种请求都只取原始字节，避免透明解压后下载大小与清单不一致 */
    private HttpURLConnection open(String address, int readTimeout) throws IOException {
        HttpURLConnection connection = (HttpURLConnection) new URL(address).openConnection();
        connection.setRequestProperty("User-Agent", "DishPoise-Android");
        connection.setRequestProperty("Accept-Encoding", "identity");
        connection.setUseCaches(false);
        connection.setInstanceFollowRedirects(false);
        connection.setConnectTimeout(CONNECT_MS);
        connection.setReadTimeout(readTimeout);
        return connection;
    }
}
