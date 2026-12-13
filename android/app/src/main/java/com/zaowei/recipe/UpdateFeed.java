package com.zaowei.recipe;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

/** 只从项目的最新公开发布中选择与标签、版本编号匹配的安装包 */
final class UpdateFeed {
    private static final String REPOSITORY = "Windy-Field/DishPoise";
    private static final String LATEST = "https://api.github.com/repos/" + REPOSITORY + "/releases/latest";
    private static final String DOWNLOAD = "https://github.com/" + REPOSITORY + "/releases/download/";
    private static final int TIMEOUT_MS = 15000;
    private static final int MAX_FEED_BYTES = 512 * 1024;
    private static final long MAX_APK_BYTES = 200L * 1024 * 1024;

    final String version;
    final int code;
    final String notes;
    final String address;
    final long bytes;
    final String checksum;

    /** 保存本次检查得到的版本和文件信息，下载时沿用同一份记录 */
    private UpdateFeed(String tag, int number, String description, JSONObject asset) throws JSONException {
        version = tag.substring(1);
        code = number;
        notes = description;
        address = DOWNLOAD + tag + "/" + asset.getString("name");
        bytes = asset.getLong("size");
        checksum = asset.getString("digest");
    }

    /** 版本号来自发布时的文件名，例如 DishPoise-v1.3.0-6.apk */
    static UpdateFeed parse(String body, long installed) throws JSONException {
        JSONObject release = new JSONObject(body);
        if (release.optBoolean("draft") || release.optBoolean("prerelease")) {
            return null;
        }
        String tag = release.getString("tag_name");
        if (!tag.matches("v[0-9]+\\.[0-9]+\\.[0-9]+")) {
            throw new JSONException("版本标签格式不正确");
        }
        String prefix = "DishPoise-" + tag + "-";
        JSONArray assets = release.getJSONArray("assets");
        for (int index = 0; index < assets.length(); index = index + 1) {
            JSONObject asset = assets.getJSONObject(index);
            String name = asset.getString("name");
            if (!name.startsWith(prefix) || !name.endsWith(".apk")) {
                continue;
            }
            String number = name.substring(prefix.length(), name.length() - 4);
            if (!number.matches("[1-9][0-9]{0,8}")) {
                continue;
            }
            int code = Integer.parseInt(number);
            if (code <= installed) {
                return null;
            }
            UpdateFeed update = new UpdateFeed(tag, code, release.optString("body", ""), asset);
            if (update.bytes <= 0 || update.bytes > MAX_APK_BYTES) {
                throw new JSONException("安装包大小超出范围");
            }
            if (!update.checksum.matches("sha256:[0-9a-f]{64}")) {
                throw new JSONException("缺少安装包校验值");
            }
            return update;
        }
        throw new JSONException("发布中缺少对应版本的安装包");
    }

    /** 前台检查和后台通知共用一个公开接口，当前版本已是最新时返回空值 */
    static UpdateFeed latest(long installed) throws IOException, JSONException {
        HttpURLConnection connection = open(LATEST);
        try {
            connection.setRequestProperty("Accept", "application/vnd.github+json");
            int status = connection.getResponseCode();
            // 全部测试版撤回后，GitHub 的最新发布接口会返回 404
            if (status == HttpURLConnection.HTTP_NOT_FOUND) {
                return null;
            }
            if (status != HttpURLConnection.HTTP_OK) {
                throw new IOException("版本服务返回 " + status);
            }
            try (InputStream input = connection.getInputStream()) {
                ByteArrayOutputStream output = new ByteArrayOutputStream();
                byte[] buffer = new byte[8192];
                int count = input.read(buffer);
                while (count != -1) {
                    if (output.size() + count > MAX_FEED_BYTES) {
                        throw new IOException("版本说明过长");
                    }
                    output.write(buffer, 0, count);
                    count = input.read(buffer);
                }
                String body = output.toString(StandardCharsets.UTF_8.name());
                return parse(body, installed);
            }
        } finally {
            connection.disconnect();
        }
    }

    /** 限定连接与读取的等待时长，重定向由下载模块逐次处理 */
    static HttpURLConnection open(String address) throws IOException {
        HttpURLConnection connection = (HttpURLConnection) new URL(address).openConnection();
        connection.setRequestProperty("User-Agent", "DishPoise-Android");
        connection.setRequestProperty("Accept-Encoding", "identity");
        connection.setUseCaches(false);
        connection.setInstanceFollowRedirects(false);
        connection.setConnectTimeout(TIMEOUT_MS);
        connection.setReadTimeout(TIMEOUT_MS);
        return connection;
    }
}
