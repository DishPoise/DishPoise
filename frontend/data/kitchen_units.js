/* 厨房食材密度与实物量具换算基准表 */
/* 用于把食谱中的克数直观模拟为家庭常见量具（调料勺/汤匙/手掌/个） */

var KITCHEN_UNIT_STANDARDS = {
  teaspoonMl: 5,
  tablespoonMl: 15,
  bowlMl: 250
};

var INGREDIENT_MEASURE_RULES = {
  "salt": {
    "utensilType": "teaspoon",
    "unitName": "调料平勺",
    "gramsPerUnit": 5,
    "referenceNote": "约 5ml 限盐小勺"
  },
  "sugar": {
    "utensilType": "teaspoon",
    "unitName": "调料平勺",
    "gramsPerUnit": 4.5,
    "referenceNote": "约 5ml 小勺"
  },
  "soy_sauce": {
    "utensilType": "tablespoon",
    "unitName": "白瓷汤匙",
    "gramsPerUnit": 15,
    "referenceNote": "约 15ml 家用喝汤勺"
  },
  "cooking_oil": {
    "utensilType": "tablespoon",
    "unitName": "白瓷汤匙",
    "gramsPerUnit": 14,
    "referenceNote": "约 15ml 汤匙"
  },
  "cooking_wine": {
    "utensilType": "tablespoon",
    "unitName": "白瓷汤匙",
    "gramsPerUnit": 15,
    "referenceNote": "约 15ml 汤匙"
  },
  "starch": {
    "utensilType": "teaspoon",
    "unitName": "调料平勺",
    "gramsPerUnit": 3,
    "referenceNote": "松散未压实小勺"
  },
  "tomato": {
    "utensilType": "piece",
    "unitName": "个中等番茄",
    "gramsPerUnit": 150,
    "referenceNote": "约拳头大小"
  },
  "egg": {
    "utensilType": "piece",
    "unitName": "枚鸡蛋",
    "gramsPerUnit": 55,
    "referenceNote": "带壳普通尺寸"
  },
  "broccoli": {
    "utensilType": "fist",
    "unitName": "捧花朵",
    "gramsPerUnit": 150,
    "referenceNote": "约成人单拳体积"
  },
  "shrimp": {
    "utensilType": "palm",
    "unitName": "捧虾仁",
    "gramsPerUnit": 80,
    "referenceNote": "约 6-8 只中号虾仁"
  },
  "sea_bass": {
    "utensilType": "fish",
    "unitName": "条净鲈鱼",
    "gramsPerUnit": 500,
    "referenceNote": "约一斤鲜活整鱼"
  },
  "pork_loin": {
    "utensilType": "palm",
    "unitName": "掌心肉块",
    "gramsPerUnit": 120,
    "referenceNote": "约成人掌心大小与厚度"
  },
  "green_pepper": {
    "utensilType": "piece",
    "unitName": "根青椒",
    "gramsPerUnit": 60,
    "referenceNote": "中等薄皮青椒"
  },
  "garlic": {
    "utensilType": "clove",
    "unitName": "瓣大蒜",
    "gramsPerUnit": 5,
    "referenceNote": "去皮蒜瓣"
  },
  "scallion": {
    "utensilType": "stalk",
    "unitName": "根小葱",
    "gramsPerUnit": 12,
    "referenceNote": "带葱白小葱"
  },
  "ginger": {
    "utensilType": "slice",
    "unitName": "片生姜",
    "gramsPerUnit": 4,
    "referenceNote": "约硬币厚切片"
  },
  "pork_lean": {
    "utensilType": "palm",
    "unitName": "掌心瘦肉",
    "gramsPerUnit": 120,
    "referenceNote": "约成人掌心大小"
  },
  "pork_fat_lean": {
    "utensilType": "palm",
    "unitName": "掌心肉块",
    "gramsPerUnit": 120,
    "referenceNote": "约成人掌心大小"
  },
  "pork_belly": {
    "utensilType": "palm",
    "unitName": "条五花肉",
    "gramsPerUnit": 150,
    "referenceNote": "约一指半宽长条"
  },
  "pork_ribs": {
    "utensilType": "palm",
    "unitName": "捧排骨",
    "gramsPerUnit": 200,
    "referenceNote": "约 5-6 小块肋排"
  },
  "beef": {
    "utensilType": "palm",
    "unitName": "掌心牛肉",
    "gramsPerUnit": 120,
    "referenceNote": "约成人掌心厚度肉块"
  },
  "beef_tenderloin": {
    "utensilType": "palm",
    "unitName": "掌心牛柳",
    "gramsPerUnit": 120,
    "referenceNote": "约成人掌心大小"
  },
  "beef_brisket": {
    "utensilType": "palm",
    "unitName": "捧牛腩块",
    "gramsPerUnit": 150,
    "referenceNote": "约 5-6 块切块牛腩"
  },
  "lamb": {
    "utensilType": "palm",
    "unitName": "掌心羊肉",
    "gramsPerUnit": 120,
    "referenceNote": "约成人掌心大小"
  },
  "chicken": {
    "utensilType": "palm",
    "unitName": "捧鸡肉块",
    "gramsPerUnit": 150,
    "referenceNote": "约一盘小份鸡块"
  },
  "chicken_breast": {
    "utensilType": "palm",
    "unitName": "块鸡胸肉",
    "gramsPerUnit": 180,
    "referenceNote": "约半块整鸡胸"
  },
  "chicken_leg": {
    "utensilType": "palm",
    "unitName": "只鸡腿",
    "gramsPerUnit": 160,
    "referenceNote": "约一只中等琵琶腿"
  },
  "chicken_wing": {
    "utensilType": "palm",
    "unitName": "对鸡翅",
    "gramsPerUnit": 80,
    "referenceNote": "约 2 个鸡中翅"
  },
  "duck": {
    "utensilType": "palm",
    "unitName": "捧鸭肉",
    "gramsPerUnit": 180,
    "referenceNote": "约一盘小份切块"
  },
  "grass_carp": {
    "utensilType": "fish",
    "unitName": "块鱼肉",
    "gramsPerUnit": 250,
    "referenceNote": "约半斤切块鱼肉"
  },
  "crucian_carp": {
    "utensilType": "fish",
    "unitName": "条鲫鱼",
    "gramsPerUnit": 350,
    "referenceNote": "约中等鲜活鲫鱼"
  },
  "salmon": {
    "utensilType": "fish",
    "unitName": "块三文鱼",
    "gramsPerUnit": 150,
    "referenceNote": "约一掌大小鱼排"
  },
  "prawn": {
    "utensilType": "palm",
    "unitName": "捧鲜虾",
    "gramsPerUnit": 120,
    "referenceNote": "约 5-7 只带壳大虾"
  },
  "tofu": {
    "utensilType": "palm",
    "unitName": "块豆腐",
    "gramsPerUnit": 200,
    "referenceNote": "约市售小半盒嫩豆腐"
  },
  "firm_tofu": {
    "utensilType": "palm",
    "unitName": "块老豆腐",
    "gramsPerUnit": 250,
    "referenceNote": "约半块北豆腐"
  },
  "silken_tofu": {
    "utensilType": "palm",
    "unitName": "盒内酯豆腐",
    "gramsPerUnit": 300,
    "referenceNote": "约一盒常见盒装"
  },
  "dried_tofu": {
    "utensilType": "palm",
    "unitName": "片豆干",
    "gramsPerUnit": 45,
    "referenceNote": "约一片五香豆干"
  },
  "potato": {
    "utensilType": "piece",
    "unitName": "个中等土豆",
    "gramsPerUnit": 180,
    "referenceNote": "约单手可握大小"
  },
  "carrot": {
    "utensilType": "piece",
    "unitName": "根胡萝卜",
    "gramsPerUnit": 150,
    "referenceNote": "中等大小整根"
  },
  "eggplant": {
    "utensilType": "piece",
    "unitName": "根长茄子",
    "gramsPerUnit": 180,
    "referenceNote": "约一根紫皮长茄"
  },
  "cucumber": {
    "utensilType": "piece",
    "unitName": "根黄瓜",
    "gramsPerUnit": 160,
    "referenceNote": "约一根普通鲜黄瓜"
  },
  "white_radish": {
    "utensilType": "piece",
    "unitName": "段白萝卜",
    "gramsPerUnit": 200,
    "referenceNote": "约手腕长一段"
  },
  "onion": {
    "utensilType": "piece",
    "unitName": "个洋葱",
    "gramsPerUnit": 180,
    "referenceNote": "中等大小圆洋葱"
  },
  "napa_cabbage": {
    "utensilType": "fist",
    "unitName": "捧白菜帮叶",
    "gramsPerUnit": 150,
    "referenceNote": "约 4-5 片白菜叶"
  },
  "cabbage": {
    "utensilType": "fist",
    "unitName": "捧包菜叶",
    "gramsPerUnit": 150,
    "referenceNote": "约半颗小包菜"
  },
  "spinach": {
    "utensilType": "fist",
    "unitName": "把菠菜",
    "gramsPerUnit": 120,
    "referenceNote": "约一手握紧一小把"
  },
  "lettuce": {
    "utensilType": "fist",
    "unitName": "捧生菜",
    "gramsPerUnit": 100,
    "referenceNote": "约 5-6 片生菜叶"
  },
  "celery": {
    "utensilType": "stalk",
    "unitName": "根芹菜",
    "gramsPerUnit": 50,
    "referenceNote": "带叶整根芹菜"
  },
  "chives": {
    "utensilType": "fist",
    "unitName": "小把韭菜",
    "gramsPerUnit": 100,
    "referenceNote": "约一手可握一扎"
  },
  "shiitake": {
    "utensilType": "piece",
    "unitName": "朵香菇",
    "gramsPerUnit": 20,
    "referenceNote": "中等鲜香菇一朵"
  },
  "enoki": {
    "utensilType": "fist",
    "unitName": "小把金针菇",
    "gramsPerUnit": 100,
    "referenceNote": "约半包家用装"
  },
  "wood_ear": {
    "utensilType": "fist",
    "unitName": "把泡发木耳",
    "gramsPerUnit": 60,
    "referenceNote": "干木耳约 10g 泡发"
  },
  "chili": {
    "utensilType": "piece",
    "unitName": "个红辣椒",
    "gramsPerUnit": 12,
    "referenceNote": "中等小米椒或线椒"
  },
  "dried_chili": {
    "utensilType": "piece",
    "unitName": "个干辣椒",
    "gramsPerUnit": 2,
    "referenceNote": "整根干红辣椒"
  },
  "welsh_onion": {
    "utensilType": "stalk",
    "unitName": "段大葱",
    "gramsPerUnit": 25,
    "referenceNote": "约一指长葱白段"
  },
  "cilantro": {
    "utensilType": "stalk",
    "unitName": "棵香菜",
    "gramsPerUnit": 15,
    "referenceNote": "带根整棵小香菜"
  },
  "rice": {
    "utensilType": "fist",
    "unitName": "半碗生米",
    "gramsPerUnit": 100,
    "referenceNote": "约可煮出一碗米饭"
  },
  "flour": {
    "utensilType": "fist",
    "unitName": "小碗面粉",
    "gramsPerUnit": 120,
    "referenceNote": "约家用饭碗半碗"
  },
  "noodles": {
    "utensilType": "fist",
    "unitName": "把干面条",
    "gramsPerUnit": 100,
    "referenceNote": "约单人食量一把"
  },
  "milk": {
    "utensilType": "tablespoon",
    "unitName": "勺牛奶",
    "gramsPerUnit": 15,
    "referenceNote": "约 15ml 白瓷汤匙"
  },
  "vinegar": {
    "utensilType": "tablespoon",
    "unitName": "白瓷汤匙",
    "gramsPerUnit": 15,
    "referenceNote": "约 15ml 汤匙"
  },
  "dark_soy": {
    "utensilType": "tablespoon",
    "unitName": "白瓷汤匙",
    "gramsPerUnit": 15,
    "referenceNote": "约 15ml 汤匙"
  },
  "oyster_sauce": {
    "utensilType": "tablespoon",
    "unitName": "白瓷汤匙",
    "gramsPerUnit": 16,
    "referenceNote": "约 15ml 浓稠蚝油"
  },
  "doubanjiang": {
    "utensilType": "tablespoon",
    "unitName": "白瓷汤匙",
    "gramsPerUnit": 18,
    "referenceNote": "约一平汤匙豆瓣酱"
  },
  "sesame_oil": {
    "utensilType": "teaspoon",
    "unitName": "调料小勺",
    "gramsPerUnit": 5,
    "referenceNote": "约 5ml 小勺"
  },
  "rapeseed_oil": {
    "utensilType": "tablespoon",
    "unitName": "白瓷汤匙",
    "gramsPerUnit": 14,
    "referenceNote": "约 15ml 汤匙"
  },
  "olive_oil": {
    "utensilType": "tablespoon",
    "unitName": "白瓷汤匙",
    "gramsPerUnit": 14,
    "referenceNote": "约 15ml 汤匙"
  },
  "lard": {
    "utensilType": "tablespoon",
    "unitName": "白瓷汤匙",
    "gramsPerUnit": 14,
    "referenceNote": "约一勺凝固猪油"
  },
  "rock_sugar": {
    "utensilType": "teaspoon",
    "unitName": "小块冰糖",
    "gramsPerUnit": 6,
    "referenceNote": "约拇指甲大小冰糖"
  }
};
