package com.zaowei.recipe;

import android.os.SystemClock;
import android.webkit.WebView;
import androidx.core.splashscreen.SplashScreen;
import com.getcapacitor.WebViewListener;

/** 等网页的第一帧可以绘制后再移走系统开屏，重载网页时不重复拦截 */
final class LaunchScreen extends WebViewListener implements SplashScreen.KeepOnScreenCondition {
    // 某些系统 WebView 不回传首帧事件，超过这个时长也要放行，单位为毫秒
    private static final long MAX_WAIT_MS = 1800;
    private static final long FIRST_FRAME_ID = 1;

    private final long deadline = SystemClock.uptimeMillis() + MAX_WAIT_MS;
    private boolean requested;
    private boolean ready;

    /** 每次绘制前只检查已有状态，主线程可以继续加载本地页面 */
    @Override
    public boolean shouldKeepOnScreen() {
        return !ready && SystemClock.uptimeMillis() < deadline;
    }

    /** 不替换 Capacitor 的网页客户端，继续沿用它的导航和插件事件 */
    @Override
    public void onPageCommitVisible(WebView view, String url) {
        if (requested || !shouldKeepOnScreen()) {
            return;
        }
        requested = true;
        view.postVisualStateCallback(FIRST_FRAME_ID, new FirstFrame());
    }

    /** 网页的绘制结果已可用于下一帧 */
    private final class FirstFrame extends WebView.VisualStateCallback {
        /** 交还屏幕，让网页接着播放砂锅动画 */
        @Override
        public void onComplete(long requestId) {
            ready = true;
        }
    }
}
