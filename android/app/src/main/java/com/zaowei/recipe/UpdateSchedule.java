package com.zaowei.recipe;

import android.app.ActivityManager;
import android.app.NotificationManager;
import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.Build;

import java.util.concurrent.TimeUnit;

/** 管理本机的更新偏好和系统周期任务，沿用旧版文件名、键名及任务编号 */
final class UpdateSchedule implements UpdateReminder.Device {
    static final int JOB_ID = 52061;
    static final int NOTICE_ID = 52062;
    static final String CHANNEL = "dishpoise_updates";
    private static final String AUTOMATIC = "automatic";
    private static final String ENABLED = "enabled";
    // 周期由 Android 根据网络和电量安排，不在每次返回应用时重新计时
    private static final long INTERVAL = TimeUnit.HOURS.toMillis(6);
    private final Context context;
    private final SharedPreferences preferences;

    /** 界面和后台服务使用同一个应用上下文，避免持有已经关闭的页面 */
    UpdateSchedule(Context source) {
        context = source.getApplicationContext();
        preferences = context.getSharedPreferences(CHANNEL, Context.MODE_PRIVATE);
    }

    /** 首次安装默认开启启动检查，后台通知仍要用户主动选择 */
    boolean automatic() {
        return preferences.getBoolean(AUTOMATIC, true);
    }

    /** 是否选择后台提醒只取决于已保存的开关 */
    private boolean selected() {
        return automatic() && preferences.getBoolean(ENABLED, false);
    }

    /** 调度器已经启动了本轮任务，执行时只需检查选择和通知权限 */
    boolean canRun() {
        return selected() && notificationsAllowed();
    }

    /** 恢复结果用来解释系统限制，不写回用户设置 */
    UpdateReminder restore() {
        return UpdateReminder.restore(selected(), this);
    }

    /** 两个开关一起保存，关闭启动检查后不再恢复之前的提醒 */
    void setAutomatic(boolean enable) {
        SharedPreferences.Editor change = preferences.edit().putBoolean(AUTOMATIC, enable);
        if (!enable) {
            change.putBoolean(ENABLED, false);
        }
        save(change, !enable);
    }

    /** 授权完成后记录用户选择，任务交给恢复流程统一安排 */
    UpdateReminder setReminders(boolean enable) {
        if (enable && (!automatic() || !notificationsAllowed())) {
            throw new IllegalStateException("请先允许更新通知");
        }
        save(preferences.edit().putBoolean(ENABLED, enable), !enable);
        return restore();
    }

    /** 在插件工作线程等待落盘，用户立即退出也能保留选择 */
    private void save(SharedPreferences.Editor change, boolean cancel) {
        if (!change.commit()) {
            throw new IllegalStateException("更新设置未保存");
        }
        if (cancel) {
            JobScheduler scheduler = context.getSystemService(JobScheduler.class);
            if (scheduler != null) {
                scheduler.cancel(JOB_ID);
            }
            NotificationManager notices = context.getSystemService(NotificationManager.class);
            if (notices != null) {
                notices.cancel(NOTICE_ID);
            }
        }
    }

    /** 同时检查应用通知总开关和应用更新类别 */
    @Override
    public boolean notificationsAllowed() {
        return ReminderSettingsPlugin.allowsUpdates(context);
    }

    /** 某些手机会在清理后台或重启时移除原来的任务 */
    @Override
    public boolean hasJob() {
        JobScheduler scheduler = context.getSystemService(JobScheduler.class);
        return scheduler != null && scheduler.getPendingJob(JOB_ID) != null;
    }

    /** 登记联网时的周期任务，以系统返回的登记结果为准 */
    @Override
    public boolean schedule() {
        JobScheduler scheduler = context.getSystemService(JobScheduler.class);
        if (scheduler == null) {
            return false;
        }
        ComponentName name = new ComponentName(context, UpdateJob.class);
        JobInfo.Builder job = new JobInfo.Builder(JOB_ID, name);
        job.setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY);
        job.setPeriodic(INTERVAL);
        job.setPersisted(true);
        return scheduler.schedule(job.build()) == JobScheduler.RESULT_SUCCESS;
    }

    /** 部分系统允许登记任务，但暂时限制应用在后台运行 */
    @Override
    public boolean restricted() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.P) {
            return false;
        }
        ActivityManager manager = context.getSystemService(ActivityManager.class);
        return manager != null && manager.isBackgroundRestricted();
    }
}
