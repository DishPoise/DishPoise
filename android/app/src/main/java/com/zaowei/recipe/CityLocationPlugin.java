package com.zaowei.recipe;

import android.Manifest;
import android.content.Intent;
import android.location.Location;
import android.location.LocationManager;
import android.net.Uri;
import android.os.CancellationSignal;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.provider.Settings;

import androidx.activity.result.ActivityResult;
import androidx.core.content.ContextCompat;
import androidx.core.content.PermissionChecker;
import androidx.core.location.LocationManagerCompat;
import androidx.core.util.Consumer;

import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.util.ArrayList;
import java.util.List;

/** 点击一键定位时申请大致位置，坐标只用于设备内匹配城市 */
@CapacitorPlugin(
    name = "CityLocation",
    permissions = {
        @Permission(alias = "city", strings = {Manifest.permission.ACCESS_COARSE_LOCATION})
    }
)
public class CityLocationPlugin extends Plugin {
    private static final String LOCATION = "city";
    // 各来源共用十秒，不能让一个没有回调的来源占满其他来源的等待时间
    private static final int TIMEOUT_MS = 10000;
    // 只使用手机在大致位置权限下允许访问的来源，部分系统不提供融合定位
    private static final String[] PROVIDERS = {
        LocationManager.NETWORK_PROVIDER, "fused", LocationManager.GPS_PROVIDER
    };
    private final Handler handler = new Handler(Looper.getMainLooper());
    private volatile CityRequest pending;

    /** 同时核对 Android 运行时权限和系统对当前应用的实际位置访问限制 */
    private PermissionState cityPermission() {
        PermissionState state = getPermissionState(LOCATION);
        if (state != PermissionState.GRANTED) {
            return state;
        }
        int result = PermissionChecker.checkSelfPermission(getContext(), Manifest.permission.ACCESS_COARSE_LOCATION);
        if (result == PermissionChecker.PERMISSION_GRANTED) {
            return PermissionState.GRANTED;
        }
        return PermissionState.DENIED;
    }

    /** 每次请求都先检查授权，系统不再弹窗时引导用户打开应用详情 */
    @PluginMethod
    public void locate(PluginCall call) {
        PermissionState state = cityPermission();
        if (state == PermissionState.GRANTED) {
            locateWithPermission(call);
        } else if (state == PermissionState.DENIED) {
            call.reject("请在系统设置中允许使用大致位置", "APP_SETTINGS");
        } else {
            requestPermissionForAlias(LOCATION, call, "afterPermission");
        }
    }

    /** 用户同意后接着定位，拒绝时保留手选入口 */
    @PermissionCallback
    private void afterPermission(PluginCall call) {
        PermissionState state = cityPermission();
        if (state == PermissionState.GRANTED) {
            locateWithPermission(call);
        } else if (state == PermissionState.DENIED) {
            call.reject("请在系统设置中允许使用大致位置", "APP_SETTINGS");
        } else {
            call.reject("位置权限未开启，可以手动选择城市", "DENIED");
        }
    }

    /** 用户点去设置后，按实际状态打开定位开关或应用权限页 */
    @PluginMethod
    public void openSettings(PluginCall call) {
        Intent intent;
        if (cityPermission() == PermissionState.GRANTED) {
            intent = new Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS);
        } else {
            Uri app = Uri.parse("package:" + getContext().getPackageName());
            intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, app);
        }
        try {
            startActivityForResult(call, intent, "afterSettings");
        } catch (RuntimeException error) {
            call.reject("请从系统设置打开位置服务，或手动选择城市");
        }
    }

    /** 从系统设置返回后最多重试一次，避免反复打开设置页 */
    @ActivityCallback
    private void afterSettings(PluginCall call, ActivityResult result) {
        if (call != null) {
            afterPermission(call);
        }
    }

    /** 手机定位总开关与应用权限是两个独立的设置 */
    private void locateWithPermission(PluginCall call) {
        LocationManager manager = getContext().getSystemService(LocationManager.class);
        if (manager == null || !LocationManagerCompat.isLocationEnabled(manager)) {
            call.reject("请打开手机的位置服务", "LOCATION_SETTINGS");
            return;
        }
        handler.post(new StartRequest(call, manager));
    }

    /** 在主线程统一处理开始、回调和取消，避免两个来源同时更新城市 */
    private final class StartRequest implements Runnable {
        private final PluginCall call;
        private final LocationManager manager;

        /** 记住已经获得授权的这次操作 */
        StartRequest(PluginCall call, LocationManager manager) {
            this.call = call;
            this.manager = manager;
        }

        /** 新请求替代旧请求时，先通知旧页面停止等待 */
        @Override
        public void run() {
            if (pending != null) {
                pending.cancel();
            }
            pending = new CityRequest(call, manager);
            pending.start();
        }
    }

    /** 取消只针对当前这次定位，用户手选城市或离开设置时不再获取位置 */
    @PluginMethod
    public void cancel(PluginCall call) {
        handler.post(new CancelRequest());
        call.resolve();
    }

    /** 与定位回调按相同的队列顺序处理取消请求 */
    private final class CancelRequest implements Runnable {
        /** 没有正在进行的请求时无需清理 */
        @Override
        public void run() {
            if (pending != null) {
                pending.cancel();
            }
        }
    }

    /** 最近有效位置可以直接用，否则让不同来源同时尝试，采用第一个有效结果 */
    private final class CityRequest implements Consumer<Location>, Runnable {
        private final PluginCall call;
        private final LocationManager manager;
        private final List<CancellationSignal> signals = new ArrayList<CancellationSignal>();
        private int remaining;

        /** 为每次定位保留独立的回调和取消信号 */
        CityRequest(PluginCall call, LocationManager manager) {
            this.call = call;
            this.manager = manager;
        }

        /** 先查已授权的系统缓存，不主动唤醒定位硬件 */
        private CityFix recentFix() {
            CityFix best = null;
            for (String provider : PROVIDERS) {
                try {
                    CityFix fix = readFix(manager.getLastKnownLocation(provider));
                    if (fix != null && fix.newerThan(best)) {
                        best = fix;
                    }
                } catch (SecurityException | IllegalArgumentException unavailable) {
                    // 部分机型只允许读取网络位置，继续检查其他来源
                }
            }
            return best;
        }

        /** 系统缓存和实时回调共用同一套判断，防止过期位置覆盖手动选择 */
        private CityFix readFix(Location location) {
            if (location == null || !location.hasAccuracy()) {
                return null;
            }
            CityFix fix = new CityFix(location.getLatitude(), location.getLongitude(),
                location.getElapsedRealtimeNanos(), location.getAccuracy());
            if (!fix.usable(SystemClock.elapsedRealtimeNanos())) {
                return null;
            }
            return fix;
        }

        /** 每个来源独立订阅，某一项不可用时继续等待其他来源 */
        void start() {
            CityFix cached = recentFix();
            if (cached != null) {
                finish(cached);
                return;
            }
            handler.postDelayed(this, TIMEOUT_MS);
            for (String provider : PROVIDERS) {
                requestProvider(provider);
            }
            if (remaining == 0) {
                fail();
            }
        }

        /** 大致位置权限可能只够使用部分来源，缺少某一项不代表整个应用被拒绝 */
        private void requestProvider(String provider) {
            try {
                if (!manager.isProviderEnabled(provider)) {
                    return;
                }
                CancellationSignal signal = new CancellationSignal();
                LocationManagerCompat.getCurrentLocation(manager, provider, signal,
                    ContextCompat.getMainExecutor(getContext()), this);
                signals.add(signal);
                remaining = remaining + 1;
            } catch (SecurityException | IllegalArgumentException unavailable) {
                // 忽略未授权或当前手机没有安装的单个位置来源
            }
        }

        /** 先断开请求与页面的联系，再取消剩余监听，忽略稍后抵达的旧回调 */
        private void stop() {
            if (pending == this) {
                pending = null;
            }
            handler.removeCallbacks(this);
            for (CancellationSignal signal : signals) {
                signal.cancel();
            }
            signals.clear();
        }

        /** 手动选择或导航离开后，不再保留未结束的页面请求 */
        void cancel() {
            stop();
            call.reject("已停止定位", "CANCELLED");
        }

        /** 坐标只交给本机的省市列表做匹配 */
        private void finish(CityFix fix) {
            stop();
            JSObject coords = new JSObject();
            coords.put("latitude", fix.latitude);
            coords.put("longitude", fix.longitude);
            JSObject response = new JSObject();
            response.put("coords", coords);
            call.resolve(response);
        }

        /** 一个来源返回空值时，其他正在工作的来源仍有机会完成 */
        @Override
        public void accept(Location location) {
            if (pending != this) {
                return;
            }
            CityFix fix = readFix(location);
            if (fix != null) {
                finish(fix);
                return;
            }
            remaining = remaining - 1;
            if (remaining == 0) {
                fail();
            }
        }

        /** 在等待期间用户可能关闭权限或位置服务，失败时重新判断原因 */
        private void fail() {
            stop();
            if (cityPermission() != PermissionState.GRANTED) {
                call.reject("请允许大致位置权限", "APP_SETTINGS");
            } else if (!LocationManagerCompat.isLocationEnabled(manager)) {
                call.reject("请打开手机的位置服务", "LOCATION_SETTINGS");
            } else {
                call.reject("暂时没收到手机的位置，可打开 Wi-Fi 后重试或手动选择城市", "NO_FIX");
            }
        }

        /** 超时前再查一次，兼容手机已经拿到位置、回调却迟迟没送到的情况 */
        @Override
        public void run() {
            if (pending != this) {
                return;
            }
            CityFix cached = recentFix();
            if (cached != null) {
                finish(cached);
            } else {
                fail();
            }
        }
    }

    /** 页面销毁时终止尚未完成的单次定位 */
    @Override
    protected void handleOnDestroy() {
        handler.post(new CancelRequest());
    }
}
