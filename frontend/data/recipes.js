/* 精选结构化中餐食谱样本库（基准份量为 2 人份） */
/* 每道菜均包含：精确克重食材、五维风味向量、以及支持倒计时触发的步骤状态机 */

var BASE_SERVINGS_DEFAULT = 2;

var RECIPES_DATA = [
  {
    "id": "steamed_bass",
    "name": "葱油清蒸鲈鱼",
    "image": "assets/images/steamed_bass.jpg",
    "cookMinutes": 15,
    "difficulty": 2,
    "difficultyLabel": "适中",
    "flavorTags": ["咸鲜", "高蛋白", "嫩滑"],
    "tasteVector": {
      "savory": 90,
      "spicy": 15,
      "sweetSour": 20,
      "light": 88,
      "wokAroma": 45
    },
    "ingredients": [
      { "id": "sea_bass", "name": "鲜鲈鱼", "grams": 500, "isMain": true },
      { "id": "ginger", "name": "生姜", "grams": 16, "isMain": false },
      { "id": "scallion", "name": "小葱", "grams": 24, "isMain": false },
      { "id": "soy_sauce", "name": "蒸鱼豉油/生抽", "grams": 30, "isMain": false },
      { "id": "cooking_wine", "name": "料酒", "grams": 15, "isMain": false },
      { "id": "cooking_oil", "name": "食用油", "grams": 20, "isMain": false },
      { "id": "salt", "name": "食盐", "grams": 3, "isMain": false }
    ],
    "steps": [
      {
        "title": "改刀腌制去腥",
        "heat": "常温备料",
        "action": "鱼身两面斜切三刀，抹匀食盐与料酒，鱼腹塞入姜片。",
        "timerSeconds": 0,
        "confirmLabel": "已完成备料",
        "parallelTip": ""
      },
      {
        "title": "沸水上汽蒸鱼",
        "heat": "大火足汽",
        "action": "水开后再放入鱼盘，盖紧锅盖防止漏汽。",
        "timerSeconds": 480,
        "confirmLabel": "我已打开蒸锅 · 启动 8:00",
        "parallelTip": "趁蒸鱼空档：切细葱丝与姜丝，泡冷水更卷曲"
      },
      {
        "title": "关火虚蒸焖熟",
        "heat": "关火焖制",
        "action": "保持锅盖紧闭，用余温锁住鱼肉鲜嫩汁水。",
        "timerSeconds": 120,
        "confirmLabel": "已关火 · 虚蒸 2:00",
        "parallelTip": "另起小锅备好 1.5 汤匙食用油"
      },
      {
        "title": "倒汁泼油出锅",
        "heat": "热油激香",
        "action": "倒掉盘底腥水，铺葱姜丝，沿盘边淋生抽，泼热油即可。",
        "timerSeconds": 0,
        "confirmLabel": "完成出锅 · 去自评",
        "parallelTip": ""
      }
    ]
  },
  {
    "id": "tomato_egg",
    "name": "鲜汁番茄炒蛋",
    "image": "assets/images/tomato_egg.jpg",
    "cookMinutes": 10,
    "difficulty": 1,
    "difficultyLabel": "新手",
    "flavorTags": ["酸甜", "下饭", "快手"],
    "tasteVector": {
      "savory": 68,
      "spicy": 5,
      "sweetSour": 92,
      "light": 62,
      "wokAroma": 58
    },
    "ingredients": [
      { "id": "tomato", "name": "番茄", "grams": 300, "isMain": true },
      { "id": "egg", "name": "鲜鸡蛋", "grams": 165, "isMain": true },
      { "id": "scallion", "name": "小葱", "grams": 12, "isMain": false },
      { "id": "cooking_oil", "name": "食用油", "grams": 20, "isMain": false },
      { "id": "salt", "name": "食盐", "grams": 4, "isMain": false },
      { "id": "sugar", "name": "白糖", "grams": 5, "isMain": false }
    ],
    "steps": [
      {
        "title": "切块打蛋液",
        "heat": "常温备料",
        "action": "番茄切滚刀块，鸡蛋加少许盐顺时针打散起泡。",
        "timerSeconds": 0,
        "confirmLabel": "已备好蛋液",
        "parallelTip": ""
      },
      {
        "title": "热油滑炒鸡蛋",
        "heat": "中大火",
        "action": "油热倒入蛋液，待底部蓬松凝固迅速划散盛出。",
        "timerSeconds": 45,
        "confirmLabel": "已下蛋液 · 计时 0:45",
        "parallelTip": "准备盛蛋盘，避免炒老"
      },
      {
        "title": "煸炒番茄出沙",
        "heat": "中火翻炒",
        "action": "底油炒软番茄，加盐与白糖压出浓郁红汁。",
        "timerSeconds": 120,
        "confirmLabel": "已下番茄 · 计时 2:00",
        "parallelTip": "切好葱花待出锅点缀"
      },
      {
        "title": "回锅合炒装盘",
        "heat": "大火收汁",
        "action": "倒回鸡蛋快速翻匀吸汁，撒葱花立刻出锅。",
        "timerSeconds": 0,
        "confirmLabel": "完成出锅 · 去自评",
        "parallelTip": ""
      }
    ]
  },
  {
    "id": "garlic_broccoli",
    "name": "蒜蓉虾仁西蓝花",
    "image": "assets/images/garlic_broccoli.jpg",
    "cookMinutes": 12,
    "difficulty": 1,
    "difficultyLabel": "新手",
    "flavorTags": ["清淡", "低卡", "脆嫩"],
    "tasteVector": {
      "savory": 75,
      "spicy": 10,
      "sweetSour": 15,
      "light": 94,
      "wokAroma": 52
    },
    "ingredients": [
      { "id": "broccoli", "name": "西蓝花", "grams": 300, "isMain": true },
      { "id": "shrimp", "name": "青虾仁", "grams": 160, "isMain": true },
      { "id": "garlic", "name": "紫皮蒜", "grams": 20, "isMain": false },
      { "id": "cooking_oil", "name": "食用油", "grams": 14, "isMain": false },
      { "id": "soy_sauce", "name": "生抽", "grams": 10, "isMain": false },
      { "id": "salt", "name": "食盐", "grams": 3, "isMain": false }
    ],
    "steps": [
      {
        "title": "分朵洗净拍蒜",
        "heat": "常温备料",
        "action": "西蓝花掰小朵盐水泡洗，大蒜拍碎切末，虾仁擦干水分。",
        "timerSeconds": 0,
        "confirmLabel": "已切好食材",
        "parallelTip": ""
      },
      {
        "title": "沸水焯烫西蓝花",
        "heat": "大火焯水",
        "action": "沸水加少许油与盐，下西蓝花保持翠绿断生。",
        "timerSeconds": 90,
        "confirmLabel": "已下锅焯水 · 计时 1:30",
        "parallelTip": "顺手给虾仁抓匀少许盐"
      },
      {
        "title": "煎香虾仁爆蒜蓉",
        "heat": "中大火",
        "action": "热油煎至虾仁卷曲变红，放蒜末激出金黄蒜香。",
        "timerSeconds": 75,
        "confirmLabel": "已下虾仁 · 计时 1:15",
        "parallelTip": "沥干焯好的西蓝花"
      },
      {
        "title": "合炒调味出锅",
        "heat": "大火快炒",
        "action": "倒入西蓝花淋生抽翻炒 20 秒均匀裹味即可装盘。",
        "timerSeconds": 0,
        "confirmLabel": "完成出锅 · 去自评",
        "parallelTip": ""
      }
    ]
  },
  {
    "id": "spicy_pork",
    "name": "锅气青椒肉丝",
    "image": "assets/images/covers/cover_sichuan_wok.webp",
    "cookMinutes": 14,
    "difficulty": 2,
    "difficultyLabel": "适中",
    "flavorTags": ["香辣", "锅气", "下饭"],
    "tasteVector": {
      "savory": 86,
      "spicy": 82,
      "sweetSour": 18,
      "light": 32,
      "wokAroma": 95
    },
    "ingredients": [
      { "id": "pork_loin", "name": "猪里脊", "grams": 220, "isMain": true },
      { "id": "green_pepper", "name": "青椒", "grams": 180, "isMain": true },
      { "id": "garlic", "name": "紫皮蒜", "grams": 15, "isMain": false },
      { "id": "soy_sauce", "name": "生抽", "grams": 22, "isMain": false },
      { "id": "starch", "name": "玉米淀粉", "grams": 6, "isMain": false },
      { "id": "cooking_oil", "name": "食用油", "grams": 24, "isMain": false },
      { "id": "salt", "name": "食盐", "grams": 3, "isMain": false }
    ],
    "steps": [
      {
        "title": "切丝上浆锁水",
        "heat": "常温腌制",
        "action": "里脊逆纹切细丝，加半份生抽与淀粉抓匀锁住肉汁。",
        "timerSeconds": 180,
        "confirmLabel": "已抓匀肉丝 · 腌制 3:00",
        "parallelTip": "趁腌肉时间：青椒去籽切丝、大蒜切片"
      },
      {
        "title": "热锅滑散肉丝",
        "heat": "猛火滑炒",
        "action": "热锅凉油滑炒肉丝至全部变白微焦，盛出备用。",
        "timerSeconds": 60,
        "confirmLabel": "已下肉丝 · 计时 1:00",
        "parallelTip": "备好剩余生抽待合炒"
      },
      {
        "title": "干煸青椒出虎皮",
        "heat": "大火煸香",
        "action": "底油爆香蒜片，下青椒丝加盐大火炒至边缘起虎皮。",
        "timerSeconds": 60,
        "confirmLabel": "已下青椒 · 计时 1:00",
        "parallelTip": "保持大火不要加水"
      },
      {
        "title": "合炒激锅气出盘",
        "heat": "猛火快颠",
        "action": "倒回肉丝沿锅边烹入生抽，快速翻匀出锅。",
        "timerSeconds": 0,
        "confirmLabel": "完成出锅 · 去自评",
        "parallelTip": ""
      }
    ]
  }
];

/* 搜谱使用的补充菜谱 */
var AI_EXTENDED_RECIPE_KB = [
  {
    "guideKey": "sour_potato",
    "name": "酸辣土豆丝",
    "aliases": ["醋溜土豆丝", "炒土豆丝", "青椒土豆丝"],
    "image": "",
    "cookMinutes": 10,
    "difficulty": 1,
    "difficultyLabel": "新手",
    "flavorTags": ["酸辣", "爽脆", "快手"],
    "tasteVector": { "savory": 72, "spicy": 68, "sweetSour": 76, "light": 58, "wokAroma": 85 },
    "ingredients": [
      { "id": "custom_potato", "name": "土豆", "grams": 350, "isMain": true },
      { "id": "green_pepper", "name": "青椒", "grams": 80, "isMain": true },
      { "id": "garlic", "name": "紫皮蒜", "grams": 12, "isMain": false },
      { "id": "cooking_oil", "name": "食用油", "grams": 20, "isMain": false },
      { "id": "salt", "name": "食盐", "grams": 4, "isMain": false },
      { "id": "custom_vinegar", "name": "陈醋", "grams": 20, "isMain": false }
    ],
    "steps": [
      { "title": "切丝泡去淀粉", "heat": "常温备料", "action": "土豆切细丝清水淘洗两遍沥干，青椒切丝，蒜切末。", "timerSeconds": 0 },
      { "title": "爆香蒜末与辣椒", "heat": "大火热油", "action": "锅烧热下油，放入蒜末快速爆出香味。", "timerSeconds": 20 },
      { "title": "猛火快炒土豆丝", "heat": "猛火快炒", "action": "下土豆丝与青椒丝大火翻炒至断生透亮。", "timerSeconds": 90 },
      { "title": "烹醋加盐出锅", "heat": "大火收香", "action": "沿锅边淋入陈醋和食盐，翻匀立刻出锅。", "timerSeconds": 0 }
    ]
  },
  {
    "guideKey": "cola_wings",
    "name": "可乐鸡翅",
    "aliases": ["红烧鸡翅", "可乐焖鸡翅"],
    "image": "",
    "cookMinutes": 20,
    "difficulty": 1,
    "difficultyLabel": "新手",
    "flavorTags": ["咸鲜", "微甜", "下饭"],
    "tasteVector": { "savory": 80, "spicy": 25, "sweetSour": 75, "light": 42, "wokAroma": 70 },
    "ingredients": [
      { "id": "custom_wing", "name": "鸡中翅", "grams": 400, "isMain": true },
      { "id": "custom_cola", "name": "可乐", "grams": 250, "isMain": true },
      { "id": "ginger", "name": "生姜", "grams": 15, "isMain": false },
      { "id": "soy_sauce", "name": "生抽", "grams": 20, "isMain": false },
      { "id": "cooking_wine", "name": "料酒", "grams": 15, "isMain": false },
      { "id": "cooking_oil", "name": "食用油", "grams": 12, "isMain": false }
    ],
    "steps": [
      { "title": "改刀焯水去腥", "heat": "大火焯水", "action": "鸡翅两面斜划两刀，冷水下姜片与料酒煮沸撇沫捞出。", "timerSeconds": 180 },
      { "title": "煎至两面金黄", "heat": "中小火", "action": "少油下鸡翅煎至表面微焦金黄。", "timerSeconds": 150 },
      { "title": "倒可乐生抽焖煮", "heat": "中火焖煮", "action": "倒入可乐没过鸡翅并加生抽，盖盖焖煮入味。", "timerSeconds": 480 },
      { "title": "大火收浓糖汁", "heat": "大火收汁", "action": "开盖转大火翻拌收至汤汁浓稠挂壁。", "timerSeconds": 60 }
    ]
  },
  {
    "guideKey": "fish_fragrant_eggplant",
    "name": "鱼香茄子",
    "aliases": ["红烧茄子", "肉末茄子"],
    "image": "",
    "cookMinutes": 18,
    "difficulty": 2,
    "difficultyLabel": "适中",
    "flavorTags": ["酸甜", "下饭", "微辣"],
    "tasteVector": { "savory": 82, "spicy": 55, "sweetSour": 80, "light": 35, "wokAroma": 82 },
    "ingredients": [
      { "id": "custom_eggplant", "name": "长茄子", "grams": 400, "isMain": true },
      { "id": "pork_loin", "name": "猪里脊", "grams": 100, "isMain": true },
      { "id": "garlic", "name": "紫皮蒜", "grams": 20, "isMain": false },
      { "id": "soy_sauce", "name": "生抽", "grams": 20, "isMain": false },
      { "id": "sugar", "name": "白糖", "grams": 10, "isMain": false },
      { "id": "cooking_oil", "name": "食用油", "grams": 26, "isMain": false }
    ],
    "steps": [
      { "title": "茄条杀水备料", "heat": "常温备料", "action": "茄子切条加少许盐抓匀静置 5 分钟挤干，里脊切末。", "timerSeconds": 180 },
      { "title": "煸软茄条盛出", "heat": "中大火", "action": "少油把茄条煎软至边缘微黄先盛出，避免吸油过重。", "timerSeconds": 150 },
      { "title": "炒香肉末调碗汁", "heat": "中火煸香", "action": "炒散肉末与蒜末，加入生抽、白糖与半碗清水烧开。", "timerSeconds": 60 },
      { "title": "回锅茄子收汁", "heat": "大火收汁", "action": "倒回茄条翻炒裹满酱汁，撒葱花出锅。", "timerSeconds": 0 }
    ]
  },
  {
    "guideKey": "mapo_tofu",
    "name": "麻婆豆腐",
    "aliases": ["麻辣豆腐", "肉末烧豆腐"],
    "image": "",
    "cookMinutes": 14,
    "difficulty": 1,
    "difficultyLabel": "新手",
    "flavorTags": ["香辣", "下饭", "嫩滑"],
    "tasteVector": { "savory": 88, "spicy": 90, "sweetSour": 25, "light": 38, "wokAroma": 80 },
    "ingredients": [
      { "id": "custom_tofu", "name": "嫩豆腐", "grams": 350, "isMain": true },
      { "id": "pork_loin", "name": "猪里脊", "grams": 80, "isMain": true },
      { "id": "garlic", "name": "紫皮蒜", "grams": 14, "isMain": false },
      { "id": "starch", "name": "玉米淀粉", "grams": 8, "isMain": false },
      { "id": "cooking_oil", "name": "食用油", "grams": 20, "isMain": false },
      { "id": "salt", "name": "食盐", "grams": 3, "isMain": false }
    ],
    "steps": [
      { "title": "豆腐切块盐水焯", "heat": "中火焯水", "action": "豆腐切 2 厘米见方小块，加盐沸水焯 1 分钟去除豆腥不易碎。", "timerSeconds": 60 },
      { "title": "煸香肉末蒜末", "heat": "中小火", "action": "下肉末炒散至出油，加入蒜末炒出红亮底香。", "timerSeconds": 60 },
      { "title": "加水小火咕嘟", "heat": "小火烧煮", "action": "加清水和豆腐轻推拌匀，焖煮让豆腐吸足汤味。", "timerSeconds": 180 },
      { "title": "勾芡收汁装盘", "heat": "大火收汁", "action": "分两次淋入淀粉水轻轻推匀，汤汁亮泽即出锅。", "timerSeconds": 0 }
    ]
  },
  {
    "guideKey": "kung_pao_chicken",
    "name": "宫保鸡丁",
    "aliases": ["辣子鸡丁", "酱爆鸡丁"],
    "image": "",
    "cookMinutes": 15,
    "difficulty": 2,
    "difficultyLabel": "适中",
    "flavorTags": ["酸甜", "香辣", "锅气"],
    "tasteVector": { "savory": 84, "spicy": 72, "sweetSour": 78, "light": 44, "wokAroma": 92 },
    "ingredients": [
      { "id": "custom_chicken", "name": "鸡腿肉", "grams": 280, "isMain": true },
      { "id": "custom_peanut", "name": "熟花生米", "grams": 50, "isMain": true },
      { "id": "scallion", "name": "小葱", "grams": 30, "isMain": false },
      { "id": "soy_sauce", "name": "生抽", "grams": 18, "isMain": false },
      { "id": "sugar", "name": "白糖", "grams": 10, "isMain": false },
      { "id": "starch", "name": "玉米淀粉", "grams": 8, "isMain": false }
    ],
    "steps": [
      { "title": "鸡腿切丁上浆", "heat": "常温腌制", "action": "鸡腿肉切小丁，加生抽、淀粉抓匀上浆锁水。", "timerSeconds": 120 },
      { "title": "猛火滑炒鸡丁", "heat": "大火快炒", "action": "热锅下鸡丁迅速滑散变白微焦，盛出备用。", "timerSeconds": 60 },
      { "title": "炒香葱段淋糖醋汁", "heat": "大火快炒", "action": "下葱段炒香后倒入调好的生抽白糖汁煮至微稠。", "timerSeconds": 30 },
      { "title": "合炒撒花生米", "heat": "猛火颠勺", "action": "倒回鸡丁与花生米快炒 15 秒保持酥脆出锅。", "timerSeconds": 0 }
    ]
  },
  {
    "guideKey": "tomato_beef",
    "name": "番茄炖牛腩",
    "aliases": ["西红柿炖牛肉", "番茄牛肉汤", "红烩牛腩"],
    "image": "",
    "cookMinutes": 45,
    "difficulty": 2,
    "difficultyLabel": "适中",
    "flavorTags": ["酸甜", "咸鲜", "暖胃"],
    "tasteVector": { "savory": 85, "spicy": 25, "sweetSour": 82, "light": 65, "wokAroma": 45 },
    "ingredients": [
      { "id": "custom_beef", "name": "牛腩", "grams": 450, "isMain": true },
      { "id": "tomato", "name": "番茄", "grams": 350, "isMain": true },
      { "id": "ginger", "name": "生姜", "grams": 15, "isMain": false },
      { "id": "cooking_wine", "name": "料酒", "grams": 20, "isMain": false },
      { "id": "salt", "name": "食盐", "grams": 5, "isMain": false }
    ],
    "steps": [
      { "title": "牛腩冷水焯去血沫", "heat": "大火焯水", "action": "牛腩切块冷水下姜片和料酒，煮开撇去浮沫温水洗净。", "timerSeconds": 240 },
      { "title": "炒出浓郁番茄沙", "heat": "中火煸炒", "action": "番茄切块下少油炒至出红汁浓沙。", "timerSeconds": 150 },
      { "title": "小火慢炖软烂", "heat": "小火慢炖", "action": "放牛腩加热水没过食材，盖盖小火慢炖至酥烂。", "timerSeconds": 1800 },
      { "title": "加盐调味收汤", "heat": "中火收味", "action": "出锅前按口味加盐再煮 3 分钟即可。", "timerSeconds": 0 }
    ]
  }
];
