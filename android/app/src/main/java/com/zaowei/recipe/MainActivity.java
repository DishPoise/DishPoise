package com.zaowei.recipe;

import android.content.Intent;
import android.os.Bundle;
import androidx.core.splashscreen.SplashScreen;
import com.getcapacitor.BridgeActivity;

/* 使用 Capacitor 的网页容器，原生返回键和本地通知由插件处理 */
public class MainActivity extends BridgeActivity {
    /** 网页载入之前注册定位和测试版更新入口 */
    @Override
    protected void onCreate(Bundle state) {
        SplashScreen splash = SplashScreen.installSplashScreen(this);
        LaunchScreen launch = new LaunchScreen();
        bridgeBuilder.addWebViewListener(launch);
        registerPlugin(CityLocationPlugin.class);
        registerPlugin(ReminderSettingsPlugin.class);
        registerPlugin(KitchenBackupPlugin.class);
        if (!"release".equals(BuildConfig.BUILD_TYPE)) {
            registerPlugin(DishUpdatesPlugin.class);
        }
        super.onCreate(state);
        getWindow().setBackgroundDrawableResource(R.color.kitchen_paper);
        splash.setKeepOnScreenCondition(launch);
    }

    /** 应用正在后台时也能读取本次点击的通知 */
    @Override
    protected void onNewIntent(Intent intent) {
        setIntent(intent);
        super.onNewIntent(intent);
    }
}
