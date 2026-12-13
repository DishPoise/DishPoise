package com.zaowei.recipe;

import org.junit.Test;
import java.util.concurrent.TimeUnit;
import static org.junit.Assert.*;

/** 用固定的开机时长检查系统位置缓存，运行测试时无需实际定位 */
public class CityFixTest {
    private static final long NOW = TimeUnit.HOURS.toNanos(2);
    private static final long FIVE_MINUTES = TimeUnit.MINUTES.toNanos(5);

    /** 用同一座城市比较不同时间和误差范围 */
    private CityFix sample(long age, float radius) {
        return new CityFix(36.6512, 117.1201, NOW - age, radius);
    }

    /** 五分钟以内的大致位置可用，时间异常或偏差太大时重新获取 */
    @Test
    public void cacheLimits() {
        assertTrue(sample(FIVE_MINUTES, 10000).usable(NOW));
        assertFalse(sample(FIVE_MINUTES + 1, 200).usable(NOW));
        assertFalse(sample(-1, 100).usable(NOW));
        assertFalse(sample(0, 10001).usable(NOW));
        assertFalse(sample(0, Float.NaN).usable(NOW));
    }

    /** 未取得位置的零点和非法坐标不能用于匹配城市 */
    @Test
    public void badPositions() {
        assertFalse(new CityFix(0, 0, NOW, 20).usable(NOW));
        assertFalse(new CityFix(Double.NaN, 120, NOW, 10).usable(NOW));
        assertFalse(new CityFix(95, 120, NOW, 10).usable(NOW));
        assertFalse(new CityFix(36, 185, NOW, 10).usable(NOW));
    }

    /** 多个系统来源都留有位置时，优先使用更新的位置 */
    @Test
    public void chooseRecentPosition() {
        CityFix current = sample(0, 1000);
        assertTrue(current.newerThan(null));
        assertTrue(current.newerThan(sample(1000, 100)));
        assertTrue(sample(0, 100).newerThan(current));
        assertFalse(sample(3000, 500).newerThan(current));
    }
}
