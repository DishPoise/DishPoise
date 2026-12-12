# 饭事有谱 Android 验收清单

## 准备安装包

安装 JDK 21、Android SDK Platform 36、Build Tools 35.0.0 和 Platform Tools 后即可从命令行构建。SDK 位置写在本机的 `android/local.properties`，例如 `sdk.dir=D:/Android/Sdk`，也可以设置 `ANDROID_HOME`。

Windows 上已有项目依赖时，在项目根目录运行 `npm run android:debug`。它会同步网页、使用国内 Google Maven 镜像并生成调试包。如果 `JAVA_HOME` 失效，脚本会在本次构建中查找 Program Files 下的 Oracle JDK 21。

```powershell
npm ci
npm test
npm run test:mobile
npm run android:debug
```

手动构建时，先在项目根目录执行 `npm run android:sync`，再进入 `android` 目录执行 `.\gradlew.bat :app:assembleDebug`。如需镜像可追加 `-PuseGoogleMirror`。

调试包位于 `android/app/build/outputs/apk/debug/app-debug.apk`。连接已授权 USB 调试的设备后，可运行 `.\gradlew.bat :app:connectedDebugAndroidTest`，检查应用标识、内置菜谱库和中文 OCR 文件。

## 在 OPPO 等设备上验证

| 场景 | 操作与通过条件 |
| --- | --- |
| 离线启动 | 断开网络，关闭应用再启动。首页先出现个人菜谱，随后公开库自动加入推荐。打开「全部菜谱」，初始四道个人菜谱未被修改且没有筛选时应有 2,840 条 |
| 搜索 | 搜索「西红柿 鸡蛋 20分钟内 不辣」，核对食材和时间。搜索「^清蒸」检查正则，再进入古籍，确认 4,923 条均可访问 |
| 冰箱与采购 | 新增两种食材，将两道含同一种食材的菜加入菜单，调整人数。单日和整周采购清单都只抵扣一次现有库存 |
| 并行下厨 | 在当天加入两道有耗时的菜，设置开饭时间。分别启动计时，暂停第一道，锁屏再返回，第二道应按实际时间走秒 |
| 系统提醒 | 分别测试允许和拒绝通知，以及系统默认省电模式。记录 ColorOS、Android 和 WebView 版本及实际延迟。通知被拒时前台计时仍可用 |
| 拍照 | 飞行模式拍摄一张中文价签，核对标价和克重。使用模糊照片时应能手动补录，清除个人价后恢复周报价格 |
| 返回与持久化 | 在专注模式打开计时列表，按两次系统返回键，应依次返回专注模式和详情。重启后检查库存、菜单、勾选状态和计时任务 |
| 在线推荐 | 服务端配置密钥，手机端配置 HTTPS 接口地址。点击「AI 帮选」检查返回编号属于原候选集合。断网后本地筛选应继续工作 |

## 验收边界

网页尺寸测试无法验证相机权限、厂商省电策略、原生通知和系统返回键。没有配置 Android 后端地址时，本地搜索、OCR、库存和烹饪仍可使用。当前周报只覆盖石家庄部分食材，不能代表用户所在地的实时零售价。
