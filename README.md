# 饭事有谱 · DishPoise

饭事有谱是一款可以离线使用的 Android 家常菜谱应用。它能根据冰箱里的食材和你的口味推荐菜谱，再按用餐人数算出每一步的用量。

**番茄炒蛋，盐该放在蛋里，还是放在番茄里？**

两人份的「鲜汁番茄炒蛋」要用 4 克盐，分两次放。打蛋时先放 1 克，等番茄边缘变软、锅里刚冒出红汁，再放 3 克盐和 5 克糖。拿不准火候时，点调味表里的「刚冒红汁时」，就能跳到这一步看示范。

把人数调到 4，备料表、步骤里的克数和量勺示意都会跟着变。炒蛋这一步依然计时 45 秒。

<p>
  <img src="docs/screenshots/seasoning_order.png" width="31%" alt="两人份番茄炒蛋，按下锅顺序列出调料用量">
  <img src="docs/screenshots/portions.png" width="31%" alt="换成四人份后，番茄刚出汁时加 6 克盐和 10 克糖">
  <img src="docs/screenshots/creation.png" width="31%" alt="自创一道，给同一组食材选两种菜系">
</p>

[看做菜演示](docs/cooking_demo.mp4) · [翻阅 120 道家用菜谱](docs/beginner_recipes.md) · [在浏览器里试用](#快速预览)

## 今天吃什么？

没想好菜名，可以在「今日」直接输入「西红柿 鸡蛋 20分钟内 不辣」。冰箱里还有虾仁？搜「虾仁 鸡蛋 粤菜」，就能找到滑蛋虾仁。

「为你挑的」会从 10 道招牌菜和 120 道家用菜谱中挑出合你口味的做法。你可以在「我的」里给辣度划个范围，从微辣拖到重辣，中辣也会选中。个性化推荐默认开启。在「我的」里关掉它，首页就按菜谱原有顺序展示，忌口依然生效。

想换个吃法，点底栏第二项「自创」。打开[分类选食材](docs/screenshots/creation_foods.png)，从 11 类食材里挑出西葫芦、蘑菇和鸡蛋，再选个「清淡」，AI 就能用这三样食材设计一道菜。生成的做法通过检查后，会自动存入「私房菜」并打开[分步教程](docs/screenshots/ai_tutorial.png)。

想比较几种做法，可以同时选两三个菜系，等菜谱出来再挑一道跟做。想先看看再决定要不要保存，关掉「生成后自动加入教程」就行。

手机上登录饭事有谱就能创作，内测期间普通账号每天最多生成 5 道。切到「离线试配」也能用现成的调汁比例配菜，比如[糖醋洋葱煎豆腐盖饭](docs/screenshots/studio_steps.png)。

「全部菜谱」里有 2,846 条记录，同一道菜的不同做法可以对照着看。这里也保留了视频和步骤待补的版本。「古籍档案」另收录了 4,923 条原文。

## 从买菜到开饭

在菜谱里点「加菜单」，选好日期和人数。「七天菜单」可以为还没安排的日子各推荐一道菜。如果几道菜都用到鸡蛋，「买菜清单」会先算出总量，再扣掉冰箱里已有的那份。

默认菜价来自[石家庄市零售周报](https://www.sjz.gov.cn/columns/794a9172-e807-4fa3-8cc5-b4d321544b31/index.html)。在附近超市买菜时，可以用「菜价」拍张价签。手机会离线识别标价和重量，折算成每斤单价。核对并保存后，应用会优先用这个价格估算菜钱。

定好「开饭时间」，就能看到每道菜该几点动手。时间表按同时开火来算，几道菜共用一口锅时，记得把时间错开。

开火后点「专注跟做」。从侧面看炉火大小，切到俯视看锅铲怎么翻，没看清就用半速重播。要是这边炒着菜，那边还炖着汤，可以给两口锅分别计时。

出锅后点「记录这顿饭」，可以只记做过，也可以打星、选口味标签或写心得。想改评价，在「我的 → 下厨记录」里找到那一顿，点「编辑评价与心得」。选「不评价」再保存，心得仍会保留。

写菜谱、笔记和心得时，输入 `**最后再放盐**` 就能[实时预览](docs/screenshots/markdown_preview.png)加粗效果。还可以用列表分清先后顺序，用引用标出下次想试的做法。

## 换手机时怎么保留菜谱？

平时用访客模式就能做菜。想换台设备接着用，在「我的」登录账号，打开「厨房云同步」。

1. 在旧手机上选「合并本机并开启」，同步收藏、私房菜、口味偏好、下厨记录和心得。访客数据仍保留在本机。
2. 等旧手机显示「已同步」，再在新手机登录同一账号，选「只从云端开始」。

每个账号的厨房云同步额度为 256 KiB。照片、菜谱页的个人笔记、库存和菜单留在本机。如果还想带走私房菜封面，在旧手机的「云端用量」里导出备份，把文件传到新手机，再点「合并备份」。详见[账号与同步说明](docs/accounts.md)。

## 快速预览

准备好 Python 和支持 SHA-256 仓库的 Git。项目已包含 Vue 3、Vant 4 和离线菜谱，预览网页无需安装 Node.js。

```powershell
git clone https://github.com/Windy-Field/DishPoise.git
cd DishPoise
python -m pip install -r requirements.txt
python scripts/dev_server.py
```

用浏览器打开 [http://127.0.0.1:18080/](http://127.0.0.1:18080/)，切到手机模式即可预览。建议将窗口设为 `390 × 844`。

### 自创一道

在 Windows x64 上，运行一次 `python -B scripts/setup_local_ai.py` 安装[千问 Qwen3 1.7B](https://huggingface.co/Qwen/Qwen3-1.7B-GGUF) 和 [llama.cpp](https://github.com/ggml-org/llama.cpp/releases/tag/b13171)，下载约 1.87 GB。首次点生成时加载模型，之后可断网使用。模型放在 `.local/ai/`，不打进 APK。

Android 端由[云函数](docs/architecture.md#手机端云创作)调用 DeepSeek。电脑关机后手机也能用。

## 开发与测试

想知道某个功能写在哪儿，可以先看[项目目录树](docs/project_structure.md)。推荐算法和菜谱整理流程见[系统架构](docs/architecture.md)，后端请求格式见[接口契约](backend/api_contract.json)。

安装 Node.js 22 或更高版本后，在项目根目录运行以下命令。移动端交互测试默认使用本机 Edge。

```powershell
npm ci
python scripts/check_code_style.py
python -B scripts/verify_recipe_review.py
npm test
npm run test:mobile
```

在 Windows 上配好 JDK 21 和 Android SDK 后，运行 `npm run android:preview`。生成的测试包位于 `android/app/build/outputs/apk/preview/app-preview.apk`。详见 [Android 验收清单](docs/android_testing.md)。

<details>
<summary>配置在线搜谱（可选）</summary>

本地搜索无需密钥。开启在线搜谱后，点「AI 帮选」或使用「找相似菜谱」时，服务端会把本次输入和候选菜谱摘要发给 DeepSeek，请它从中选一道。

如果预览服务正在运行，先按 Ctrl+C 停止。然后在 PowerShell 7 中设置密钥并重启服务。

```powershell
$env:DEEPSEEK_API_KEY = Read-Host '请输入 DeepSeek API Key' -MaskInput
python -B scripts/dev_server.py
```

Android 的在线搜谱还需在 [api_client.js](frontend/scripts/services/api_client.js) 的 `androidBaseUrl` 填写手机能访问的 HTTPS 服务地址。在线搜谱与「自创」的云函数分开配置。

</details>

<details>
<summary>维护菜谱、素材和版本</summary>

- 修改家用配方后，运行 `python -B scripts/refresh_guides.py`，一并更新应用里的菜谱和[家用菜谱手册](docs/beginner_recipes.md)。
- 更新菜价周报用 `npm run prices`，生成桌面图标用 `npm run render:icon`。重绘动作短片需要 FFmpeg 和 libx264。只改了炒蛋和慢炖时，运行 `npm run render:motions -- egg simmer` 即可。
- 小改动递增补丁版本（如 `1.0.0 → 1.0.1`），新增功能递增次版本（如 `1.0.0 → 1.1.0`）。同步更新 [package.json](package.json)、[package-lock.json](package-lock.json)，并将 [Android 版本编号](android/app/build.gradle) `versionCode` 加 1。
- 日常构建和推送代码都不会公开发布 APK。仅在维护者明确要求发布时，填写[发布说明](docs/android_release.md)，在签名电脑上配置 `JAVA_HOME`、`ANDROID_HOME` 并登录 GitHub CLI。检查通过后运行 `npm run android:publish`。

</details>

## 许可与来源

项目采用 [GNU AGPL v3](LICENSE)。第三方数据、素材和依赖沿用各自的许可。

- [菜谱与营养数据](frontend/data/recipe_source_licenses.txt) · [照片署名](frontend/data/photo_credits.js) · [火候口诀出处](frontend/scripts/services/heat_guide.js)
- [Vue](frontend/libs/vue-LICENSE.txt) · [Vant](frontend/libs/vant-LICENSE.txt) · [离线文字识别](frontend/libs/ocr/NOTICE.txt) · [Supabase](frontend/libs/supabase-LICENSE.txt) · [fflate](frontend/libs/fflate-LICENSE.txt)
- [手写字体 Ma Shan Zheng](frontend/assets/fonts/KitchenBrush-OFL.txt) · [宋体 Noto Serif SC](frontend/assets/fonts/KitchenSerif-OFL.txt)

选材和调汁功能参考了[乐活干饭](https://eat.msdfx.com/)的[公开项目](https://github.com/txegoo/lehuo-eat/tree/82f7d927b106ca678e852cd80d49a630d1e1dccf)。调味顺序参考了 The Woks of Life 的[宫保鸡丁](https://thewoksoflife.com/kung-pao-chicken/)、[鱼香茄子](https://thewoksoflife.com/fish-fragrant-eggplant-yuxiang-qiezi/)和[麻婆豆腐](https://thewoksoflife.com/ma-po-tofu-real-deal/)。熟度提示参考 [FoodSafety.gov](https://www.foodsafety.gov/food-safety-charts/safe-minimum-internal-temperatures)。
