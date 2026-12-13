package com.zaowei.recipe;

import java.util.concurrent.TimeUnit;

/** 只在本次匹配城市时使用坐标，系统最近的位置也必须符合时效和精度要求 */
final class CityFix {
    // 手机可能刚离开上一个城市，超过五分钟的位置不再复用
    private static final long MAX_AGE = TimeUnit.MINUTES.toNanos(5);
    // 精度半径以米计。只需要判断所在城市，允许系统提供大致位置
    private static final float MAX_RADIUS_METERS = 10000;

    final double latitude;
    final double longitude;
    final long recorded;
    final float radius;

    /** recorded 使用开机后的纳秒数，手机调整时间或时区不会改变位置的新旧关系 */
    CityFix(double latitude, double longitude, long recorded, float radius) {
        this.latitude = latitude;
        this.longitude = longitude;
        this.recorded = recorded;
        this.radius = radius;
    }

    /** 排除无效坐标和手机尚未取得位置时返回的零点 */
    boolean usable(long now) {
        if (recorded <= 0 || recorded > now || now - recorded > MAX_AGE) {
            return false;
        }
        if (!Double.isFinite(latitude) || !Double.isFinite(longitude)) {
            return false;
        }
        if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) {
            return false;
        }
        if (latitude == 0 && longitude == 0) {
            return false;
        }
        return radius > 0 && radius <= MAX_RADIUS_METERS;
    }

    /** 比较已经通过检查的位置，先看记录时间，时间相同时选误差更小的那一个 */
    boolean newerThan(CityFix other) {
        if (other == null || recorded > other.recorded) {
            return true;
        }
        return recorded == other.recorded && radius < other.radius;
    }
}
