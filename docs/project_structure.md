# 饭事有谱 · 项目目录树

[返回 README](../README.md#开发与测试) · [按功能找代码](#按功能找代码)

仓库里有两个 `scripts/`。改应用里的交互和计算逻辑，找 `frontend/scripts/`。要整理菜谱、运行测试或打包，找根目录下的 `scripts/`。

下面列出主要目录和入口文件。图片、字体、短片和第三方库只列到目录。

```text
DishPoise/
├── frontend/                         网页和 Android 共用的应用界面
│   ├── index.html                    页面布局、按钮和弹窗
│   ├── scripts/
│   │   ├── app.js                    初始化数据，组装各页面并启动 Vue
│   │   ├── views/                    处理用户操作，更新页面内容
│   │   └── services/                 搜索、推荐、用量换算和数据保存
│   ├── styles/                       页面样式和动效
│   ├── data/
│   │   ├── request_rules.js          查询接口、分页和候选摘要的共用规则
│   │   ├── recipes.js                内置招牌菜
│   │   ├── recipe_curated_library.js 第一批加载的现代菜谱
│   │   └── recipe_search_pool.js     扩展菜谱和随附视频
│   ├── assets/                       图片、图标、字体和烹饪短片
│   └── libs/                         随应用打包的第三方库和文字识别模型
├── android/
│   ├── app/
│   │   ├── build.gradle              应用版本和打包配置
│   │   └── src/
│   │       ├── main/
│   │       │   ├── AndroidManifest.xml   应用入口和权限声明
│   │       │   ├── java/com/zaowei/recipe/   原生插件和应用更新
│   │       │   └── res/              桌面图标、启动画面和系统主题
│   │       ├── preview/              测试版安装权限和后台更新服务声明
│   │       ├── test/                 本机单元测试
│   │       └── androidTest/          设备上的应用资源测试
│   └── gradlew.bat                   Windows 下的 Gradle 入口
├── backend/
│   ├── api_contract.json             本机预览地址及接口文档
│   ├── public_data.py                读取前端共用的配置和菜谱数据
│   ├── catalog_api.py                查询菜谱和菜价
│   ├── recipe_search.py              调用 DeepSeek 挑选相似菜谱
│   ├── recipe_creation.py            校验选料并生成新菜谱
│   └── local_model.py                按需启动本机 Qwen
├── supabase/
│   ├── functions/register-username/   用户名注册服务
│   ├── functions/android-publisher/   只管理更新桶的发布接口
│   ├── functions/create-recipe/       手机端云创作
│   └── migrations/                   厨房同步、反馈收件权限和创作额度
├── scripts/
│   ├── build_cloud_tutorial.py        打包云端教程检查模块
│   ├── dev_server.py                 启动本地网页和接口服务
│   ├── market_sources.py             三地监测表的食材名称和编号
│   ├── sync_prices.py                更新零售参考价
│   ├── sync_nutrition.py             导入并合并食物成分数据
│   ├── setup_local_ai.py             下载并校验本机模型和推理程序
│   ├── data/                         两人份配方和数据许可
│   ├── recipe_sources/               川菜、下厨房、食用手册的原始资料解析
│   ├── beginner_guides.py            从步骤中提取用量并汇总备料
│   ├── modern_catalog.py             整理现代菜谱来源和照片
│   ├── refresh_guides.py             从配方生成应用数据和菜谱手册
│   ├── animation/                    烹饪短片的绘制和渲染脚本
│   ├── verify_backend.py             本机 HTTP 接口和异常响应测试
│   ├── check_code_style.py           自研代码的写法与注释检查
│   ├── tests/
│   │   ├── logic/                    菜谱、推荐、备份与同步的逻辑测试
│   │   └── mobile/                   手机页面、原生能力和操作流程测试
│   ├── verify_feedback.mjs            验证问题反馈和收件权限
│   ├── verify_logic.js               核心功能测试入口
│   ├── verify_recipe_quota.mjs        管理员和普通账号配额测试
│   ├── verify_cloud_creation.mjs      云创作接口离线测试
│   ├── verify_mobile.js              手机尺寸下的页面交互测试入口
│   ├── publish_android.py            构建、校验、正式发布和续跑
│   ├── android_github.py             同步组织 Fork，管理正式发布
│   ├── android_mirror.py             核对两个下载地址和更新清单
│   ├── android_publisher.ps1         用签名电脑的加密凭据调用发布接口
│   ├── android_versions.py           版本保留规则和本机清理
│   ├── verify_android_release.py     离线检查发布和清理顺序
│   ├── verify_android_publisher.mjs   用模拟数据验证发布接口
│   └── build_android.bat             在 Windows 上构建 APK
├── docs/                             使用说明、开发文档和界面截图
├── ml_cluster/                       数据处理和模型训练计划
├── .github/workflows/checks.yml       推送代码和提交合并请求时运行的检查
├── capacitor.config.json             应用标识和前端资源目录
├── package.json                      版本号、依赖和 npm 命令
├── package-lock.json                 锁定 npm 依赖版本
├── requirements.txt                  Python 依赖
├── start_zaowei.bat                  Windows 本地预览快捷入口
├── CHANGELOG.md                      各版本改动和升级提示
├── README.md                         项目介绍和快速预览
└── LICENSE                           项目许可证
```

## 按功能找代码

比如，想知道把番茄炒蛋从两人份改成四人份时，盐的克数为什么也跟着变，可以从 [页面模板](../frontend/index.html) 搜索「用餐人数」，再看 [cooking.js](../frontend/scripts/views/cooking.js) 如何读取每一步的用量。实际的换算公式在 [measure_service.js](../frontend/scripts/services/measure_service.js) 的 `scaleIngredientGrams` 里。

| 想改的功能 | 页面交互 | 计算逻辑或数据 |
| --- | --- | --- |
| 菜谱与配图 | [家用菜谱手册](beginner_recipes.md) | [新菜配方](../scripts/data/modern_guides.json) · [补全的配方](../scripts/data/revised_guides.json) · [插画匹配](../frontend/scripts/services/cover_service.js) · [家用做法检查](../scripts/verify_recipe_review.py) |
| 首页选菜和推荐 | [首页](../frontend/scripts/views/home.js) | [正则搜索](../frontend/scripts/views/home_search.js) · [搜索条件](../frontend/scripts/services/search_intent.js) · [推荐排序](../frontend/scripts/services/recipe_ranking.js) · [喜好学习](../frontend/scripts/services/recipe_interests.js) · [口味学习](../frontend/scripts/services/taste_engine.js) · [估价](../frontend/scripts/services/market_service.js) |
| 分类选食材 | [选料面板和搜索](../frontend/scripts/views/food_picker.js) | [食材分类和别名](../frontend/data/creation_foods.js) · [选料面板样式](../frontend/styles/food_picker.css) |
| Markdown | [预览与阅读](../frontend/scripts/services/markdown.js) | [排版样式](../frontend/styles/markdown.css) |
| 下厨记录和心得 | [记录与编辑](../frontend/scripts/views/history.js) · [评价控件](../frontend/scripts/views/meal_rating.js) | [自评和个性化开关](../frontend/scripts/views/taste.js) · [多设备合并](../frontend/scripts/services/kitchen_merge.js) · [扩展同步](../frontend/scripts/views/kitchen_extras.js) · [字段校验](../frontend/scripts/services/kitchen_extra_schema.js) |
| AI 创作 | [原料和口味选择](../frontend/scripts/views/creation.js) | [调用模型](../frontend/scripts/services/creation_client.js) · [解析做法](../frontend/scripts/services/creation_recipe.js) |
| AI 分步教程 | [导入与跟做](../frontend/scripts/views/tutorial.js) | [格式校验](../frontend/scripts/services/tutorial_schema.js) · [保存私房菜](../frontend/scripts/services/tutorial_import.js) |
| 离线试配 | [试配面板](../frontend/scripts/views/studio.js) | [组合食材和调味汁](../frontend/scripts/services/recipe_studio.js) |
| 编辑私房菜 | [菜谱编辑器](../frontend/scripts/views/editor.js) | [校验配方和分配用量](../frontend/scripts/services/editor_service.js) · [本机存储](../frontend/scripts/services/storage_service.js) |
| 手写清单与临时安排 | [独立工具](../frontend/scripts/views/kitchen_tools.js) | [当餐排序和采购合并](../frontend/scripts/services/kitchen_context.js) |
| 冰箱、菜单和采购 | [厨房工具](../frontend/scripts/views/kitchen.js) · [入库和出锅](../frontend/scripts/views/kitchen_flow.js) · [开做提醒](../frontend/scripts/views/meal_reminders.js) | [菜单和排时](../frontend/scripts/services/kitchen_service.js) · [缺口与库存](../frontend/scripts/services/kitchen_flow.js) |
| 拍价签 | [菜价页](../frontend/scripts/views/market.js) | [识别价签](../frontend/scripts/services/tag_reader.js) · [折算单价](../frontend/scripts/services/market_service.js) |
| 动作示范与火候 | [短片播放器](../frontend/scripts/views/cooking_film.js) | [动作匹配](../frontend/scripts/services/cooking_motion.js) · [火力判断](../frontend/scripts/services/heat_guide.js) |
| 厨房云同步 | [同步设置](../frontend/scripts/views/kitchen_cloud.js) | [增量读写](../frontend/scripts/services/kitchen_sync.js) · [多设备合并](../frontend/scripts/services/kitchen_merge.js) · [扩展同步](../frontend/scripts/views/kitchen_extras.js) · [字段校验](../frontend/scripts/services/kitchen_extra_schema.js) |

要修改家用菜谱的用量或步骤，先在 [scripts/data](../scripts/data/) 的配方文件中找到菜名。改好后，在项目根目录运行 `python -B scripts/refresh_guides.py`，应用里的菜谱和[家用菜谱手册](beginner_recipes.md)就会一起更新。
