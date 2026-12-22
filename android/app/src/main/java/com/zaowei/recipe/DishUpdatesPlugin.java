package com.zaowei.recipe;

import android.content.Intent;
import android.content.pm.PackageInfo;
import androidx.activity.result.ActivityResult;
import androidx.core.content.pm.PackageInfoCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.IOException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** 为饭事有谱提供版本检查、下载和系统安装确认入口 */
@CapacitorPlugin(name = "DishUpdates")
public class DishUpdatesPlugin extends Plugin implements UpdateTransfer.Progress {
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private volatile UpdateFeed available;
    private volatile UpdateTransfer transfer;
    private volatile boolean closed;
    private UpdateInstaller installer;
    private UpdateSchedule schedule;

    /** 初始化应用专用的安装器 */
    @Override
    public void load() {
        installer = new UpdateInstaller(getContext());
        schedule = new UpdateSchedule(getContext());
    }

    /** 开关代表用户的选择，另一个字段说明系统目前能否发送提醒 */
    private void putReminderState(JSObject result, UpdateReminder state) {
        result.put("background", state != UpdateReminder.OFF);
        result.put("reminderState", state.name());
    }

    /** 返回本机版本和提醒设置，首次打开和回到前台时使用 */
    @PluginMethod
    public void status(PluginCall call) {
        try {
            PackageInfo current = installer.installed();
            JSObject result = new JSObject();
            result.put("version", current.versionName);
            result.put("automatic", schedule.automatic());
            putReminderState(result, schedule.restore());
            result.put("fromNotification", UpdateJob.consumeTap(getActivity().getIntent()));
            result.put("needsPermission", installer.needsPermission());
            call.resolve(result);
        } catch (Exception error) {
            call.reject("读取应用版本失败");
        }
    }

    /** 启动检查只在应用内显示提示，不申请系统通知权限 */
    @PluginMethod
    public void setAutomatic(PluginCall call) {
        Boolean enabled = call.getBoolean("enabled");
        if (enabled == null) {
            call.reject("请选择是否自动检查更新");
            return;
        }
        try {
            schedule.setAutomatic(enabled);
            call.resolve();
        } catch (RuntimeException error) {
            call.reject("未能保存自动更新提示设置");
        }
    }

    /** 根据手机上的开关启用或停用定时检查 */
    @PluginMethod
    public void reminders(PluginCall call) {
        Boolean enabled = call.getBoolean("enabled");
        if (enabled == null) {
            call.reject("请选择是否开启提醒");
            return;
        }
        try {
            JSObject result = new JSObject();
            putReminderState(result, schedule.setReminders(enabled));
            call.resolve(result);
        } catch (RuntimeException error) {
            call.reject("请检查系统后台任务设置");
        }
    }

    /** 联网操作单独排队，避免影响计时器和界面 */
    @PluginMethod
    public void check(PluginCall call) {
        worker.execute(new CheckTask(call));
    }

    /** 请求最新版本并保留下载所需的信息，网页端只接收展示字段 */
    private final class CheckTask implements Runnable {
        private final PluginCall call;

        /** 记住发起检查的界面请求 */
        CheckTask(PluginCall call) {
            this.call = call;
        }

        /** 只把比本机更新的版本交给界面 */
        @Override
        public void run() {
            try {
                long code = PackageInfoCompat.getLongVersionCode(installer.installed());
                UpdateFeed next = UpdateFeed.latest(code);
                available = next;
                JSObject result = new JSObject();
                if (next != null) {
                    result.put("version", next.version);
                    result.put("code", next.code);
                    result.put("bytes", next.bytes);
                    result.put("notes", next.notes);
                }
                call.resolve(result);
            } catch (Exception error) {
                call.reject("暂时连不上版本服务，请稍后重试");
            }
        }
    }

    /** 下载地址由原生端根据发布记录生成，界面只需确认版本编号 */
    @PluginMethod
    public void download(PluginCall call) {
        UpdateFeed next = available;
        if (next == null || next.code != call.getInt("code", 0) || transfer != null) {
            call.reject("请重新检查更新");
            return;
        }
        transfer = new UpdateTransfer(next, this);
        worker.execute(new DownloadTask(call, next, transfer));
    }

    /** 文件仅保存在应用缓存，系统回收后可重新下载 */
    private File packageFile() {
        return new File(getContext().getCacheDir(), "dishpoise-update.apk");
    }

    /** 单独的任务保存用户点选的版本，防止检查结果改变正在下载的文件 */
    private final class DownloadTask implements Runnable {
        private final PluginCall call;
        private final UpdateFeed release;
        private final UpdateTransfer download;

        /** 为本次传输固定版本和回调 */
        DownloadTask(PluginCall call, UpdateFeed release, UpdateTransfer download) {
            this.call = call;
            this.release = release;
            this.download = download;
        }

        /** 先校验下载摘要，再检查 Android 包信息 */
        @Override
        public void run() {
            File file = packageFile();
            try {
                download.download(file);
                installer.verify(file, release);
                if (closed || download.isCancelled()) {
                    throw new IOException("已取消下载");
                }
                JSObject result = new JSObject();
                result.put("needsPermission", installer.needsPermission());
                call.resolve(result);
            } catch (Exception error) {
                file.delete();
                if (download.isCancelled()) {
                    call.reject("已取消下载");
                } else {
                    call.reject("下载或校验失败，请检查网络和可用空间后重试");
                }
            } finally {
                transfer = null;
            }
        }
    }

    /** 按进度通知页面更新文字 */
    @Override
    public void report(int percent) {
        if (!closed) {
            JSObject result = new JSObject();
            result.put("percent", percent);
            notifyListeners("progress", result);
        }
    }

    /** 用户取消时停止读取，保留已经安装的版本 */
    @PluginMethod
    public void cancel(PluginCall call) {
        UpdateTransfer active = transfer;
        if (active != null) {
            active.cancel();
        }
        call.resolve();
    }

    /** 打开本应用的安装来源设置 */
    @PluginMethod
    public void permission(PluginCall call) {
        if (!installer.needsPermission()) {
            call.resolve();
            return;
        }
        try {
            startActivityForResult(call, installer.permissionPage(), "afterInstallPermission");
        } catch (RuntimeException error) {
            call.reject("请在系统设置中允许饭事有谱安装应用");
        }
    }

    /** 打开设置不代表用户同意，回到应用后再核对安装来源权限 */
    @ActivityCallback
    private void afterInstallPermission(PluginCall call, ActivityResult result) {
        if (call != null) {
            JSObject state = new JSObject();
            state.put("needsPermission", installer.needsPermission());
            call.resolve(state);
        }
    }

    /** 安装前再次确认缓存文件仍然属于用户选中的版本 */
    @PluginMethod
    public void install(PluginCall call) {
        UpdateFeed next = available;
        if (next == null || next.code != call.getInt("code", 0) || transfer != null) {
            call.reject("请重新检查更新");
            return;
        }
        worker.execute(new InstallTask(call, next));
    }

    /** 复核签名后交给 Android，用户可以在系统界面取消 */
    private final class InstallTask implements Runnable {
        private final PluginCall call;
        private final UpdateFeed release;

        /** 保存待安装的版本 */
        InstallTask(PluginCall call, UpdateFeed release) {
            this.call = call;
            this.release = release;
        }

        /** 打开系统安装器前检查来源授权和签名 */
        @Override
        public void run() {
            try {
                File file = packageFile();
                installer.verify(file, release);
                if (installer.needsPermission()) {
                    call.reject("请先在系统设置中允许安装此来源的应用");
                    return;
                }
                showPage(call, installer.installPage(file));
            } catch (Exception error) {
                call.reject("安装文件失效，请重新下载");
            }
        }
    }

    /** 在应用可见时打开系统页面 */
    private void showPage(PluginCall call, Intent intent) {
        try {
            if (closed || getActivity().isFinishing() || !getActivity().hasWindowFocus()) {
                call.reject("请回到饭事有谱后继续安装");
                return;
            }
            getActivity().startActivity(intent);
            call.resolve();
        } catch (RuntimeException error) {
            call.reject("无法打开系统页面，请从发布页下载安装");
        }
    }

    /** 退出应用时释放传输线程 */
    @Override
    protected void handleOnDestroy() {
        closed = true;
        UpdateTransfer active = transfer;
        if (active != null) {
            active.cancel();
        }
        worker.shutdownNow();
    }
}
