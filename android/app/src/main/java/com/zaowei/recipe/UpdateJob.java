package com.zaowei.recipe;

import static com.zaowei.recipe.UpdateSchedule.CHANNEL;
import static com.zaowei.recipe.UpdateSchedule.JOB_ID;
import static com.zaowei.recipe.UpdateSchedule.NOTICE_ID;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobParameters;
import android.app.job.JobService;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.os.Build;

import androidx.core.app.NotificationCompat;
import androidx.core.content.pm.PackageInfoCompat;

/** 用户开启后台提醒后，定期检查版本并发送一条可点击的系统通知 */
public class UpdateJob extends JobService {
    private static final String LAST_CODE = "notified";
    private volatile JobParameters running;
    private UpdateSchedule reminders;

    /** 复用本轮后台检查的权限和偏好读取入口 */
    @Override
    public void onCreate() {
        super.onCreate();
        reminders = new UpdateSchedule(this);
    }

    /** 系统启动任务时把版本请求交给后台线程 */
    @Override
    public boolean onStartJob(JobParameters params) {
        if (!reminders.canRun()) {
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
                if (running != job || !reminders.canRun()) {
                    return;
                }
                UpdateInstaller installer = new UpdateInstaller(UpdateJob.this);
                PackageInfo current = installer.installed();
                UpdateFeed next = UpdateFeed.latest(PackageInfoCompat.getLongVersionCode(current));
                if (running == job && next != null && reminders.canRun()) {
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
        SharedPreferences state = getSharedPreferences(CHANNEL, MODE_PRIVATE);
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
