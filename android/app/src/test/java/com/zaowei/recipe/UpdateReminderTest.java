package com.zaowei.recipe;

import org.junit.Test;

import static org.junit.Assert.assertEquals;

/** 模拟系统回收任务、关闭通知和暂时拒绝登记，不依赖手机厂商 */
public class UpdateReminderTest implements UpdateReminder.Device {
    private boolean hasPermission = true;
    private boolean scheduled;
    private boolean acceptJob = true;
    private boolean restricted;
    private int attempts;

    /** 读取模拟设备的通知权限 */
    @Override
    public boolean notificationsAllowed() {
        return hasPermission;
    }

    /** 模拟清理后台后的任务列表 */
    @Override
    public boolean hasJob() {
        return scheduled;
    }

    /** 记录提交次数，检查回到前台时不会重置已有任务 */
    @Override
    public boolean schedule() {
        attempts = attempts + 1;
        scheduled = acceptJob;
        return scheduled;
    }

    /** 模拟手机限制应用的后台活动 */
    @Override
    public boolean restricted() {
        return restricted;
    }

    /** 退出或重启后即使任务消失，用户选择仍然有效 */
    @Test
    public void recoverMissingJobOnce() {
        scheduled = true;
        assertEquals(UpdateReminder.READY, UpdateReminder.restore(true, this));
        assertEquals(0, attempts);
        scheduled = false;
        assertEquals(UpdateReminder.READY, UpdateReminder.restore(true, this));
        assertEquals(UpdateReminder.READY, UpdateReminder.restore(true, this));
        assertEquals(1, attempts);
    }

    /** 主动关闭时永远不补任务 */
    @Test
    public void respectDisabledChoice() {
        assertEquals(UpdateReminder.OFF, UpdateReminder.restore(false, this));
        assertEquals(0, attempts);
    }

    /** 限制解除后再试，始终保留原来的选择 */
    @Test
    public void recoverAfterSystemRestrictions() {
        hasPermission = false;
        assertEquals(UpdateReminder.NOTIFICATIONS_BLOCKED, UpdateReminder.restore(true, this));
        assertEquals(0, attempts);
        hasPermission = true;
        acceptJob = false;
        assertEquals(UpdateReminder.UNAVAILABLE, UpdateReminder.restore(true, this));
        acceptJob = true;
        restricted = true;
        assertEquals(UpdateReminder.RESTRICTED, UpdateReminder.restore(true, this));
        restricted = false;
        assertEquals(UpdateReminder.READY, UpdateReminder.restore(true, this));
        assertEquals(2, attempts);
    }
}
