package com.zaowei.recipe;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

import android.app.Instrumentation;
import android.content.Context;
import android.content.res.AssetManager;
import androidx.test.platform.app.InstrumentationRegistry;
import java.io.IOException;
import java.io.InputStream;
import org.junit.Test;

/** 在设备上检查应用标识和离线资源是否随安装包一起发布 */
public class RecipeAssetsTest {
    /** 从已安装的应用读取关键资源，路径错误或空文件都会让测试失败 */
    @Test
    public void checkOfflineResources() throws IOException {
        Instrumentation test = InstrumentationRegistry.getInstrumentation();
        Context app = test.getTargetContext();
        assertEquals("com.zaowei.recipe", app.getPackageName());
        assertEquals("饭事有谱", app.getString(R.string.app_name));

        AssetManager assets = app.getAssets();
        String[] files = {
            "public/index.html",
            "public/styles/cookbook.css",
            "public/assets/icons/rice.svg",
            "public/assets/fonts/KitchenBrush.woff",
            "public/assets/fonts/KitchenSerif.woff",
            "public/assets/motions/egg.mp4",
            "public/assets/motions/egg_top.mp4",
            "public/assets/motions/steam_fish.webp",
            "public/scripts/views/cooking_film.js",
            "public/data/recipe_curated_library.js",
            "public/data/recipe_search_pool.js",
            "public/libs/ocr/worker.min.js",
            "public/libs/ocr/chi_sim.traineddata",
            "public/libs/ocr/tesseract-core-lstm.wasm.js"
        };
        for (String file : files) {
            try (InputStream input = assets.open(file)) {
                assertTrue(file, input.read() >= 0);
            }
        }
    }
}
