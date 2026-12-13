package com.zaowei.recipe;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Locale;

/** 分块下载手机安装包，整份文件校验通过后才交给安装界面 */
final class UpdateTransfer {
    // 按 64 KiB 分段写入，最多跟随四次跳转。每前进五个百分点刷新一次界面
    private static final int BUFFER_BYTES = 64 * 1024;
    private static final int MAX_REDIRECTS = 4;
    private static final int PROGRESS_INTERVAL = 5;

    /** 由手机界面接收下载百分比 */
    interface Progress {
        /** 进度从 0 到 100 */
        void report(int percent);
    }

    private final UpdateSource source;
    private final UpdateFeed release;
    private final Progress progress;
    private volatile boolean cancelled;

    /** 一次下载只对应用户选中的一个版本 */
    UpdateTransfer(UpdateFeed release, Progress progress) {
        this(release, progress, new UpdateSource());
    }

    /** 将网络连接和文件校验分开，测试时可以模拟主站中途断线 */
    UpdateTransfer(UpdateFeed release, Progress progress, UpdateSource source) {
        this.source = source;
        this.release = release;
        this.progress = progress;
    }

    /** 读取下一块文件前检查取消标记 */
    void cancel() {
        cancelled = true;
    }

    /** 下载结束到校验完成期间也允许取消 */
    boolean isCancelled() {
        return cancelled;
    }

    /** 发布文件会跳转到 GitHub 的资源服务器 */
    static boolean accepts(URL target) {
        if (!"https".equals(target.getProtocol()) || target.getUserInfo() != null) {
            return false;
        }
        String host = target.getHost();
        if (host.equals(UpdateFeed.STORAGE_HOST)) {
            return target.getPath().startsWith(UpdateFeed.STORAGE_PATH);
        }
        return host.equals("github.com") || host.equals("release-assets.githubusercontent.com")
            || host.equals("objects.githubusercontent.com");
    }

    /** 跟随有限次数的下载跳转，只有成功响应才交给文件写入逻辑 */
    private HttpURLConnection connect(String address) throws IOException {
        URL target = new URL(address);
        for (int attempt = 0; attempt <= MAX_REDIRECTS; attempt = attempt + 1) {
            if (cancelled || !accepts(target)) {
                break;
            }
            HttpURLConnection connection = source.openDownload(target.toString());
            try {
                int status = connection.getResponseCode();
                if (status == HttpURLConnection.HTTP_OK) {
                    return connection;
                }
                String location = connection.getHeaderField("Location");
                if (status < 300 || status >= 400 || location == null) {
                    throw new IOException("下载服务返回 " + status);
                }
                target = new URL(target, location);
            } catch (IOException error) {
                connection.disconnect();
                throw error;
            }
            connection.disconnect();
        }
        throw new IOException("下载已停止");
    }

    /** 边保存边计算摘要，避免把整个安装包读进手机内存 */
    void copy(InputStream input, File target) throws IOException, NoSuchAlgorithmException {
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        long total = 0;
        int previous = 0;
        try (FileOutputStream output = new FileOutputStream(target)) {
            byte[] buffer = new byte[BUFFER_BYTES];
            int count = input.read(buffer);
            while (count != -1) {
                total = total + count;
                if (cancelled || total > release.bytes) {
                    throw new IOException("下载已取消或大小不符");
                }
                output.write(buffer, 0, count);
                digest.update(buffer, 0, count);
                int percent = (int) (total * 100 / release.bytes);
                if (percent >= previous + PROGRESS_INTERVAL || percent == 100) {
                    progress.report(percent);
                    previous = percent;
                }
                count = input.read(buffer);
            }
        }
        StringBuilder actual = new StringBuilder("sha256:");
        for (byte value : digest.digest()) {
            actual.append(String.format(Locale.ROOT, "%02x", value & 255));
        }
        if (cancelled || total != release.bytes || !release.checksum.equals(actual.toString())) {
            throw new IOException("安装包校验失败");
        }
    }

    /**
     * 主站失败时只切换一次，备用文件要通过同一份长度和摘要检查
     * 用户点了取消就结束本次下载，避免又从另一个站点消耗手机流量
     */
    void download(File target) throws IOException, NoSuchAlgorithmException {
        try {
            downloadFrom(release.address, target);
        } catch (IOException failure) {
            if (cancelled) {
                throw failure;
            }
            progress.report(0);
            downloadFrom(release.backupAddress, target);
        }
    }

    /** 每个来源都从头写入临时文件，下载失败时丢弃不完整的文件 */
    private void downloadFrom(String address, File target) throws IOException, NoSuchAlgorithmException {
        HttpURLConnection connection = connect(address);
        try (InputStream input = connection.getInputStream()) {
            copy(input, target);
        } catch (IOException | NoSuchAlgorithmException error) {
            target.delete();
            throw error;
        } finally {
            connection.disconnect();
        }
    }
}
