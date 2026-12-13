package com.zaowei.recipe;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** 让用户自行选择备份位置，不申请整个设备的文件访问权限 */
@CapacitorPlugin(name = "KitchenBackup")
public class KitchenBackupPlugin extends Plugin {
    /** 仅在用户点击导出后打开系统的另存为窗口 */
    @PluginMethod
    public void save(PluginCall call) {
        Intent picker = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        picker.addCategory(Intent.CATEGORY_OPENABLE);
        picker.setType("application/json");
        picker.putExtra(Intent.EXTRA_TITLE, "DishPoise-" + System.currentTimeMillis() + ".json");
        startActivityForResult(call, picker, "writeBackup");
    }

    /** 文件由系统创建，用户取消时不写入任何内容 */
    @ActivityCallback
    private void writeBackup(PluginCall call, ActivityResult result) {
        if (call == null) {
            return;
        }
        JSObject status = new JSObject();
        Intent selection = result.getData();
        if (result.getResultCode() != Activity.RESULT_OK || selection == null) {
            status.put("saved", false);
            call.resolve(status);
            return;
        }
        Uri location = selection.getData();
        String text = call.getString("content");
        if (location == null || text == null) {
            call.reject("备份文件不可用");
            return;
        }
        try (OutputStream output = getContext().getContentResolver().openOutputStream(location, "wt")) {
            if (output == null) {
                call.reject("无法写入所选位置");
                return;
            }
            output.write(text.getBytes(StandardCharsets.UTF_8));
        } catch (IOException | SecurityException error) {
            call.reject("备份未完成，请检查存储空间");
            return;
        }
        status.put("saved", true);
        call.resolve(status);
    }
}
