package com.zaowei.recipe;

import android.Manifest;
import android.content.Intent;
import android.location.Location;
import android.location.LocationManager;
import android.net.Uri;
import android.os.CancellationSignal;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;

import androidx.activity.result.ActivityResult;
import androidx.core.content.ContextCompat;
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

/** 点击一键定位时申请大致位置，坐标只用于设备内匹配城市 */
@CapacitorPlugin(
    name = "CityLocation",
    permissions = {
        @Permission(alias = "city", strings = {Manifest.permission.ACCESS_COARSE_LOCATION})
    }
)
public class CityLocationPlugin extends Plugin {
    private static final String LOCATION = "city";
    private static final int TIMEOUT_MS = 15000;
    private static final String[] PROVIDERS = {"fused", LocationManager.NETWORK_PROVIDER};
    private final Handler handler = new Handler(Looper.getMainLooper());
    private CityRequest pending;

    /** 每次请求都先检查授权，系统不再弹窗时引导用户打开应用详情 */
    @PluginMethod
    public void locate(PluginCall call) {
        PermissionState state = getPermissionState(LOCATION);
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
        PermissionState state = getPermissionState(LOCATION);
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
        if (getPermissionState(LOCATION) == PermissionState.GRANTED) {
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
        if (pending != null) {
            pending.stop();
        }
        pending = new CityRequest(call, manager);
        pending.nextProvider();
    }

    /** 先试系统融合定位，再试网络定位，两个来源共用一次超时 */
    private final class CityRequest implements Consumer<Location>, Runnable {
        private final PluginCall call;
        private final LocationManager manager;
        private final CancellationSignal signal = new CancellationSignal();
        private int index;

        /** 记住本次请求，超时后停止向系统订阅位置 */
        CityRequest(PluginCall call, LocationManager manager) {
            this.call = call;
            this.manager = manager;
            handler.postDelayed(this, TIMEOUT_MS);
        }

        /** 兼容未提供融合定位的机型 */
        void nextProvider() {
            while (index < PROVIDERS.length) {
                String provider = PROVIDERS[index];
                index = index + 1;
                try {
                    if (manager.isProviderEnabled(provider)) {
                        LocationManagerCompat.getCurrentLocation(
                            manager, provider, signal, ContextCompat.getMainExecutor(getContext()), this
                        );
                        return;
                    }
                } catch (SecurityException error) {
                    stop();
                    call.reject("请允许大致位置权限", "APP_SETTINGS");
                    return;
                } catch (IllegalArgumentException error) {
                    // 当前机型缺少此位置来源，继续尝试下一个
                }
            }
            stop();
            call.reject("暂时无法定位，请检查网络或手动选择城市");
        }

        /** 用户离开或本次定位结束时清理监听 */
        void stop() {
            handler.removeCallbacks(this);
            signal.cancel();
            if (pending == this) {
                pending = null;
            }
        }

        /** 只把有效结果交给发起本次定位的页面 */
        @Override
        public void accept(Location location) {
            if (pending != this) {
                return;
            }
            if (location == null) {
                nextProvider();
                return;
            }
            stop();
            JSObject coords = new JSObject();
            coords.put("latitude", location.getLatitude());
            coords.put("longitude", location.getLongitude());
            JSObject response = new JSObject();
            response.put("coords", coords);
            call.resolve(response);
        }

        /** 超时后让用户重试或手选城市 */
        @Override
        public void run() {
            if (pending == this) {
                stop();
                call.reject("定位超时，请重试或手动选择城市");
            }
        }
    }

    /** 页面销毁时终止尚未完成的单次定位 */
    @Override
    protected void handleOnDestroy() {
        if (pending != null) {
            pending.stop();
        }
    }
}
