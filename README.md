# 饭事有谱 · DishPoise

饭事有谱是一款可以离线使用的 Android 家常菜谱应用。告诉它冰箱里有什么、几个人吃饭，它会帮你挑菜、列购物清单，再把每一步要用的食材和调料算好。

**做番茄炒蛋，盐该放在蛋里，还是放在番茄里？**

拿两人份的「番茄炒蛋【鲜汁版】」来说，4 克盐要分两次放。打蛋时先放 1 克，等番茄边缘变软、锅里刚冒出红汁，再放剩下的 3 克和 5 克糖。拿不准什么时候算出汁，点调味表里的「刚冒红汁时」，就能跳到那一步看示范。

如果临时多来两位朋友，把人数调到 4，备料表、每一步的用量和量勺示意就会一起更新。炒蛋这一步依然计时 45 秒。

<p>
  <img src="docs/screenshots/seasoning_order.png" width="31%" alt="两人份番茄炒蛋，按下锅顺序列出调料用量">
  <img src="docs/screenshots/portions.png" width="31%" alt="换成四人份后，番茄刚出汁时加 6 克盐和 10 克糖">
  <img src="docs/screenshots/creation.png" width="31%" alt="自创一道，给同一组食材选两种菜系">
</p>

[下载 Android 测试版](https://github.com/Windy-Field/DishPoise/releases/latest) · [备用下载](https://bnhxopdzwpsdybhayqbt.supabase.co/storage/v1/object/public/dishpoise-updates/DishPoise-v1.16.2-27.apk) · [看做菜演示](docs/cooking_demo.mp4) · [翻阅 441 道家用菜谱](docs/beginner_recipes.md) · [在浏览器里试用](#快速预览)

## 从冰箱到餐桌

**挑一道菜。** 在「今日」搜「西红柿 鸡蛋 20分钟内 不辣」，或者打开「我的冰箱」，看看现有食材能做什么。同一道菜的不同做法都能在一张列表里找到，适合你的菜会在图片上挂一枚淡黄色的「推荐」标记。点「新菜」再点「想做」，就能看看最近上新的菜里有哪些被你收藏了。

在「我的」里点右上角齿轮，进入「个人资料与厨房」，就能选好厨艺和饮食目标。刚学做饭时，简单的菜会往前排。选「省钱实惠」后，应用会按用餐人数估算这道菜要花多少钱，再和当天的预算比较。口味也可以选一个范围。

**让推荐更合心意。** 做过西芹炒虾仁，应用就会多留意其他虾仁菜和小炒。要是你给这顿饭打了四星或五星，下次推荐时，它还会多考虑这道菜的主料和做法。想回到学习前的排序，在「我的 → 齿轮 → 个性化推荐」里选「初始推荐」，随时可以再切回「跟随喜好」。即使关掉个性化推荐，忌口也照常生效。

**先记下想买的菜。** 逛菜场时可以直接在「买菜清单」里记上番茄，克数可以晚点再填。点「用清单找菜」，就能看看它能做什么。如果手写的采购量和菜单缺口重合，清单取两者中较大的量。

**算算还缺什么。** 做两人份番茄炒蛋，冰箱里有 120 克番茄，离配方需要的 300 克还差 180 克。把这道菜加入七天菜单，买菜清单就会列出这 180 克。买回来勾选并确认入库，冰箱里的番茄就有 300 克了。

默认菜价来自[石家庄市零售周报](https://www.sjz.gov.cn/columns/794a9172-e807-4fa3-8cc5-b4d321544b31/index.html)。附近超市的价格不一样？在「菜价」里拍下价签，核对手机识别出的单价并保存，下次估价就用这个数。

**算好几点开火。** 在「开饭时间」选一道菜，或给煮饭这样的事填个耗时，就能倒推几点开始。临时安排可以单独用，也可以把选好的菜加入七天菜单。如果几道菜要轮流用一口锅，打开「共用一口锅」就会错开时间。点「提醒」可以把开做时间加到灶台计时里。

**开火跟做。** 点「专注跟做」，从侧面看炉火，切到俯视看锅铲怎么翻。没看清的动作可以半速重播。炒菜时还炖着汤，两口锅也能分开计时。

**记住这顿饭。** 点「完成出锅」就会记下一顿饭，菜单也会标记已做。确认扣除用量后，冰箱余量和采购清单会一起更新。之前做过的菜，也可以在详情里点「做过」补记。评价和心得都可以留空。哪天想补一句「下次少放半勺糖」，打开「我的 → 下厨记录」就能改。菜谱、笔记和心得都支持 [Markdown 实时预览](docs/screenshots/markdown_preview.png)。

## 换个做法

点底栏的「自创」，从 [11 类食材](docs/screenshots/creation_foods.png)里至少选一种。菜系和口味可以留空，也可以给同一组食材选两三个菜系，比较一下各自的做法。

手机上登录后就能用 AI 创作，内测期间普通账号每天最多成功生成 5 道。做法通过检查后，应用会把它存入「私房菜」并打开[分步教程](docs/screenshots/ai_tutorial.png)。如果想先看一眼再决定是否保存，关掉「生成后自动加入教程」即可。没网时还可以用「离线试配」做一道[糖醋洋葱煎豆腐盖饭](docs/screenshots/studio_steps.png)。

## 换手机时怎么保留菜谱？

平时用访客模式就能做菜。换机时，先把两台设备都升级到支持扩展同步的版本，再登录同一个账号。

1. 旧手机打开「我的 → 齿轮 → 厨房云同步」，选「合并本机内容」。收藏、私房菜文字配方、口味偏好和下厨记录会跟随账号。
2. 如果还要带走个人设置、冰箱库存、菜单、采购勾选、个人菜价和菜谱笔记，展开「扩展同步」，选「合并本机资料」。这个选项默认关闭，开启后仍保留本机原件。
3. 等旧手机显示「已同步」，在新手机选「只用云端内容」。如果上一步开启了扩展同步，再选「只用云端资料」。

资料保存在东京，每个账号共用 256 KiB。私房菜封面留在本机。想把照片一起带走，可以在「云端空间与备份」里导出备份，再到新手机合并。详见[账号与同步说明](docs/accounts.md)。

## 近期更新

- **1.22.0**　清单可以随手记，开饭时间也能直接选菜。开启个性化推荐后，应用会考虑你已安排的菜、想买的食材和剩余时间。账号和设置收进了「我的」右上角齿轮。
- **1.21.0**　冰箱、菜单、买菜清单和开饭时间可以接着用。Android 启动页和砂锅动画沿用同一底色。
- **1.20.0**　点「今日 → 做过」就能找到做过的菜。回锅肉、番茄炒蛋等菜的不同做法加上了版本名，用以前的菜名也能搜到。

[查看完整更新日志](CHANGELOG.md)

## 快速预览

安装 Python 和支持 SHA-256 仓库的 Git 后，运行以下命令。

```powershell
git clone https://github.com/Windy-Field/DishPoise.git
cd DishPoise
python -m pip install -r requirements.txt
python -B scripts/dev_server.py
```

用浏览器打开 [本机预览](http://127.0.0.1:18080/)，切到手机模式即可试用。菜谱和界面资源都在仓库里。

在 Windows x64 上体验本机 AI 创作，先运行一次 `python -B scripts/setup_local_ai.py`。脚本会下载约 1.87 GB 的模型和运行程序，保存在 `.local/ai/`。安装后可以断网生成，模型不会打进 APK。手机端使用[云端创作服务](docs/architecture.md#手机端云创作)。

## 开发与测试

先看[项目目录树](docs/project_structure.md)定位功能，再查阅[推荐算法](docs/architecture.md#口味范围和推荐分)、[接口契约](backend/api_contract.json)和[维护与打包说明](docs/architecture.md#维护与打包)。

安装 Node.js 22 或更高版本后，在项目根目录运行以下检查。移动端交互测试默认使用本机 Edge。

```powershell
npm ci
python -B scripts/check_code_style.py
python -B scripts/verify_recipe_review.py
npm test
npm run test:backend
npm run test:mobile
```

在 Windows 上配好 JDK 21 和 Android SDK 后，运行 `npm run android:preview`。测试包位于 `android/app/build/outputs/apk/preview/app-preview.apk`。真机测试项目见 [Android 验收清单](docs/android_testing.md)。

## 许可与来源

项目采用 [GNU AGPL v3](LICENSE)。第三方数据、素材和依赖沿用各自的许可。

- [菜谱与营养数据](frontend/data/recipe_source_licenses.txt) · [照片署名](frontend/data/photo_credits.js) · [火候口诀出处](frontend/scripts/services/heat_guide.js)
- [Vue](frontend/libs/vue-LICENSE.txt) · [Vant](frontend/libs/vant-LICENSE.txt) · [离线文字识别](frontend/libs/ocr/NOTICE.txt) · [Supabase](frontend/libs/supabase-LICENSE.txt) · [fflate](frontend/libs/fflate-LICENSE.txt)
- [手写字体 Ma Shan Zheng](frontend/assets/fonts/KitchenBrush-OFL.txt) · [宋体 Noto Serif SC](frontend/assets/fonts/KitchenSerif-OFL.txt)
