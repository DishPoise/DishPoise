package com.zaowei.recipe;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import androidx.core.content.FileProvider;
import androidx.core.content.pm.PackageInfoCompat;

import java.io.File;
import java.io.IOException;
import java.util.Arrays;

/** 核对应用身份，把已验证的更新文件交给系统安装器 */
final class UpdateInstaller {
    private final Context context;
    private final PackageManager manager;

    /** 通过当前应用的包名和签名识别能够覆盖安装的版本 */
    UpdateInstaller(Context context) {
        this.context = context;
        this.manager = context.getPackageManager();
    }

    /** 从系统读取本机应用的版本信息 */
    PackageInfo installed() throws PackageManager.NameNotFoundException {
        return manager.getPackageInfo(context.getPackageName(), signatureFlag());
    }

    /** Android 9 起使用新的签名信息接口 */
    private int signatureFlag() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            return PackageManager.GET_SIGNING_CERTIFICATES;
        }
        return PackageManager.GET_SIGNATURES;
    }

    /** 返回实际签署当前安装包的证书列表 */
    private Signature[] signatures(PackageInfo info) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            if (info.signingInfo == null) {
                return new Signature[0];
            }
            return info.signingInfo.getApkContentsSigners();
        }
        return info.signatures;
    }

    /** 包名、编号、版本名、签名必须同时匹配 */
    void verify(File file, UpdateFeed release) throws IOException, PackageManager.NameNotFoundException {
        PackageInfo current = installed();
        PackageInfo next = manager.getPackageArchiveInfo(file.getAbsolutePath(), signatureFlag());
        if (next == null || !current.packageName.equals(next.packageName)) {
            throw new IOException("安装包与饭事有谱不匹配");
        }
        if (PackageInfoCompat.getLongVersionCode(next) != release.code || !release.version.equals(next.versionName)) {
            throw new IOException("安装包与发布版本不一致");
        }
        if (release.code <= PackageInfoCompat.getLongVersionCode(current)) {
            throw new IOException("当前已是相同或更新的版本");
        }
        Signature[] expected = signatures(current);
        if (expected == null || expected.length == 0 || !Arrays.equals(expected, signatures(next))) {
            throw new IOException("签名不一致，请保留当前应用");
        }
    }

    /** 系统按来源管理安装权限，旧版 Android 由安装器统一提示 */
    boolean needsPermission() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            return false;
        }
        return !manager.canRequestPackageInstalls();
    }

    /** 只打开本应用的授权页，用户可以直接返回 */
    Intent permissionPage() {
        Uri source = Uri.parse("package:" + context.getPackageName());
        return new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, source);
    }

    /** 只向系统安装器临时授予指定 APK 的读取权限 */
    Intent installPage(File file) {
        String authority = context.getPackageName() + ".fileprovider";
        Uri address = FileProvider.getUriForFile(context, authority, file);
        Intent intent = new Intent(Intent.ACTION_VIEW);
        intent.setDataAndType(address, "application/vnd.android.package-archive");
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        return intent;
    }
}
