package com.zaowei.recipe;

import android.app.job.JobScheduler;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.os.Build;

import androidx.core.app.NotificationCompat;
import androidx.core.content.pm.PackageInfoCompat;

import java.util.concurrent.TimeUnit;

/** 用户开启后台提醒后，定期检查版本并发送一条可点击的系统通知 */
public class UpdateJob extends JobService {
    private static final int JOB_ID = 52061;
    private static final int NOTICE_ID = 52062;
    static final String CHANNEL = "dishpoise_updates";
    private static final String AUTOMATIC = "automatic";
    private static final String ENABLED = "enabled";
    private static final String LAST_CODE = "notified";
    private static final long INTERVAL = TimeUnit.HOURS.toMillis(6);
    private volatile JobParameters running;

    /** 版本通知与做菜计时使用独立设置 */
    private static SharedPreferences settings(Context context) {
        return context.getSharedPreferences(CHANNEL, Context.MODE_PRIVATE);
    }

    /** 首次安装和旧版升级默认检查更新，之后沿用用户在本机的选择 */
    static boolean automatic(Context context) {
        return settings(context).getBoolean(AUTOMATIC, true);
    }

    /** 关闭总开关时一并停止后台任务，重新打开时只恢复启动检查 */
    static void setAutomatic(Context context, boolean enable) {
        if (!enable) {
            configure(context, false);
        }
        settings(context).edit().putBoolean(AUTOMATIC, enable).apply();
    }

    /** 查询用户是否主动开启了后台更新通知 */
    static boolean enabled(Context context) {
        if (!automatic(context) || !settings(context).getBoolean(ENABLED, false)) {
            return false;
        }
        JobScheduler scheduler = context.getSystemService(JobScheduler.class);
        return scheduler != null && scheduler.getPendingJob(JOB_ID) != null
            && ReminderSettingsPlugin.allowsUpdates(context);
    }

    /** 系统选择联网且适合运行的时机，关闭后取消任务及已有通知 */
    static boolean configure(Context context, boolean enable) {
        if (enable && (!automatic(context) || !ReminderSettingsPlugin.allowsUpdates(context))) {
            return false;
        }
        JobScheduler scheduler = context.getSystemService(JobScheduler.class);
        NotificationManager notices = context.getSystemService(NotificationManager.class);
        if (!enable) {
            scheduler.cancel(JOB_ID);
            notices.cancel(NOTICE_ID);
        } else if (scheduler.getPendingJob(JOB_ID) == null) {
            ComponentName name = new ComponentName(context, UpdateJob.class);
            JobInfo.Builder job = new JobInfo.Builder(JOB_ID, name);
            job.setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY);
            job.setPeriodic(INTERVAL);
            job.setPersisted(true);
            if (scheduler.schedule(job.build()) != JobScheduler.RESULT_SUCCESS) {
                return false;
            }
        }
        // 某些系统会拒绝登记后台任务，只有确实能查到任务才记为开启
        if (enable && scheduler.getPendingJob(JOB_ID) == null) {
            return false;
        }
        settings(context).edit().putBoolean(ENABLED, enable).apply();
        return true;
    }

    /** 系统启动任务时把版本请求交给后台线程 */
    @Override
    public boolean onStartJob(JobParameters params) {
        if (!enabled(this)) {
            return false;
        }
        running = params;
        new Thread(new BackgroundCheck(params)).start();
        return true;
    }

    /** 系统暂停任务后丢弃本次检查结果 */
    @Override
    public boolean onStopJob(JobParameters params) {
        running = null;
        return false;
    }

    /** 后台只读取版本信息，下载由手机界面上的按钮启动 */
    private final class BackgroundCheck implements Runnable {
        private final JobParameters job;

        /** 记住本轮任务，避免上一次的请求覆盖新结果 */
        BackgroundCheck(JobParameters job) {
            this.job = job;
        }

        /** 每个版本只提醒一次，离线时等待下轮检查 */
        @Override
        public void run() {
            try {
                if (running != job || !enabled(UpdateJob.this)) {
                    return;
                }
                UpdateInstaller installer = new UpdateInstaller(UpdateJob.this);
                PackageInfo current = installer.installed();
                UpdateFeed next = UpdateFeed.latest(PackageInfoCompat.getLongVersionCode(current));
                if (running == job && next != null && enabled(UpdateJob.this)) {
                    notifyRelease(next);
                }
            } catch (Exception error) {
                android.util.Log.i("DishPoise", "本轮后台检查未完成");
            } finally {
                if (running == job) {
                    running = null;
                    jobFinished(job, false);
                }
            }
        }
    }

    /** 点击通知只打开应用，仍由用户查看新版内容和决定是否安装 */
    private void notifyRelease(UpdateFeed next) {
        SharedPreferences state = settings(this);
        NotificationManager manager = getSystemService(NotificationManager.class);
        if (!manager.areNotificationsEnabled() || state.getInt(LAST_CODE, 0) >= next.code) {
            return;
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(CHANNEL, "应用更新", NotificationManager.IMPORTANCE_DEFAULT);
            manager.createNotificationChannel(channel);
        }
        Intent open = new Intent(this, MainActivity.class);
        open.setAction(CHANNEL);
        int flags = PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT;
        PendingIntent tap = PendingIntent.getActivity(this, JOB_ID, open, flags);
        NotificationCompat.Builder notice = new NotificationCompat.Builder(this, CHANNEL);
        notice.setSmallIcon(android.R.drawable.stat_sys_download_done);
        notice.setContentTitle("饭事有谱 " + next.version + " 可更新");
        notice.setContentText("打开查看更新内容");
        notice.setContentIntent(tap);
        notice.setAutoCancel(true);
        manager.notify(NOTICE_ID, notice.build());
        state.edit().putInt(LAST_CODE, next.code).apply();
    }

    /** 打开版本提醒时让应用检查一次，随后清除本次打开标记 */
    static boolean consumeTap(Intent intent) {
        if (intent != null && CHANNEL.equals(intent.getAction())) {
            intent.setAction(Intent.ACTION_MAIN);
            return true;
        }
        return false;
    }
}
