package com.zaowei.recipe;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationChannelGroup;
import android.content.Context;
import android.content.pm.PackageManager;
import android.app.NotificationManager;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import androidx.activity.result.ActivityResult;
import androidx.core.content.ContextCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

/** 区分应用通知总开关和单个通知类别，打开当前设备上对应的设置页 */
@CapacitorPlugin(name = "ReminderSettings")
public class ReminderSettingsPlugin extends Plugin {
    // 计时通知使用 Capacitor 的默认类别，更新提醒使用应用自己的类别
    private static final String TIMER_CHANNEL = "default";

    /** 更新通知和计时通知使用不同类别 */
    private String channelId(PluginCall call) {
        if ("updates".equals(call.getString("purpose"))) {
            return UpdateSchedule.CHANNEL;
        }
        return TIMER_CHANNEL;
    }

    /** 通知总开关和运行时授权都要生效，系统同意弹窗只是授权过程中的一步 */
    private static boolean canNotify(Context context, NotificationManager manager) {
        if (manager == null || !manager.areNotificationsEnabled()) {
            return false;
        }
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            return true;
        }
        int permission = ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS);
        return permission == PackageManager.PERMISSION_GRANTED;
    }

    /** 尚未创建的类别可以安排第一条提醒，已创建的类别还要检查所属分组 */
    private static boolean channelBlocked(NotificationManager manager, String id) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            return false;
        }
        NotificationChannel channel = manager.getNotificationChannel(id);
        if (channel == null) {
            return false;
        }
        if (channel.getImportance() == NotificationManager.IMPORTANCE_NONE) {
            return true;
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P && channel.getGroup() != null) {
            NotificationChannelGroup group = manager.getNotificationChannelGroup(channel.getGroup());
            return group != null && group.isBlocked();
        }
        return false;
    }

    /** 后台任务和界面读取同一份系统状态，避免关闭通知后还显示已开启 */
    static boolean allowsUpdates(Context context) {
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        return canNotify(context, manager) && !channelBlocked(manager, UpdateSchedule.CHANNEL);
    }

    /** 返回 Android 实际允许发送通知的状态 */
    @PluginMethod
    public void status(PluginCall call) {
        NotificationManager manager = getContext().getSystemService(NotificationManager.class);
        JSObject result = new JSObject();
        boolean enabled = canNotify(getContext(), manager);
        boolean blocked = enabled && channelBlocked(manager, channelId(call));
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
            if (canNotify(getContext(), manager) && channelBlocked(manager, channelId(call))) {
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
