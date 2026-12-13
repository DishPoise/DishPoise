package com.zaowei.recipe;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;

/** 只从项目的最新公开发布中选择与标签、版本编号匹配的安装包 */
final class UpdateFeed {
    // 两个下载根目录随安装包发布。清单只提供版本和文件名，不能另选下载站点
    static final String REPOSITORY = "Windy-Field/DishPoise";
    static final String STORAGE_HOST = "bnhxopdzwpsdybhayqbt.supabase.co";
    static final String STORAGE_PATH = "/storage/v1/object/public/dishpoise-updates/";
    static final String STORAGE = "https://" + STORAGE_HOST + STORAGE_PATH;
    private static final String DOWNLOAD = "https://github.com/" + REPOSITORY + "/releases/download/";
    // 限制单次下载的字节数。主站可容纳的文件比当前备用桶大
    private static final long MAX_APK_BYTES = 200L * 1024 * 1024;

    final String version;
    final int code;
    final String notes;
    final String address;
    final String backupAddress;
    final long bytes;
    final String checksum;

    /** 保存本次检查得到的版本和文件信息，下载时沿用同一份记录 */
    private UpdateFeed(String tag, int number, String description, JSONObject asset) throws JSONException {
        version = tag.substring(1);
        code = number;
        notes = description;
        address = DOWNLOAD + tag + "/" + asset.getString("name");
        backupAddress = STORAGE + asset.getString("name");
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

    /** 前台检查和系统后台提醒共用相同的版本选择规则 */
    static UpdateFeed latest(long installed) throws IOException, JSONException {
        return new UpdateSource().latest(installed);
    }
}
