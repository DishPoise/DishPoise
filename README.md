# 饭事有谱 · DishPoise

面向 OPPO Android 终端的暖调家常食谱与烹饪伴侣，基于开源移动组件库 **Vant 4 + Vue 3**（离线零构建引入），聚焦「醒目口味契合度、自由配置人数与菜谱增删改、周报菜价与个人价签、冰箱管理、七天菜单、实物量具、并行计时和营养估算」真实厨房体验。

## 界面预览

[首页](docs/screenshots/home.png) · [菜谱](docs/screenshots/cook.png) · [下厨笔记](docs/screenshots/cook_note.png) · [做法](docs/screenshots/directions.png) · [菜价](docs/screenshots/market.png) · [我的](docs/screenshots/profile.png)

菜谱里的「写点自己的做法」可保存最多 100 字的个人笔记。按菜谱编号保存在当前设备，清空后再保存即可删除。用料表下方的营养参考可以展开查看。

品牌短标题使用 [Ma Shan Zheng](https://github.com/google/fonts/tree/main/ofl/mashanzheng)，菜谱标题使用 [Noto Serif SC](https://github.com/google/fonts/tree/main/ofl/notoserifsc)。本地版本分别为 KitchenBrush 和 KitchenSerif，保留所需字形和原始 OFL 文件。未收录的字使用系统字体显示。

## 跟着步骤放调料

[番茄炒蛋调味顺序](docs/screenshots/seasoning_order.png) · [四人份番茄炒蛋](docs/screenshots/portions.png) · [宫保鸡丁的糖醋汁](docs/screenshots/seasoning.png) · [120 道家用做法](docs/beginner_recipes.md) · [自创一道](docs/screenshots/studio.png) · [试配步骤](docs/screenshots/studio_steps.png)

在「什么时候放调料」点选一行可以跳到对应步骤。以两人份鲜汁番茄炒蛋为例，打蛋时加 1 克盐，番茄刚出汁时再加 3 克盐和 5 克糖。图中的小勺按 5 毫升、汤匙按 15 毫升估算。点「整道菜」可以核对总量。视频版和旧版番茄炒蛋也可以跳到带调味步骤的做法。

[旧表单的两步番茄炒蛋](docs/screenshots/tomato_two_steps.png) 原有 260 克番茄、120 克鸡蛋和 3 克盐。升级后打蛋用 1 克盐，番茄刚出汁时用余下的 2 克。保留原菜名、编号、封面和笔记，补入炒蛋用的 15 克油。自己改过步骤或用量的配方保持原样。

调味顺序参考 The Woks of Life 的[宫保鸡丁](https://thewoksoflife.com/kung-pao-chicken/)、[鱼香茄子](https://thewoksoflife.com/fish-fragrant-eggplant-yuxiang-qiezi/)和[麻婆豆腐](https://thewoksoflife.com/ma-po-tofu-real-deal/)。配料按项目的两人份版本调整。鱼和鸡肉的中心温度、虾仁的熟度提示参考 [FoodSafety.gov](https://www.foodsafety.gov/food-safety-charts/safe-minimum-internal-temperatures)。

## 口味偏好

[连续范围选择](docs/screenshots/taste.png) · [保存后的首页推荐](docs/screenshots/taste_result.png)

在「我的」里点两个档位，或者在滑条上拖出一段。比如从微辣拖到重辣，中辣也会选中。拖动任一端能调范围，点已选端点会收回一档，最后一档再点一次就取消。每行可以单独清除，也可以整行选「都喜欢」。

快捷搭配可以多选，取消最后一个搭配会恢复先前的自选范围。手动调整搭配中的任意一行，会将当前结果转为自选。点「保存偏好」后首页更新，点「取消」恢复上一次保存的选择。忌口食材独立保存。

## 动作短片和火候对照

[查看操作录屏](docs/cooking_demo.mp4) · [俯视切配](docs/screenshots/motion_top.png) · [滑炒鸡蛋](docs/screenshots/motion_egg.png) · [转火示例](docs/screenshots/motion_simmer.png)

在做法页和专注模式都能看本步动作。侧面看炉火和锅身，俯视看锅内轨迹，家电可切换近景。短片支持暂停、重播和半速播放。点选不同火力看转火动作，按菜谱提示调火，在烹饪页单独启动计时器。

展开「火力对照 · 选动作看示范」，可以自己挑选切配、翻炒、调火等短片。看火苗辨火力，出锅前另行检查食材是否熟透。

精选菜谱的本步量具显示本次加入量。切换人数后，正文、调味顺序和量具同步换算。步骤中的温度、计时和单个面团大小保持不变。圆点和勺形标记代表估算份数，点食材可看换算依据。

火候口诀是根据以下资料改写的记忆提示。

- [加州大学推广资料 · 沸腾与微沸](https://ucanr.edu/sites/default/files/2023-09/388651.pdf#page=3)
- [湖北省卫健委 · 冷水与热水](https://wjw.hubei.gov.cn/bmdt/jkhb/jkkp/201910/t20191030_153071.shtml)
- [湖北省卫健委 · 炒菜油温](https://wjw.hubei.gov.cn/bmdt/jkhb/spyy/201910/t20191030_153190.shtml)
- [新东方烹饪学校 · 火候掌握](https://www.hbxdf.com/news/pengrenfood/2207.html)
- [EagerCook · 收汁的判断](https://eagercook.com/zh/techniques/reduction/)

开发时，动作匹配和火力判断位于 frontend/scripts/services/cooking_motion.js 和 heat_guide.js，播放器与样式分别位于 frontend/scripts/views/cooking_film.js 和 frontend/styles/cooking_film.css。打包时直接使用 frontend/assets/motions 中的成片。修改原画后，在装有 FFmpeg 和 libx264 的电脑上运行 `npm run render:motions`，或用 `npm run render:motions -- egg simmer` 只生成指定动作。运行 `npm test` 可检查所有现代文字步骤的匹配情况，两组视角和海报文件也会一起核对。

## 项目目录规划

```text
Recipe/
├── docs/
│   └── architecture.md          # 整体系统架构、端云分工与数据结构说明
├── frontend/                    # 移动端 App 主工程（可浏览器直接预览，支持 Capacitor 打包 APK）
│   ├── index.html               # Vue 3 + Vant 4 移动应用主模板（含 4 大标签页与 4 个交互弹层）
│   ├── assets/images/           # 菜谱照片和分类插画
│   ├── assets/icons/            # 厨房工具与食材图标
│   ├── assets/fonts/            # 两款本地字体及其授权说明
│   ├── libs/                    # 离线开源运行时（Vue 3.5 + 有赞 Vant 4.9，免 CDN 离线可用）
│   │   ├── vue.global.prod.js
│   │   ├── vant.min.js
│   │   └── vant.min.css
│   ├── styles/                  # 样式与动效层（与业务逻辑完全解耦）
│   │   ├── vant_theme.css       # 主题色、字体和 Vant 组件样式
│   │   ├── cookbook.css         # 烹饪页照片、笔记、用料与步骤
│   │   ├── kitchen.css          # 首页、厨房工具和专注模式
│   │   ├── app_custom.css       # 页面布局、推荐卡片和开屏动效
│   │   ├── taste.css            # 口味滑条与保存按钮
│   │   ├── page_details.css     # 卡片、表单和弹层复用的静态样式
│   │   └── press_feedback.css   # 按压反馈
│   ├── data/                    # 离线结构化数据底座（后续可替换为完整数据集导出）
│   │   ├── recipes.js           # 食谱主库（含步骤计时动作与食材克重）
│   │   ├── recipe_curated_library.js       # 现代精选菜谱
│   │   ├── recipe_search_pool.js          # 扩展检索池
│   │   ├── recipe_historical_archive.json  # 按需加载的古籍原文
│   │   ├── market_prices.js     # 石家庄零售周报快照
│   │   ├── kitchen_units.js     # 食材密度与实物量具换算基准（g -> 勺/汤匙/掌心）
│   │   └── nutrition_table.js   # 中国食物成分表子集（每100g热量/蛋白/脂肪/碳水）
│   └── scripts/
│       ├── services/            # 纯业务逻辑与持久化层
│       │   ├── taste_engine.js      # 五维口味排序、分档、雷达图与自评
│       │   ├── taste_preferences.js # 连续区间、快捷搭配、旧数据迁移与匹配分
│       │   ├── recipe_service.js    # 食材目录、查找和筛选
│       │   ├── editor_service.js    # 菜谱草稿、校验和字段更新
│       │   ├── cover_service.js     # 选择实拍图或匹配分类封面
│       │   ├── kitchen_service.js   # 冰箱、菜单、购物清单和开饭时间
│       │   ├── search_intent.js     # 解析中文需求并缓存检索文本
│       │   ├── tag_reader.js        # 本地中文 OCR 和单位换算
│       │   ├── market_service.js    # 价签折算、报价和涨跌幅更新
│       │   ├── ai_recipe_resolver.js # 匹配相似菜谱，按烹饪技法起草做法
│       │   ├── measure_service.js   # 克数实物模拟与 1-12 人份动态换算
│       │   ├── nutrition_service.js # 基于食物成分表的营养素累加计算
│       │   ├── cook_timer.js        # 分步烹饪状态机与倒计时提醒服务
│       │   └── storage_service.js   # 菜谱、厨房偏好、收藏与下厨历史本地持久化
│       ├── views/
│       │   ├── navigation.js       # 导航标题与开屏
│       │   ├── library.js          # 菜谱分批加载与编号索引
│       │   ├── kitchen.js          # 厨房工具与本地记录
│       │   ├── home.js             # 推荐、搜索、分页与收藏
│       │   ├── market.js           # 行情展示与价签录入
│       │   ├── cooking.js          # 做法、备料与用量展示
│       │   ├── timer.js            # 步骤切换与倒计时展示
│       │   ├── step_marquee.js     # 测量步骤标题的滚动距离
│       │   ├── editor.js           # 菜谱编辑、参考做法和上传封面
│       │   ├── taste.js            # 口味偏好、忌口与下厨反馈
│       │   ├── taste_range.js      # 单行滑条的点按、拖动与取消
│       │   ├── profile.js          # 个人信息和账号表单
│       │   ├── region.js           # 手动选择城市和定位
│       │   ├── press_feedback.js   # 按压和振动事件
│       │   └── icons.js            # 开屏和量具插画
│       └── app.js               # 初始化共享数据、组合各模块并挂载 Vue
├── backend/
│   └── api_contract.json        # 前后端与端侧模型推理统一数据协议
├── ml_cluster/
│   └── README.md                # GPU 集群数据清洗、口味双塔网络训练与端侧量化路线
└── scripts/
    ├── dev_server.py            # 本地无缓存预览服务器（防止旧脚本缓存错配）
    ├── check_code_style.py      # 代码可读性与风格规范自动巡检脚本
    ├── import_howtocook.py      # HowToCook 固定版本食谱与离线图片导入工具
    ├── import_recipe_libraries.py # 统一转换各来源食谱并保留许可记录
    ├── sync_prices.py           # 导入石家庄零售监测周报
    ├── verify_mobile.js         # 浏览器移动尺寸交互与离线识别测试
    └── verify_logic.js          # 核心业务与持久化逻辑自动化验收脚本
```

## 前端代码怎么读

从 `frontend/index.html` 的按钮事件找到对应的 `views/` 文件。每个模块末尾的 `methods` 列出按钮事件，`computed` 列出随数据变化的显示内容，`watch` 指定状态变化时要执行的操作。Vue 通过 `app.js` 的 `mixins` 把这些配置合到同一个页面实例上。

例如，保存菜谱时，`views/editor.js` 处理点击和页面跳转，`services/editor_service.js` 校验表单并更新菜谱字段，`services/storage_service.js` 把结果保存到浏览器。新增模块时，在 `index.html` 中先加载依赖，再加载模块，最后加载 `app.js`。

## 账号与定位

[新版桌面图标](docs/screenshots/launcher.png)使用[手绘矢量稿](frontend/assets/icons/launcher.svg)。运行 `npm run render:icon` 可生成各密度的桌面资源，Android 13 及以上另有单色图层。

「一键定位当前地区」在 Android 上按需请求前台大致位置，在本机匹配省市。用户可拒绝并手选。定位总开关关闭或权限需要手动授权时，按页面提示进入系统设置。个人资料保存成功后自动返回「我的」。

在「我的 → 登录 / 注册」用用户名和密码注册 [Supabase 内测账号](docs/accounts.md)，无需邮箱或短信。换一台设备或切换网络后，登录同一账号可读取昵称和签名。1.6.0 起可在「我的」开启[厨房云同步](docs/accounts.md#厨房云同步)，合并收藏、私房菜、口味和下厨记录。1.7.0 起只传有改动的压缩分块，展开「云端用量」可查看 256 KiB 额度并导出或合并备份。访客原件、照片、城市和预算留在本机。登录页的「测试连接」可查看当前网络访问东京登录服务的耗时。

## 快速预览

首次获取项目时请使用支持 SHA-256 仓库的 Git。仓库已包含网页运行所需的库、菜谱和离线资源。

```powershell
git clone https://github.com/Windy-Field/DishPoise.git
cd DishPoise
```

在项目根目录启动无缓存本地静态服务后，用浏览器手机模式（推荐 `390×844`）访问 `http://127.0.0.1:18080/`：

```powershell
python -m pip install -r requirements.txt
python scripts/dev_server.py
```

在「今日」页直接输入菜名、食材或风味。搜索框会自动识别正则符号，例如输入 `番茄|鸡蛋` 可以匹配任一词，输入 `^葱油` 可以匹配以「葱油」开头的内容。表达式最多 80 个字符。

## 厨房工具

1. 在「我的冰箱」输入现有食材和克数，重复录入会更新总量。选择「用现有食材找菜」按库存反查，盐和食用油等常备品不参与匹配分。
2. 在菜谱详情点「加菜单」，再选日期和人数。「七天菜单」可以给空白日期各推荐一道有步骤的菜，已经安排的日期保持不变。
3. 在「买菜清单」查看整周或单日缺口。合并同种食材后只扣一次库存，缺少克重时显示原用量，勾选记录采购进度，库存单独管理。
4. 在「开饭时间」设定目标时刻，按总耗时倒推每道菜开始时间。共用一口锅或由一个人切配时，给各道菜留出间隔。
5. 在「专注跟做」中启动多个步骤计时。Android 首次使用会请求通知权限，手机后台策略可能延迟提醒。
6. 搜索框可以输入「西红柿 鸡蛋 20分钟内 不辣」。本地支持常见食材、别名、排除、时间、预算、辣度和烤箱限制。点「AI 帮选」才会把当前需求和候选摘要交给在线接口。

## 价格数据和离线识别

安装包内置[石家庄市价格监测栏目](https://www.sjz.gov.cn/columns/794a9172-e807-4fa3-8cc5-b4d321544b31/index.html)的零售周报快照，用户的常住城市单独记录在「我的」页。运行 `npm run prices` 从该栏目重新导入周报，校验成功后才会更新数据文件。Android 端再次执行同步并重新安装，或使用联网后端读取新快照。

价签由手机本地的 [Tesseract.js](https://github.com/naptha/tesseract.js) 和[简体中文预训练模型](https://github.com/naptha/tessdata)识别。拍照后核对商品、标价和重量再保存。模型和引擎随应用分发，首次使用才载入内存。食材的自录价格在本机保存，可逐项清除。

新增成品参考图的原作者、Wikimedia Commons 原图和许可链接保存在 [photo_credits.js](frontend/data/photo_credits.js)。其他菜谱优先使用原库图片，缺图时用分类插画。

## 选食材与自创菜

在「今日 → 选食材和菜系」选择一个或多个食材、一个风味方向，也可以只看有调汁配方的做法。多选食材时取交集，重复点选即可取消。试试「虾仁、鸡蛋、粤菜」，或者搜索「粤菜 虾仁 15分钟内」。

「今日 → 自创一道」优先使用冰箱里的食材。现有 5 种主料、6 种配菜、6 种碗汁和 3 种吃法，可试配 540 种组合。点「保留主料换搭配」可以重新选择配菜和调味。修改或保存之前只在本机预览，保存后按私房菜管理。开启厨房同步后按现有规则同步文字配方。

选材、菜系、换搭配和调汁功能参考了[乐活干饭](https://eat.msdfx.com/)与其[公开项目](https://github.com/txegoo/lehuo-eat/tree/82f7d927b106ca678e852cd80d49a630d1e1dccf)。使用已有来源的菜谱和自己编写的步骤，调味比例取自本地家用方。试配过程离线完成，不调用第三方生成接口。测试核对程序生成的步骤、用量和动作，尚未逐个实做所有组合。

## 自定义菜谱与参考做法

打开「今日 → 新建菜谱」，在「找相似菜谱」输入菜名和手头食材。可以用「黑椒可乐焖鸡翅」试搜。点击「采用参考做法」后，可以继续修改用量和步骤。保存后进入烹饪页，在「参考做法」查看图片或展开视频。清蒸鲈鱼的做法图片可离线查看，哔哩哔哩视频需要联网。

在线搜谱使用 DeepSeek 从本地初筛过的候选菜谱中选择一道。配置密钥后，点击搜索会将本次菜名、食材和候选摘要发送给 DeepSeek。服务端从环境变量读取密钥，搜索结果只包含所选菜谱的编号，教程来自项目维护的素材表。缺少密钥或在线服务无法使用时，页面会按菜名、别名和主料在本地匹配。缺少相似菜谱时，编辑器保留输入的食材，按技法列出步骤标题，填好做法后保存。

## 统一食谱数据

初次安装后，「为你挑的」展示 10 道内置家常菜和 120 道逐步改写的家用菜谱。后者共 449 步，份量、火候和时长采用两人份家用建议，食材、设备或操作与原方有调整。口味、忌口、库存和个人菜谱会影响结果。自动菜单、菜价推荐和 AI 帮选共用筛查结果。

「全部菜谱」保留 2,846 条现代记录，包括视频、待补做法和同名版本。点开可查看待核对的食材、用量或步骤。原有收藏仍能打开。「古籍档案」单独收录 4,923 条原文。

菜谱数量、下载网址和文件位置集中在 `scripts/import_recipe_libraries.py` 开头。运行导入工具会从固定提交下载缺失来源文件，并重建统一目录与许可记录。重复运行会得到相同编号。

在启动预览服务的同一个 PowerShell 窗口设置密钥。若预览服务已经运行，先在原窗口按 Ctrl+C 停止，再用以下命令启动。

```powershell
$env:DEEPSEEK_API_KEY = Read-Host '请输入 DeepSeek API Key' -MaskInput
python -B scripts/dev_server.py
```

默认模型为 `deepseek-v4-flash`，可以用环境变量 `ZAOWEI_RECIPE_MODEL` 指定其他支持 JSON 输出和关闭思考的 DeepSeek 模型。素材映射放在 `frontend/data/recipe_guides.js`。

## 常用接口

启动预览服务后可直接调用以下接口。菜谱接口读取项目内置菜谱，菜价页会读取有日期和来源的石家庄零售周报。服务断开时，页面继续使用安装包或网页内置的数据。

| 接口 | 用途 |
| --- | --- |
| `GET /api/v1/recipes?q=番茄&page=1&page_size=10` | 按菜名或食材关键词分页查询，也支持 `ingredient_id` |
| `GET /api/v1/recipes/steamed_bass` | 获取完整菜谱、基准人数和参考做法 |
| `GET /api/v1/market/today` | 获取石家庄周报的零售价格、链接、日期和单位 |
| `GET /api/v1/health` | 检查服务是否在线、是否已配置 DeepSeek 密钥 |

接口也会自动识别 `q` 中的正则符号。调用时对 `q` 做 URL 编码，例如 `GET /api/v1/recipes?q=%5E%E8%91%B1%E6%B2%B9`。正则会逐项匹配菜名、食材名称和风味标签，表达式格式错误或匹配超时时返回 HTTP 400。调用方可以用 `regex=false` 按原样搜索包含正则符号的文字。[接口契约](backend/api_contract.json)

## 版本管理

项目从 `1.0.0` 起步，[package.json](package.json) 的 `version` 记录当前版本。Android 打包时自动读取这个值作为 `versionName`。

| 改动规模 | 递增规则 | 从 1.0.0 开始的示例 |
| --- | --- | --- |
| 小改动，如修复问题、微调界面 | +0.0.1 | 1.0.1 |
| 中改动，如新增功能、调整一个模块 | +0.1.0 | 1.1.0 |

发布新版本时同步更新 `package-lock.json` 中的项目版本，并将 [Android 构建配置](android/app/build.gradle) 的整数 `versionCode` 加 1。重复构建同一版本时保留原编号。

## 代码风格与功能自检

每次向 `main` 推送或提出合并请求，[项目检查](https://github.com/Windy-Field/DishPoise/actions/workflows/checks.yml) 会运行代码风格与核心功能验证。移动浏览器测试和 Android 构建在本机运行。

```powershell
python scripts/check_code_style.py
python -B scripts/verify_recipe_review.py
node scripts/verify_logic.js
npm run test:mobile
```

移动回归测试使用本机 Edge 和独立临时浏览器配置，需先执行 `npm ci`。可通过环境变量 `RECIPE_BROWSER` 指定 `chrome`。参见 [Android 验收清单](docs/android_testing.md)。

## 手机跨网络更新

[下载安装最新 Android 测试版](https://github.com/Windy-Field/DishPoise/releases/latest) · [更新入口示例](docs/screenshots/android_update.png)

1. 在手机上下载发布页的 APK，直接覆盖安装。1.2.1 及更早的版本需要手动安装一次带更新入口的版本。
2. 「我的 → 检查更新 → 自动更新提示」默认开启。应用每次启动检查一次，切回前台不会重复检查。关闭后停止启动检查和后台任务，仍可点「立即检查」。点「稍后提醒」可暂缓当前版本的首页提示一天。
3. 后台提醒默认关闭。开启后，Android 约每 6 小时安排一次联网检查，同一版本只发一次通知。通知时间受系统后台策略和网络影响。
4. 点「下载更新」，核对版本后点「继续安装」。系统若提示授权，按提示为饭事有谱开启安装来源权限，返回后继续。下载可以取消，系统安装页也可以取消。

手机需要能访问 GitHub 和发布文件下载服务。电脑发布后可以关机。同步范围是应用版本和随包分发的内容。私房菜等数据通过另外开启的厨房云同步交换，笔记和库存仍在各自设备保存。

### 从电脑发布新版

日常修改只检查代码和构建本机测试包，版本号变更和推送 main 均不发布 APK。仅在维护者明确要求公开发布某个版本时，才在签名电脑上设置 `JAVA_HOME`、`ANDROID_HOME` 并登录 GitHub CLI。核对项目版本号和 Android 编号，填写 [本次发布说明](docs/android_release.md)，确认检查通过后运行以下命令。

```powershell
npm run android:publish
```

发布脚本会构建关闭调试的测试包，核对本机签名、版本和前端资源，上传到 GitHub Release 草稿，核对远端 SHA-256 后发布为最新版。单独运行 `npm run android:preview` 只生成本机安装包。更新以发布为触发点，保存源码或推送提交不触发手机安装。妥善备份这台电脑的 Android 测试签名文件，保持它在仓库外。

## 打包到 OPPO 等 Android 手机

项目已包含 Android 工程。使用 Node.js 22 或更新版本、JDK 21、Android Studio，并在 SDK Manager 中安装 Android SDK Platform 36 和配套 Build Tools。

```powershell
npm ci
npx cap sync android
npx cap open android
```

修改前端后运行 `npx cap sync android`，再通过 Android Studio 安装到手机。点按按钮会显示按压反馈，Android 安装包通过 Capacitor Haptics 请求轻振，实际振感取决于手机。网页预览在浏览器支持时也可短振。

如需在 Android 包中使用在线搜谱和菜价接口，在 `frontend/scripts/services/api_client.js` 的 `androidBaseUrl` 填写手机可访问的 HTTPS 服务地址。DeepSeek 密钥由服务端环境变量提供。

## 许可与素材来源

项目采用 [GNU AGPL v3](LICENSE)。第三方库和素材各自的来源与许可记录如下。

- [菜谱与营养数据来源](frontend/data/recipe_source_licenses.txt) · [实拍图片署名](frontend/data/photo_credits.js)
- [Vue](frontend/libs/vue-LICENSE.txt) · [Vant](frontend/libs/vant-LICENSE.txt) · [离线文字识别](frontend/libs/ocr/NOTICE.txt)
- [标题字体](frontend/assets/fonts/KitchenBrush-OFL.txt) · [正文字体](frontend/assets/fonts/KitchenSerif-OFL.txt)
