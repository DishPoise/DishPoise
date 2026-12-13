package com.zaowei.recipe;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import androidx.activity.result.ActivityResult;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

/** 区分应用通知总开关和单个通知类别，打开当前设备上对应的设置页 */
@CapacitorPlugin(name = "ReminderSettings")
public class ReminderSettingsPlugin extends Plugin {
    private static final String TIMER_CHANNEL = "default";

    /** 更新通知和计时通知使用不同类别 */
    private String channelId(PluginCall call) {
        if ("updates".equals(call.getString("purpose"))) {
            return UpdateJob.CHANNEL;
        }
        return TIMER_CHANNEL;
    }

    /** 尚未创建的类别没有被用户禁用，可以正常安排第一条提醒 */
    private boolean channelBlocked(NotificationManager manager, PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            return false;
        }
        NotificationChannel channel = manager.getNotificationChannel(channelId(call));
        return channel != null && channel.getImportance() == NotificationManager.IMPORTANCE_NONE;
    }

    /** 返回 Android 实际允许发送通知的状态 */
    @PluginMethod
    public void status(PluginCall call) {
        NotificationManager manager = getContext().getSystemService(NotificationManager.class);
        JSObject result = new JSObject();
        boolean enabled = manager != null && manager.areNotificationsEnabled();
        boolean blocked = enabled && channelBlocked(manager, call);
        result.put("enabled", enabled && !blocked);
        result.put("channelBlocked", blocked);
        call.resolve(result);
    }

    /** 如果手机系统没有专门的通知设置入口，就退回应用详情 */
    @PluginMethod
    public void open(PluginCall call) {
        String packageName = getContext().getPackageName();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Intent intent = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
            intent.putExtra(Settings.EXTRA_APP_PACKAGE, packageName);
            NotificationManager manager = getContext().getSystemService(NotificationManager.class);
            if (manager != null && manager.areNotificationsEnabled() && channelBlocked(manager, call)) {
                intent.setAction(Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS);
                intent.putExtra(Settings.EXTRA_CHANNEL_ID, channelId(call));
            }
            if (launchSettings(call, intent)) {
                return;
            }
        }
        Uri address = Uri.parse("package:" + packageName);
        Intent details = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, address);
        if (!launchSettings(call, details)) {
            call.reject("请在系统设置的应用管理中打开饭事有谱的通知");
        }
    }

    /** 部分定制系统会隐藏标准设置页，启动失败时允许调用方换用其他入口 */
    private boolean launchSettings(PluginCall call, Intent intent) {
        try {
            startActivityForResult(call, intent, "afterSettings");
            return true;
        } catch (RuntimeException error) {
            return false;
        }
    }

    /** 用户从系统设置返回后重新读取开关，不依赖设置页的返回码 */
    @ActivityCallback
    private void afterSettings(PluginCall call, ActivityResult result) {
        if (call != null) {
            status(call);
        }
    }
}
