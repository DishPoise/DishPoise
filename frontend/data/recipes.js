/* 精选结构化中餐食谱样本库（基准份量为 2 人份） */
/* 每道菜均包含：精确克重食材、五维风味向量、以及支持倒计时触发的步骤状态机 */

var BASE_SERVINGS_DEFAULT = 2;

var RECIPES_DATA = [
  {
    "id": "steamed_bass",
    "name": "清蒸鲈鱼【葱油版】",
    "aliases": ["葱油清蒸鲈鱼"],
    "image": "assets/images/steamed_bass.jpg",
    "cookMinutes": 22,
    "difficulty": 2,
    "difficultyLabel": "适中",
    "flavorTags": ["咸鲜", "高蛋白", "嫩滑"],
    "tasteVector": {"savory": 90, "spicy": 15, "sweetSour": 20, "light": 88, "wokAroma": 45},
    "ingredients": [
      {"id": "sea_bass", "name": "鲜鲈鱼", "grams": 500, "isMain": true},
      {"id": "ginger", "name": "生姜", "grams": 16, "isMain": false},
      {"id": "scallion", "name": "小葱", "grams": 24, "isMain": false},
      {"id": "soy_sauce", "name": "蒸鱼豉油/生抽", "grams": 30, "isMain": false},
      {"id": "cooking_wine", "name": "料酒", "grams": 15, "isMain": false},
      {"id": "cooking_oil", "name": "食用油", "grams": 20, "isMain": false},
      {"id": "salt", "name": "食盐", "grams": 3, "isMain": false}
    ],
    "steps": [
      {"title": "改刀腌制去腥", "heat": "常温备料", "action": "鲜鲈鱼 500 克去鳞去内脏后擦干，两面各斜切三刀，抹匀食盐 3 克和料酒 15 克。生姜 8 克切片塞进鱼腹。", "timerSeconds": 0, "confirmLabel": "已完成备料", "parallelTip": "", "addGrams": {"ginger": 8, "salt": 3, "cooking_wine": 15, "sea_bass": 500}},
      {"title": "沸水上汽蒸鱼", "heat": "大火足汽", "action": "锅里的水烧开，蒸汽上来后放入鱼盘。盖紧锅盖，大火蒸 8 分钟。", "timerSeconds": 480, "confirmLabel": "已放鱼盘 · 蒸 8:00", "parallelTip": "把小葱和剩下的姜切成细丝，沥干水分", "addGrams": {}},
      {"title": "关火虚蒸焖熟", "heat": "关火焖制", "action": "关火，盖着锅盖用余温再焖 2 分钟。测鱼身最厚处，中心到 63℃ 再取出；温度不足就继续蒸。", "timerSeconds": 120, "confirmLabel": "已关火 · 焖 2:00", "parallelTip": "准备蒸鱼豉油和食用油", "addGrams": {}},
      {"title": "倒汁泼油出锅", "heat": "热油激香", "action": "倒掉盘底的水，取走姜片。铺上切丝的小葱 24 克和生姜 8 克，沿盘边淋蒸鱼豉油/生抽 30 克。另锅烧热食用油 20 克，缓缓浇在沥干的葱姜丝上。", "timerSeconds": 0, "confirmLabel": "完成出锅 · 去自评", "parallelTip": "", "addGrams": {"ginger": 8, "scallion": 24, "soy_sauce": 30, "cooking_oil": 20}}
    ]
  },
  {
    "id": "tomato_egg",
    "name": "番茄炒蛋【鲜汁版】",
    "aliases": ["鲜汁番茄炒蛋", "番茄炒鸡蛋", "番茄鸡蛋", "西红柿炒鸡蛋"],
    "image": "assets/images/tomato_egg.jpg",
    "cookMinutes": 10,
    "difficulty": 1,
    "difficultyLabel": "新手",
    "flavorTags": ["酸甜", "下饭", "快手"],
    "tasteVector": {"savory": 68, "spicy": 5, "sweetSour": 92, "light": 62, "wokAroma": 58},
    "ingredients": [
      {"id": "tomato", "name": "番茄", "grams": 300, "isMain": true},
      {"id": "egg", "name": "鲜鸡蛋", "grams": 165, "isMain": true},
      {"id": "scallion", "name": "小葱", "grams": 12, "isMain": false},
      {"id": "cooking_oil", "name": "食用油", "grams": 20, "isMain": false},
      {"id": "salt", "name": "食盐", "grams": 4, "isMain": false},
      {"id": "sugar", "name": "白糖", "grams": 5, "isMain": false}
    ],
    "steps": [
      {"title": "打蛋先放盐", "heat": "常温备料", "action": "番茄去蒂切块，小葱切成葱花。鲜鸡蛋 165 克按去壳重计，先放食盐 1 克，再打到蛋清蛋黄混匀。余下的盐留给番茄。", "timerSeconds": 0, "confirmLabel": "已备好蛋液", "parallelTip": "", "addGrams": {"salt": 1, "egg": 165}},
      {"title": "热油炒蛋", "heat": "中大火", "action": "热锅倒入食用油 15 克，油能轻松铺开时下蛋液，开始计时。底部刚凝固就往中间推，约45秒炒成大块，先盛出。", "timerSeconds": 45, "confirmLabel": "已下蛋液 · 计时 0:45", "parallelTip": "准备盛蛋盘，避免炒老", "addGrams": {"cooking_oil": 15}},
      {"title": "番茄出汁加盐糖", "heat": "中火翻炒", "action": "锅里补食用油 5 克，番茄 300 克下锅后开始计时。边缘变软、刚冒红汁时加剩下的食盐 3 克和白糖 5 克，轻压翻炒，约 2 分钟炒到汁浓。", "timerSeconds": 120, "confirmLabel": "已下番茄 · 计时 2:00", "parallelTip": "把炒好的鸡蛋放在手边", "addGrams": {"cooking_oil": 5, "salt": 3, "sugar": 5, "tomato": 300}},
      {"title": "关火撒葱花", "heat": "大火收汁", "action": "倒回鸡蛋，翻到蛋块裹满番茄汁、蛋液完全凝固。关火后撒切好的小葱 12 克，装盘。盐已经放齐了。", "timerSeconds": 0, "confirmLabel": "完成出锅 · 去自评", "parallelTip": "", "addGrams": {"scallion": 12}}
    ]
  },
  {
    "id": "garlic_broccoli",
    "name": "蒜蓉虾仁西蓝花",
    "aliases": ["西兰花炒虾仁", "虾仁炒西蓝花"],
    "image": "assets/images/garlic_broccoli.jpg",
    "cookMinutes": 12,
    "difficulty": 1,
    "difficultyLabel": "新手",
    "flavorTags": ["清淡", "低卡", "脆嫩"],
    "tasteVector": {"savory": 75, "spicy": 10, "sweetSour": 15, "light": 94, "wokAroma": 52},
    "ingredients": [
      {"id": "broccoli", "name": "西蓝花", "grams": 300, "isMain": true},
      {"id": "shrimp", "name": "青虾仁", "grams": 160, "isMain": true},
      {"id": "garlic", "name": "紫皮蒜", "grams": 20, "isMain": false},
      {"id": "cooking_oil", "name": "食用油", "grams": 14, "isMain": false},
      {"id": "soy_sauce", "name": "生抽", "grams": 10, "isMain": false},
      {"id": "salt", "name": "食盐", "grams": 3, "isMain": false}
    ],
    "steps": [
      {"title": "分朵洗净拍蒜", "heat": "常温备料", "action": "西蓝花 300 克洗净切小朵，蒜拍碎切末。青虾仁 160 克去虾线，擦干后拌入食盐 1 克。", "timerSeconds": 0, "confirmLabel": "已切好食材", "parallelTip": "", "addGrams": {"salt": 1, "broccoli": 300, "shrimp": 160}},
      {"title": "沸水焯烫西蓝花", "heat": "大火焯水", "action": "水沸后加食盐 2 克，下西蓝花焯约 90 秒。花梗能用筷子扎透时捞出沥干。", "timerSeconds": 90, "confirmLabel": "已下西蓝花 · 焯 1:30", "parallelTip": "把蒜末和生抽分别放在手边", "addGrams": {"salt": 2}},
      {"title": "煎香虾仁爆蒜蓉", "heat": "中大火", "action": "热锅倒食用油 14 克，摊开虾仁煎一面，翻面后下切末的紫皮蒜 20 克，炒出蒜香。", "timerSeconds": 75, "confirmLabel": "已下虾仁 · 计时 1:15", "parallelTip": "沥干焯好的西蓝花", "addGrams": {"cooking_oil": 14, "garlic": 20}},
      {"title": "合炒调味出锅", "heat": "大火快炒", "action": "倒入沥干的西蓝花，沿锅边淋入生抽 10 克，翻炒均匀。虾仁中心呈白色且不透明时装盘。", "timerSeconds": 0, "confirmLabel": "完成出锅 · 去自评", "parallelTip": "", "addGrams": {"soy_sauce": 10}}
    ]
  },
  {
    "id": "spicy_pork",
    "name": "锅气青椒肉丝",
    "aliases": ["青椒炒肉", "青椒炒肉丝"],
    "image": "assets/images/covers/cover_dish_pork_strips.webp",
    "cookMinutes": 14,
    "difficulty": 2,
    "difficultyLabel": "适中",
    "flavorTags": ["香辣", "锅气", "下饭"],
    "tasteVector": {"savory": 86, "spicy": 82, "sweetSour": 18, "light": 32, "wokAroma": 95},
    "ingredients": [
      {"id": "pork_loin", "name": "猪里脊", "grams": 220, "isMain": true},
      {"id": "green_pepper", "name": "青椒", "grams": 180, "isMain": true},
      {"id": "garlic", "name": "紫皮蒜", "grams": 15, "isMain": false},
      {"id": "soy_sauce", "name": "生抽", "grams": 22, "isMain": false},
      {"id": "starch", "name": "玉米淀粉", "grams": 6, "isMain": false},
      {"id": "cooking_oil", "name": "食用油", "grams": 24, "isMain": false},
      {"id": "salt", "name": "食盐", "grams": 3, "isMain": false}
    ],
    "steps": [
      {"title": "切丝上浆锁水", "heat": "常温腌制", "action": "青椒 180 克去籽切丝，蒜切片。猪里脊 220 克逆纹切细丝，先拌生抽 11 克，再加玉米淀粉 6 克抓匀，静置 3 分钟。", "timerSeconds": 180, "confirmLabel": "已抓匀肉丝 · 腌制 3:00", "parallelTip": "把剩下的一半生抽单独留好", "addGrams": {"soy_sauce": 11, "starch": 6, "pork_loin": 220, "green_pepper": 180}},
      {"title": "热锅滑散肉丝", "heat": "猛火滑炒", "action": "热锅下食用油 16 克，摊开肉丝迅速划散，变色后盛出待回锅。", "timerSeconds": 60, "confirmLabel": "已下肉丝 · 计时 1:00", "parallelTip": "备好剩余生抽待合炒", "addGrams": {"cooking_oil": 16}},
      {"title": "干煸青椒出虎皮", "heat": "大火煸香", "action": "锅里倒入食用油 8 克，先煸青椒丝。青椒边缘起皱后放切片的紫皮蒜 15 克和食盐 3 克，炒出蒜香。", "timerSeconds": 60, "confirmLabel": "已下青椒 · 计时 1:00", "parallelTip": "保持大火不要加水", "addGrams": {"cooking_oil": 8, "garlic": 15, "salt": 3}},
      {"title": "合炒激锅气出盘", "heat": "猛火快颠", "action": "倒回肉丝，沿锅边淋入剩下的生抽 11 克，翻炒至肉丝熟透、锅底汁水收干后装盘。", "timerSeconds": 0, "confirmLabel": "完成出锅 · 去自评", "parallelTip": "", "addGrams": {"soy_sauce": 11}}
    ]
  }
];

/* 旧编辑器生成的两步番茄炒蛋沿用原来的三克盐，第二步从番茄入锅开始计时 */
var TWO_STEP_TOMATO = [
  {
    title: "打蛋时先放盐",
    heat: "备料",
    action: "番茄去蒂切小块。鸡蛋磕进碗里，先加食盐 1 克，打到蛋清和蛋黄混匀。剩下的盐留给番茄。",
    timerSeconds: 0,
    confirmLabel: "蛋液已打匀",
    addGrams: { salt: 1 },
    clips: ["tomato", "whisk"]
  },
  {
    title: "番茄出汁时再放盐",
    heat: "中火",
    action: "锅热后倒入食用油 15 克。油热下蛋液，轻推成块后盛出。用底油炒番茄，从番茄下锅开始计时。番茄变软、刚冒红汁时，撒入剩下的食盐 2 克。炒约90秒，倒回鸡蛋，翻到蛋液完全凝固、裹满汁就出锅。",
    timerSeconds: 90,
    confirmLabel: "番茄已下锅 · 计时 1:30",
    addGrams: { cooking_oil: 15, salt: 2 },
    clips: ["egg", "soften", "season", "tomato_egg"]
  }
];

/* 首页和搜谱共用的家常菜谱，基准份量为两人份 */
var AI_EXTENDED_RECIPE_KB = [
  {
    "guideKey": "sour_potato",
    "name": "酸辣土豆丝",
    "aliases": ["醋溜土豆丝"],
    "image": "",
    "cookMinutes": 10,
    "difficulty": 1,
    "difficultyLabel": "新手",
    "flavorTags": ["酸辣", "爽脆", "快手"],
    "tasteVector": {"savory": 72, "spicy": 68, "sweetSour": 76, "light": 58, "wokAroma": 85},
    "ingredients": [
      {"id": "potato", "name": "土豆", "grams": 350, "isMain": true},
      {"id": "green_pepper", "name": "青椒", "grams": 80, "isMain": true},
      {"id": "garlic", "name": "紫皮蒜", "grams": 12, "isMain": false},
      {"id": "cooking_oil", "name": "食用油", "grams": 20, "isMain": false},
      {"id": "salt", "name": "食盐", "grams": 4, "isMain": false},
      {"id": "vinegar", "name": "陈醋", "grams": 20, "isMain": false},
      {"id": "dried_chili", "name": "干辣椒", "grams": 3, "isMain": false}
    ],
    "steps": [
      {"title": "切丝洗淀粉", "heat": "常温备料", "action": "土豆 350 克去皮切细丝，清水淘洗两遍沥干。青椒 80 克去籽切丝，蒜切末，干辣椒剪段。", "timerSeconds": 0, "addGrams": {"potato": 350, "green_pepper": 80}},
      {"title": "炒香蒜末和辣椒", "heat": "中小火", "action": "锅热倒食用油 20 克，下切末的紫皮蒜 12 克和剪段的干辣椒 3 克，炒出香味。", "timerSeconds": 20, "addGrams": {"cooking_oil": 20, "garlic": 12, "dried_chili": 3}},
      {"title": "炒土豆和青椒丝", "heat": "大火", "action": "下土豆丝快速翻炒，边缘变透时加青椒丝和食盐 4 克，炒到土豆丝断生。", "timerSeconds": 90, "addGrams": {"salt": 4}},
      {"title": "淋醋出锅", "heat": "大火", "action": "沿锅边淋入陈醋 20 克，迅速翻匀，闻到醋香就盛出。", "timerSeconds": 0, "addGrams": {"vinegar": 20}}
    ],
    "id": "sour_potato",
    "category": "素菜"
  },
  {
    "guideKey": "cola_wings",
    "name": "可乐鸡翅",
    "aliases": ["可乐焖鸡翅"],
    "image": "",
    "cookMinutes": 32,
    "difficulty": 1,
    "difficultyLabel": "新手",
    "flavorTags": ["咸鲜", "微甜", "下饭"],
    "tasteVector": {"savory": 80, "spicy": 25, "sweetSour": 75, "light": 42, "wokAroma": 70},
    "ingredients": [
      {"id": "chicken_wing", "name": "鸡中翅", "grams": 400, "isMain": true},
      {"id": "custom_cola", "name": "可乐", "grams": 250, "isMain": true},
      {"id": "ginger", "name": "生姜", "grams": 15, "isMain": false},
      {"id": "soy_sauce", "name": "生抽", "grams": 20, "isMain": false},
      {"id": "cooking_wine", "name": "料酒", "grams": 15, "isMain": false},
      {"id": "cooking_oil", "name": "食用油", "grams": 12, "isMain": false}
    ],
    "steps": [
      {"title": "焯鸡翅", "heat": "大火", "action": "生姜 15 克切片。鸡中翅 400 克冷水下锅，加姜片和料酒 15 克，煮开撇沫，捞出沥干并吸干表面水分。", "timerSeconds": 0, "addGrams": {"ginger": 15, "cooking_wine": 15, "chicken_wing": 400}},
      {"title": "煎鸡翅", "heat": "中小火", "action": "锅中加食用油 12 克，鸡翅平铺，约 5 分钟煎至两面金黄，中途翻面。", "timerSeconds": 300, "addGrams": {"cooking_oil": 12}},
      {"title": "加可乐和生抽", "heat": "中小火", "action": "倒入可乐 250 克和生抽 20 克，液面到鸡翅大半高，量少可补热水。煮开后盖盖焖 15 分钟，中途翻面。", "timerSeconds": 900, "addGrams": {"custom_cola": 250, "soy_sauce": 20}},
      {"title": "收汁", "heat": "中火", "action": "测鸡翅最厚处，温度计避开骨头。中心到 74℃ 再开盖收汁；温度不足就继续焖。翻动到酱汁裹住鸡翅。", "timerSeconds": 0, "addGrams": {}}
    ],
    "id": "cola_wings",
    "category": "荤菜"
  },
  {
    "guideKey": "fish_fragrant_eggplant",
    "name": "鱼香茄子",
    "aliases": ["鱼香茄条"],
    "image": "",
    "cookMinutes": 18,
    "difficulty": 2,
    "difficultyLabel": "适中",
    "flavorTags": ["酸甜", "下饭", "微辣"],
    "tasteVector": {"savory": 82, "spicy": 55, "sweetSour": 80, "light": 35, "wokAroma": 82},
    "ingredients": [
      {"id": "eggplant", "name": "长茄子", "grams": 400, "isMain": true},
      {"id": "pork_loin", "name": "猪里脊", "grams": 100, "isMain": true},
      {"id": "garlic", "name": "紫皮蒜", "grams": 20, "isMain": false},
      {"id": "soy_sauce", "name": "生抽", "grams": 20, "isMain": false},
      {"id": "sugar", "name": "白糖", "grams": 10, "isMain": false},
      {"id": "cooking_oil", "name": "食用油", "grams": 26, "isMain": false},
      {"id": "salt", "name": "食盐", "grams": 2, "isMain": false},
      {"id": "water", "name": "调汁清水", "grams": 30, "isMain": false},
      {"id": "vinegar", "name": "香醋", "grams": 16, "isMain": false},
      {"id": "doubanjiang", "name": "豆瓣酱", "grams": 12, "isMain": false},
      {"id": "scallion", "name": "小葱", "grams": 10, "isMain": false},
      {"id": "ginger", "name": "生姜", "grams": 8, "isMain": false}
    ],
    "steps": [
      {"title": "茄子拌盐", "heat": "常温备料", "action": "长茄子 400 克切条，加食盐 2 克抓匀，静置 5 分钟后挤去水分。猪里脊 100 克剁成肉末，另用干净刀板把葱姜蒜切末。", "timerSeconds": 300, "addGrams": {"salt": 2, "eggplant": 400, "pork_loin": 100}},
      {"title": "调鱼香汁", "heat": "常温备料", "action": "把生抽 20 克、白糖 10 克、香醋 16 克和调汁清水 30 克搅匀，搅到糖化开。", "timerSeconds": 0, "addGrams": {"soy_sauce": 20, "sugar": 10, "vinegar": 16, "water": 30}, "sauce": "鱼香汁"},
      {"title": "煎软茄条", "heat": "中火", "action": "锅热后加食用油 18 克，下茄条翻煎约 5 分钟，软下来且边缘微黄时盛出。", "timerSeconds": 300, "addGrams": {"cooking_oil": 18}},
      {"title": "炒香肉末", "heat": "中火", "action": "倒入食用油 8 克，下肉末炒散，肉末熟透后下豆瓣酱 12 克炒出红油，放切末的生姜 8 克和紫皮蒜 20 克炒香，共约 4 分钟。", "timerSeconds": 240, "addGrams": {"cooking_oil": 8, "doubanjiang": 12, "ginger": 8, "garlic": 20}},
      {"title": "回锅收汁", "heat": "中大火", "action": "茄条回锅，淋上调好的鱼香汁，翻到汤汁裹住茄条，关火撒切碎的小葱 10 克。", "timerSeconds": 0, "addGrams": {"scallion": 10}}
    ],
    "id": "fish_fragrant_eggplant",
    "category": "川菜"
  },
  {
    "guideKey": "mapo_tofu",
    "name": "麻婆豆腐",
    "aliases": ["麻辣豆腐"],
    "image": "",
    "cookMinutes": 14,
    "difficulty": 1,
    "difficultyLabel": "新手",
    "flavorTags": ["香辣", "下饭", "嫩滑"],
    "tasteVector": {"savory": 88, "spicy": 90, "sweetSour": 25, "light": 38, "wokAroma": 80},
    "ingredients": [
      {"id": "soft_tofu", "name": "嫩豆腐", "grams": 350, "isMain": true},
      {"id": "pork_loin", "name": "猪里脊", "grams": 80, "isMain": true},
      {"id": "garlic", "name": "紫皮蒜", "grams": 14, "isMain": false},
      {"id": "starch", "name": "玉米淀粉", "grams": 8, "isMain": false},
      {"id": "cooking_oil", "name": "食用油", "grams": 20, "isMain": false},
      {"id": "salt", "name": "食盐", "grams": 3, "isMain": false},
      {"id": "water", "name": "清水", "grams": 210, "isMain": false},
      {"id": "doubanjiang", "name": "豆瓣酱", "grams": 18, "isMain": false},
      {"id": "sichuan_pepper", "name": "花椒粉", "grams": 1, "isMain": false},
      {"id": "scallion", "name": "小葱", "grams": 8, "isMain": false}
    ],
    "steps": [
      {"title": "焯豆腐", "heat": "中火", "action": "嫩豆腐 350 克切成约 2 厘米的小块。水开加食盐 3 克，放入豆腐，保持微沸 1 分钟，捞出沥干。", "timerSeconds": 60, "addGrams": {"salt": 3, "soft_tofu": 350}},
      {"title": "切末调芡汁", "heat": "常温备料", "action": "猪里脊 80 克剁成肉末。另用干净刀板切蒜末和葱花。玉米淀粉 8 克加清水 30 克搅匀。", "timerSeconds": 0, "addGrams": {"starch": 8, "water": 30, "pork_loin": 80}},
      {"title": "炒出红油", "heat": "中小火", "action": "锅中加食用油 20 克，放肉末炒散炒熟。把肉拨到一边，加豆瓣酱 18 克炒出红油，再下切末的紫皮蒜 14 克炒香，共约 4 分钟。", "timerSeconds": 240, "addGrams": {"cooking_oil": 20, "doubanjiang": 18, "garlic": 14}},
      {"title": "小火烧豆腐", "heat": "小火", "action": "加清水 180 克烧开，滑入豆腐，让汤汁浸到豆腐的一半。用铲背轻推，小火烧 3 分钟。", "timerSeconds": 180, "addGrams": {"water": 180}},
      {"title": "分次勾芡", "heat": "中火", "action": "重新搅匀水淀粉，分两次淋入，每次轻推到汤汁变稠再加。关火后撒花椒粉 1 克和切碎的小葱 8 克。", "timerSeconds": 0, "addGrams": {"sichuan_pepper": 1, "scallion": 8}}
    ],
    "id": "mapo_tofu",
    "category": "川菜"
  },
  {
    "guideKey": "kung_pao_chicken",
    "name": "宫保鸡丁",
    "aliases": ["宫爆鸡丁"],
    "image": "",
    "cookMinutes": 15,
    "difficulty": 2,
    "difficultyLabel": "适中",
    "flavorTags": ["酸甜", "香辣", "锅气"],
    "tasteVector": {"savory": 84, "spicy": 72, "sweetSour": 78, "light": 44, "wokAroma": 92},
    "ingredients": [
      {"id": "custom_chicken", "name": "鸡腿肉", "grams": 280, "isMain": true},
      {"id": "peanut", "name": "熟花生米", "grams": 50, "isMain": true},
      {"id": "scallion", "name": "小葱", "grams": 30, "isMain": false},
      {"id": "soy_sauce", "name": "生抽", "grams": 18, "isMain": false},
      {"id": "sugar", "name": "白糖", "grams": 10, "isMain": false},
      {"id": "starch", "name": "玉米淀粉", "grams": 8, "isMain": false},
      {"id": "water", "name": "调汁清水", "grams": 15, "isMain": false},
      {"id": "vinegar", "name": "香醋", "grams": 15, "isMain": false},
      {"id": "dried_chili", "name": "干辣椒", "grams": 4, "isMain": false},
      {"id": "sichuan_pepper", "name": "花椒", "grams": 1, "isMain": false},
      {"id": "cooking_oil", "name": "食用油", "grams": 20, "isMain": false}
    ],
    "steps": [
      {"title": "鸡丁上浆", "heat": "常温备料", "action": "鸡腿肉 280 克切成约 1.5 厘米的丁，加生抽 6 克、玉米淀粉 4 克抓匀。静置 2 分钟，另用干净刀板切葱段、剪干辣椒段。", "timerSeconds": 120, "addGrams": {"soy_sauce": 6, "starch": 4, "custom_chicken": 280}},
      {"title": "调糖醋汁", "heat": "常温备料", "action": "把生抽 12 克、玉米淀粉 4 克放入小碗，加白糖 10 克、香醋 15 克和调汁清水 15 克搅匀。", "timerSeconds": 0, "addGrams": {"soy_sauce": 12, "starch": 4, "sugar": 10, "vinegar": 15, "water": 15}, "sauce": "糖醋汁"},
      {"title": "炒香辣椒和花椒", "heat": "中小火", "action": "锅热倒食用油 20 克，放花椒 1 克和剪段的干辣椒 4 克，炒至辣椒颜色稍深、香味出来。", "timerSeconds": 0, "addGrams": {"cooking_oil": 20, "dried_chili": 4, "sichuan_pepper": 1}},
      {"title": "炒鸡丁", "heat": "中大火", "action": "下鸡丁快速划散，翻炒约 5 分钟，确认最大一块鸡丁中心达到 74℃，再下切段的小葱 30 克炒香。", "timerSeconds": 300, "addGrams": {"scallion": 30}},
      {"title": "挂汁加花生", "heat": "大火", "action": "把碗里的糖醋汁再次搅匀，沿锅边倒入，炒到汁裹住鸡丁。关火拌入熟花生米 50 克，马上装盘。", "timerSeconds": 0, "addGrams": {"peanut": 50}}
    ],
    "id": "kung_pao_chicken",
    "category": "川菜"
  },
  {
    "guideKey": "tomato_beef",
    "name": "番茄炖牛腩",
    "aliases": ["西红柿炖牛肉", "番茄牛肉汤"],
    "image": "",
    "cookMinutes": 100,
    "difficulty": 2,
    "difficultyLabel": "适中",
    "flavorTags": ["酸甜", "咸鲜", "暖胃"],
    "tasteVector": {"savory": 85, "spicy": 25, "sweetSour": 82, "light": 65, "wokAroma": 45},
    "ingredients": [
      {"id": "beef_brisket", "name": "牛腩", "grams": 450, "isMain": true},
      {"id": "water", "name": "热水", "grams": 800, "isMain": false},
      {"id": "tomato", "name": "番茄", "grams": 350, "isMain": true},
      {"id": "ginger", "name": "生姜", "grams": 15, "isMain": false},
      {"id": "cooking_wine", "name": "料酒", "grams": 20, "isMain": false},
      {"id": "salt", "name": "食盐", "grams": 5, "isMain": false},
      {"id": "cooking_oil", "name": "食用油", "grams": 12, "isMain": false}
    ],
    "steps": [
      {"title": "牛腩焯水", "heat": "大火", "action": "牛腩 450 克切成约 3 厘米的块。冷水下锅，加切片的生姜 15 克和料酒 20 克，煮开撇净浮沫，捞出沥干。", "timerSeconds": 0, "addGrams": {"ginger": 15, "cooking_wine": 20, "beef_brisket": 450}},
      {"title": "炒番茄", "heat": "中火", "action": "番茄 350 克切块，锅热后加食用油 12 克，放入番茄，边炒边压到出红汁。", "timerSeconds": 150, "addGrams": {"cooking_oil": 12, "tomato": 350}},
      {"title": "炖牛腩", "heat": "小火", "action": "牛腩入锅翻匀，添热水 800 克没过肉。烧开后转小火盖盖炖 75 分钟，中途看水量，水少就补热水。", "timerSeconds": 4500, "addGrams": {"water": 800}},
      {"title": "加盐收汤", "heat": "中火", "action": "筷子能轻松穿透牛腩时再加食盐 5 克，肉还硬就继续小火炖。加盐后开盖煮 3 分钟收汤。", "timerSeconds": 180, "addGrams": {"salt": 5}}
    ],
    "id": "tomato_beef",
    "category": "汤羹"
  }
];
