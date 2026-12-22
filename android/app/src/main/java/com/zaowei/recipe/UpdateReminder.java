package com.zaowei.recipe;

/** 系统任务可能随时被回收。只有用户改动开关时，才修改他保存的选择 */
enum UpdateReminder {
    OFF, READY, NOTIFICATIONS_BLOCKED, RESTRICTED, UNAVAILABLE;

    /** 将系统检查与恢复流程分开，测试时可以模拟重启丢失任务的手机 */
    interface Device {
        boolean notificationsAllowed();
        boolean hasJob();
        boolean schedule();
        boolean restricted();
    }

    /** 启动和返回应用时只补建缺少的任务，重复登记会重置定时周期 */
    static UpdateReminder restore(boolean selected, Device device) {
        if (!selected) {
            return OFF;
        }
        try {
            if (!device.notificationsAllowed()) {
                return NOTIFICATIONS_BLOCKED;
            }
            if (!device.hasJob() && !device.schedule()) {
                return UNAVAILABLE;
            }
            if (device.restricted()) {
                return RESTRICTED;
            }
            return READY;
        } catch (RuntimeException error) {
            // 定制系统可能暂时拒绝访问调度服务，下一次回到前台再尝试
            return UNAVAILABLE;
        }
    }
}
