/* 中国食物成分表常用子集（数值均为每 100g 可食部含量） */
/* 数据来源：《中国食物成分表标准版（第6版）》（含 foodCode 溯源），用于离线精确计算营养素 */

var NUTRITION_PER_100G = {
  "tomato": {
    "name": "番茄",
    "kcal": 15,
    "protein": 0.9,
    "carbs": 3.3,
    "fat": 0.2,
    "foodCode": "043119"
  },
  "egg": {
    "name": "鸡蛋",
    "kcal": 139,
    "protein": 13.1,
    "carbs": 1.5,
    "fat": 8.6,
    "foodCode": "111101x"
  },
  "broccoli": {
    "name": "西蓝花",
    "kcal": 36,
    "protein": 4.1,
    "carbs": 4.3,
    "fat": 0.6,
    "foodCode": "045217"
  },
  "shrimp": {
    "name": "虾仁",
    "kcal": 85,
    "protein": 18.6,
    "carbs": 0.5,
    "fat": 0.8,
    "foodCode": "122112"
  },
  "sea_bass": {
    "name": "鲈鱼",
    "kcal": 105,
    "protein": 18.6,
    "carbs": 0.0,
    "fat": 3.4,
    "foodCode": "121226"
  },
  "pork_loin": {
    "name": "猪里脊",
    "kcal": 155,
    "protein": 20.2,
    "carbs": 0.5,
    "fat": 7.9,
    "foodCode": "081129"
  },
  "green_pepper": {
    "name": "青椒",
    "kcal": 22,
    "protein": 1.0,
    "carbs": 5.4,
    "fat": 0.2,
    "foodCode": "043123"
  },
  "garlic": {
    "name": "大蒜",
    "kcal": 128,
    "protein": 4.5,
    "carbs": 27.6,
    "fat": 0.2,
    "foodCode": "044101"
  },
  "scallion": {
    "name": "小葱",
    "kcal": 27,
    "protein": 1.7,
    "carbs": 5.2,
    "fat": 0.3,
    "foodCode": "044205"
  },
  "ginger": {
    "name": "生姜",
    "kcal": 41,
    "protein": 1.3,
    "carbs": 10.3,
    "fat": 0.6,
    "foodCode": "047301"
  },
  "salt": {
    "name": "食盐",
    "kcal": 0,
    "protein": 0.0,
    "carbs": 0.0,
    "fat": 0.0,
    "foodCode": "builtin"
  },
  "sugar": {
    "name": "白糖",
    "kcal": 400,
    "protein": 0.0,
    "carbs": 99.9,
    "fat": 0.0,
    "foodCode": "builtin"
  },
  "soy_sauce": {
    "name": "生抽",
    "kcal": 63,
    "protein": 5.6,
    "carbs": 10.1,
    "fat": 0.1,
    "foodCode": "builtin"
  },
  "cooking_oil": {
    "name": "食用油",
    "kcal": 899,
    "protein": 0.0,
    "carbs": 0.0,
    "fat": 99.9,
    "foodCode": "192007"
  },
  "starch": {
    "name": "玉米淀粉",
    "kcal": 345,
    "protein": 1.2,
    "carbs": 85.0,
    "fat": 0.1,
    "foodCode": "022103"
  },
  "cooking_wine": {
    "name": "料酒",
    "kcal": 96,
    "protein": 0.5,
    "carbs": 4.0,
    "fat": 0.0,
    "foodCode": "builtin"
  },
  "pork_lean": {
    "name": "瘦猪肉",
    "kcal": 143,
    "protein": 20.3,
    "carbs": 1.5,
    "fat": 6.2,
    "foodCode": "081110"
  },
  "pork_fat_lean": {
    "name": "猪肉",
    "kcal": 331,
    "protein": 15.1,
    "carbs": 0.0,
    "fat": 30.1,
    "foodCode": "081101x"
  },
  "pork_belly": {
    "name": "五花肉",
    "kcal": 349,
    "protein": 7.7,
    "carbs": 0.0,
    "fat": 35.3,
    "foodCode": "081107"
  },
  "pork_ribs": {
    "name": "猪肋排",
    "kcal": 568,
    "protein": 9.3,
    "carbs": 0.0,
    "fat": 59.0,
    "foodCode": "081105"
  },
  "pork_chop": {
    "name": "猪大排",
    "kcal": 264,
    "protein": 18.3,
    "carbs": 1.7,
    "fat": 20.4,
    "foodCode": "081114"
  },
  "pork_trotter": {
    "name": "猪蹄",
    "kcal": 260,
    "protein": 22.6,
    "carbs": 0.0,
    "fat": 18.8,
    "foodCode": "081116"
  },
  "pork_hock": {
    "name": "猪肘",
    "kcal": 287,
    "protein": 17.3,
    "carbs": 2.9,
    "fat": 22.9,
    "foodCode": "081109"
  },
  "pork_intestine": {
    "name": "猪大肠",
    "kcal": 196,
    "protein": 6.9,
    "carbs": 0.0,
    "fat": 18.7,
    "foodCode": "081113"
  },
  "bacon": {
    "name": "培根",
    "kcal": 181,
    "protein": 22.3,
    "carbs": 2.6,
    "fat": 9.0,
    "foodCode": "081304"
  },
  "sausage": {
    "name": "香肠",
    "kcal": 508,
    "protein": 24.1,
    "carbs": 11.2,
    "fat": 40.7,
    "foodCode": "081413"
  },
  "cantonese_sausage": {
    "name": "广式腊肠",
    "kcal": 433,
    "protein": 18.0,
    "carbs": 6.4,
    "fat": 37.3,
    "foodCode": "081407"
  },
  "ham": {
    "name": "火腿",
    "kcal": 322,
    "protein": 37.0,
    "carbs": 0.0,
    "fat": 19.3,
    "foodCode": "081318"
  },
  "ham_sausage": {
    "name": "火腿肠",
    "kcal": 212,
    "protein": 14.0,
    "carbs": 15.6,
    "fat": 10.4,
    "foodCode": "081409"
  },
  "luncheon_meat": {
    "name": "午餐肉",
    "kcal": 229,
    "protein": 9.4,
    "carbs": 12.0,
    "fat": 15.9,
    "foodCode": "081307"
  },
  "beef": {
    "name": "牛肉",
    "kcal": 160,
    "protein": 20.0,
    "carbs": 0.5,
    "fat": 8.7,
    "foodCode": "082101x"
  },
  "beef_lean": {
    "name": "瘦牛肉",
    "kcal": 113,
    "protein": 21.3,
    "carbs": 1.3,
    "fat": 2.5,
    "foodCode": "082108x"
  },
  "beef_tenderloin": {
    "name": "牛里脊",
    "kcal": 107,
    "protein": 22.2,
    "carbs": 2.4,
    "fat": 0.9,
    "foodCode": "082105"
  },
  "beef_shank": {
    "name": "牛腱子",
    "kcal": 98,
    "protein": 20.1,
    "carbs": 2.2,
    "fat": 1.0,
    "foodCode": "082104"
  },
  "beef_brisket": {
    "name": "牛腩",
    "kcal": 332,
    "protein": 17.1,
    "carbs": 0.0,
    "fat": 29.3,
    "foodCode": "082116"
  },
  "lamb": {
    "name": "羊肉",
    "kcal": 139,
    "protein": 18.5,
    "carbs": 1.6,
    "fat": 6.5,
    "foodCode": "083101x"
  },
  "lamb_loin": {
    "name": "羊里脊",
    "kcal": 103,
    "protein": 20.5,
    "carbs": 1.6,
    "fat": 1.6,
    "foodCode": "083105"
  },
  "chicken": {
    "name": "鸡肉",
    "kcal": 145,
    "protein": 20.3,
    "carbs": 0.9,
    "fat": 6.7,
    "foodCode": "091101x"
  },
  "chicken_breast": {
    "name": "鸡胸肉",
    "kcal": 118,
    "protein": 24.6,
    "carbs": 0.6,
    "fat": 1.9,
    "foodCode": "091112"
  },
  "chicken_leg": {
    "name": "鸡腿",
    "kcal": 146,
    "protein": 20.2,
    "carbs": 0.0,
    "fat": 7.2,
    "foodCode": "091113"
  },
  "chicken_wing": {
    "name": "鸡翅",
    "kcal": 202,
    "protein": 19.0,
    "carbs": 5.5,
    "fat": 11.5,
    "foodCode": "091114"
  },
  "chicken_feet": {
    "name": "鸡爪",
    "kcal": 254,
    "protein": 23.9,
    "carbs": 2.7,
    "fat": 16.4,
    "foodCode": "091111"
  },
  "chicken_gizzard": {
    "name": "鸡胗",
    "kcal": 118,
    "protein": 19.2,
    "carbs": 4.0,
    "fat": 2.8,
    "foodCode": "091205"
  },
  "chicken_liver": {
    "name": "鸡肝",
    "kcal": 121,
    "protein": 16.6,
    "carbs": 2.8,
    "fat": 4.8,
    "foodCode": "091201"
  },
  "duck": {
    "name": "鸭肉",
    "kcal": 240,
    "protein": 15.5,
    "carbs": 0.2,
    "fat": 19.7,
    "foodCode": "092101x"
  },
  "duck_breast": {
    "name": "鸭胸肉",
    "kcal": 90,
    "protein": 15.0,
    "carbs": 4.0,
    "fat": 1.5,
    "foodCode": "092104"
  },
  "goose": {
    "name": "鹅肉",
    "kcal": 251,
    "protein": 17.9,
    "carbs": 0.0,
    "fat": 19.9,
    "foodCode": "093101"
  },
  "grass_carp": {
    "name": "草鱼",
    "kcal": 113,
    "protein": 16.6,
    "carbs": 0.0,
    "fat": 5.2,
    "foodCode": "121102"
  },
  "crucian_carp": {
    "name": "鲫鱼",
    "kcal": 108,
    "protein": 17.1,
    "carbs": 3.8,
    "fat": 2.7,
    "foodCode": "121123"
  },
  "carp": {
    "name": "鲤鱼",
    "kcal": 109,
    "protein": 17.6,
    "carbs": 0.5,
    "fat": 4.1,
    "foodCode": "121111"
  },
  "hairtail": {
    "name": "带鱼",
    "kcal": 127,
    "protein": 17.7,
    "carbs": 3.1,
    "fat": 4.9,
    "foodCode": "121203"
  },
  "yellow_croaker": {
    "name": "黄鱼",
    "kcal": 97,
    "protein": 17.7,
    "carbs": 0.8,
    "fat": 2.5,
    "foodCode": "121211"
  },
  "salmon": {
    "name": "三文鱼",
    "kcal": 139,
    "protein": 17.2,
    "carbs": 0.0,
    "fat": 7.8,
    "foodCode": "121228"
  },
  "cod": {
    "name": "鳕鱼",
    "kcal": 88,
    "protein": 20.4,
    "carbs": 0.5,
    "fat": 0.5,
    "foodCode": "121239"
  },
  "eel": {
    "name": "黄鳝",
    "kcal": 89,
    "protein": 18.0,
    "carbs": 1.2,
    "fat": 1.4,
    "foodCode": "121107"
  },
  "snakehead": {
    "name": "黑鱼",
    "kcal": 85,
    "protein": 18.5,
    "carbs": 0.0,
    "fat": 1.2,
    "foodCode": "121116"
  },
  "tilapia": {
    "name": "罗非鱼",
    "kcal": 98,
    "protein": 18.4,
    "carbs": 2.8,
    "fat": 1.5,
    "foodCode": "121112"
  },
  "loach": {
    "name": "泥鳅",
    "kcal": 96,
    "protein": 17.9,
    "carbs": 1.7,
    "fat": 2.0,
    "foodCode": "121114"
  },
  "mandarin_fish": {
    "name": "鳜鱼",
    "kcal": 117,
    "protein": 19.9,
    "carbs": 0.0,
    "fat": 4.2,
    "foodCode": "121129"
  },
  "bream": {
    "name": "武昌鱼",
    "kcal": 135,
    "protein": 18.3,
    "carbs": 1.2,
    "fat": 6.3,
    "foodCode": "121126"
  },
  "silver_carp": {
    "name": "鲢鱼",
    "kcal": 104,
    "protein": 17.8,
    "carbs": 0.0,
    "fat": 3.6,
    "foodCode": "121122"
  },
  "bighead_carp": {
    "name": "胖头鱼",
    "kcal": 100,
    "protein": 15.3,
    "carbs": 4.7,
    "fat": 2.2,
    "foodCode": "121128"
  },
  "mackerel": {
    "name": "鲅鱼",
    "kcal": 121,
    "protein": 21.2,
    "carbs": 2.1,
    "fat": 3.1,
    "foodCode": "121223"
  },
  "squid": {
    "name": "鱿鱼",
    "kcal": 84,
    "protein": 17.4,
    "carbs": 0.0,
    "fat": 1.6,
    "foodCode": "129008"
  },
  "octopus": {
    "name": "章鱼",
    "kcal": 52,
    "protein": 10.6,
    "carbs": 1.4,
    "fat": 0.4,
    "foodCode": "129012"
  },
  "river_shrimp": {
    "name": "河虾",
    "kcal": 87,
    "protein": 16.4,
    "carbs": 0.0,
    "fat": 2.4,
    "foodCode": "122108"
  },
  "prawn": {
    "name": "对虾",
    "kcal": 93,
    "protein": 18.6,
    "carbs": 2.8,
    "fat": 0.8,
    "foodCode": "122106"
  },
  "mantis_shrimp": {
    "name": "皮皮虾",
    "kcal": 82,
    "protein": 14.8,
    "carbs": 1.8,
    "fat": 1.7,
    "foodCode": "122119"
  },
  "dried_shrimp": {
    "name": "虾皮/海米",
    "kcal": 198,
    "protein": 43.7,
    "carbs": 0.0,
    "fat": 2.6,
    "foodCode": "122201"
  },
  "crab": {
    "name": "海蟹",
    "kcal": 95,
    "protein": 13.8,
    "carbs": 4.7,
    "fat": 2.3,
    "foodCode": "123001"
  },
  "river_crab": {
    "name": "河蟹",
    "kcal": 103,
    "protein": 17.5,
    "carbs": 2.3,
    "fat": 2.6,
    "foodCode": "123002"
  },
  "clam": {
    "name": "蛤蜊",
    "kcal": 62,
    "protein": 10.1,
    "carbs": 2.8,
    "fat": 1.1,
    "foodCode": "124201x"
  },
  "scallop": {
    "name": "扇贝",
    "kcal": 60,
    "protein": 11.1,
    "carbs": 2.6,
    "fat": 0.6,
    "foodCode": "124111"
  },
  "oyster": {
    "name": "生蚝",
    "kcal": 57,
    "protein": 10.9,
    "carbs": 0.0,
    "fat": 1.5,
    "foodCode": "124109"
  },
  "abalone": {
    "name": "鲍鱼",
    "kcal": 84,
    "protein": 12.6,
    "carbs": 6.6,
    "fat": 0.8,
    "foodCode": "124101"
  },
  "razor_clam": {
    "name": "蛏子",
    "kcal": 40,
    "protein": 7.3,
    "carbs": 2.1,
    "fat": 0.3,
    "foodCode": "124103"
  },
  "egg_white": {
    "name": "鸡蛋白",
    "kcal": 60,
    "protein": 11.6,
    "carbs": 3.1,
    "fat": 0.1,
    "foodCode": "111105"
  },
  "egg_yolk": {
    "name": "鸡蛋黄",
    "kcal": 328,
    "protein": 15.2,
    "carbs": 3.4,
    "fat": 28.2,
    "foodCode": "111107"
  },
  "duck_egg": {
    "name": "鸭蛋",
    "kcal": 180,
    "protein": 12.6,
    "carbs": 3.1,
    "fat": 13.0,
    "foodCode": "112101"
  },
  "century_egg": {
    "name": "皮蛋",
    "kcal": 171,
    "protein": 14.2,
    "carbs": 4.5,
    "fat": 10.7,
    "foodCode": "112201"
  },
  "salted_egg": {
    "name": "咸鸭蛋",
    "kcal": 190,
    "protein": 12.7,
    "carbs": 6.3,
    "fat": 12.7,
    "foodCode": "112202"
  },
  "quail_egg": {
    "name": "鹌鹑蛋",
    "kcal": 160,
    "protein": 12.8,
    "carbs": 2.1,
    "fat": 11.1,
    "foodCode": "114101"
  },
  "milk": {
    "name": "纯牛奶",
    "kcal": 65,
    "protein": 3.3,
    "carbs": 4.9,
    "fat": 3.6,
    "foodCode": "101101x"
  },
  "yogurt": {
    "name": "酸奶",
    "kcal": 70,
    "protein": 3.2,
    "carbs": 10.0,
    "fat": 1.9,
    "foodCode": "103001"
  },
  "cheese": {
    "name": "奶酪",
    "kcal": 328,
    "protein": 25.7,
    "carbs": 3.5,
    "fat": 23.5,
    "foodCode": "104001"
  },
  "butter": {
    "name": "黄油",
    "kcal": 888,
    "protein": 1.4,
    "carbs": 0.0,
    "fat": 98.0,
    "foodCode": "105004"
  },
  "tofu": {
    "name": "豆腐",
    "kcal": 84,
    "protein": 6.6,
    "carbs": 3.4,
    "fat": 5.3,
    "foodCode": "031301x"
  },
  "firm_tofu": {
    "name": "北豆腐",
    "kcal": 116,
    "protein": 9.2,
    "carbs": 3.0,
    "fat": 8.1,
    "foodCode": "031306"
  },
  "soft_tofu": {
    "name": "南豆腐",
    "kcal": 87,
    "protein": 5.7,
    "carbs": 3.9,
    "fat": 5.8,
    "foodCode": "031307"
  },
  "silken_tofu": {
    "name": "内酯豆腐",
    "kcal": 50,
    "protein": 5.0,
    "carbs": 3.3,
    "fat": 1.9,
    "foodCode": "031304"
  },
  "dried_tofu": {
    "name": "豆腐干",
    "kcal": 197,
    "protein": 14.9,
    "carbs": 9.6,
    "fat": 11.3,
    "foodCode": "031510x"
  },
  "tofu_skin": {
    "name": "豆腐皮",
    "kcal": 447,
    "protein": 51.6,
    "carbs": 12.5,
    "fat": 23.0,
    "foodCode": "031527"
  },
  "yuba": {
    "name": "腐竹",
    "kcal": 461,
    "protein": 44.6,
    "carbs": 22.3,
    "fat": 21.7,
    "foodCode": "031507"
  },
  "fried_tofu": {
    "name": "油豆腐",
    "kcal": 245,
    "protein": 17.0,
    "carbs": 4.9,
    "fat": 17.6,
    "foodCode": "031506"
  },
  "soy_milk": {
    "name": "豆浆",
    "kcal": 31,
    "protein": 3.0,
    "carbs": 1.2,
    "fat": 1.6,
    "foodCode": "031405"
  },
  "soybean": {
    "name": "黄豆",
    "kcal": 390,
    "protein": 35.0,
    "carbs": 34.2,
    "fat": 16.0,
    "foodCode": "031101"
  },
  "black_bean": {
    "name": "黑豆",
    "kcal": 401,
    "protein": 36.0,
    "carbs": 33.6,
    "fat": 15.9,
    "foodCode": "031102"
  },
  "mung_bean": {
    "name": "绿豆",
    "kcal": 329,
    "protein": 21.6,
    "carbs": 62.0,
    "fat": 0.8,
    "foodCode": "032101"
  },
  "red_bean": {
    "name": "红豆",
    "kcal": 324,
    "protein": 20.2,
    "carbs": 63.4,
    "fat": 0.6,
    "foodCode": "033101"
  },
  "edamame": {
    "name": "毛豆",
    "kcal": 131,
    "protein": 13.1,
    "carbs": 10.5,
    "fat": 5.0,
    "foodCode": "042109"
  },
  "pea": {
    "name": "豌豆",
    "kcal": 111,
    "protein": 7.4,
    "carbs": 21.2,
    "fat": 0.3,
    "foodCode": "042111"
  },
  "peanut": {
    "name": "花生",
    "kcal": 574,
    "protein": 24.8,
    "carbs": 21.7,
    "fat": 44.3,
    "foodCode": "072004"
  },
  "walnut": {
    "name": "核桃",
    "kcal": 646,
    "protein": 14.9,
    "carbs": 19.1,
    "fat": 58.8,
    "foodCode": "071004"
  },
  "white_sesame": {
    "name": "白芝麻",
    "kcal": 536,
    "protein": 18.4,
    "carbs": 31.5,
    "fat": 39.6,
    "foodCode": "072016"
  },
  "black_sesame": {
    "name": "黑芝麻",
    "kcal": 559,
    "protein": 19.1,
    "carbs": 24.0,
    "fat": 46.1,
    "foodCode": "072017"
  },
  "potato": {
    "name": "土豆",
    "kcal": 81,
    "protein": 2.6,
    "carbs": 17.8,
    "fat": 0.2,
    "foodCode": "021101"
  },
  "sweet_potato": {
    "name": "红薯",
    "kcal": 61,
    "protein": 0.7,
    "carbs": 15.3,
    "fat": 0.2,
    "foodCode": "021205"
  },
  "yam": {
    "name": "山药",
    "kcal": 57,
    "protein": 1.9,
    "carbs": 12.4,
    "fat": 0.2,
    "foodCode": "047104"
  },
  "taro": {
    "name": "芋头",
    "kcal": 56,
    "protein": 1.3,
    "carbs": 12.7,
    "fat": 0.2,
    "foodCode": "047203"
  },
  "lotus_root": {
    "name": "莲藕",
    "kcal": 47,
    "protein": 1.2,
    "carbs": 11.5,
    "fat": 0.2,
    "foodCode": "046010"
  },
  "water_chestnut": {
    "name": "荸荠",
    "kcal": 61,
    "protein": 1.2,
    "carbs": 14.2,
    "fat": 0.2,
    "foodCode": "046008"
  },
  "white_radish": {
    "name": "白萝卜",
    "kcal": 16,
    "protein": 0.7,
    "carbs": 4.0,
    "fat": 0.1,
    "foodCode": "041101"
  },
  "carrot": {
    "name": "胡萝卜",
    "kcal": 32,
    "protein": 1.0,
    "carbs": 8.1,
    "fat": 0.2,
    "foodCode": "041204"
  },
  "eggplant": {
    "name": "茄子",
    "kcal": 23,
    "protein": 1.1,
    "carbs": 4.9,
    "fat": 0.2,
    "foodCode": "043101x"
  },
  "cherry_tomato": {
    "name": "圣女果",
    "kcal": 25,
    "protein": 1.0,
    "carbs": 5.8,
    "fat": 0.2,
    "foodCode": "043120"
  },
  "cucumber": {
    "name": "黄瓜",
    "kcal": 16,
    "protein": 0.8,
    "carbs": 2.9,
    "fat": 0.2,
    "foodCode": "043208"
  },
  "winter_melon": {
    "name": "冬瓜",
    "kcal": 10,
    "protein": 0.3,
    "carbs": 2.4,
    "fat": 0.2,
    "foodCode": "043221"
  },
  "pumpkin": {
    "name": "南瓜",
    "kcal": 23,
    "protein": 0.7,
    "carbs": 5.3,
    "fat": 0.1,
    "foodCode": "043213"
  },
  "luffa": {
    "name": "丝瓜",
    "kcal": 20,
    "protein": 1.3,
    "carbs": 4.0,
    "fat": 0.2,
    "foodCode": "043228"
  },
  "bitter_melon": {
    "name": "苦瓜",
    "kcal": 22,
    "protein": 1.0,
    "carbs": 4.9,
    "fat": 0.1,
    "foodCode": "043212"
  },
  "zucchini": {
    "name": "西葫芦",
    "kcal": 19,
    "protein": 0.8,
    "carbs": 3.8,
    "fat": 0.2,
    "foodCode": "043218"
  },
  "chayote": {
    "name": "佛手瓜",
    "kcal": 18,
    "protein": 1.2,
    "carbs": 3.8,
    "fat": 0.1,
    "foodCode": "043205"
  },
  "napa_cabbage": {
    "name": "大白菜",
    "kcal": 20,
    "protein": 1.6,
    "carbs": 3.4,
    "fat": 0.2,
    "foodCode": "045101x"
  },
  "baby_cabbage": {
    "name": "娃娃菜",
    "kcal": 13,
    "protein": 1.9,
    "carbs": 2.4,
    "fat": 0.2,
    "foodCode": "045123"
  },
  "bok_choy": {
    "name": "小白菜",
    "kcal": 14,
    "protein": 1.4,
    "carbs": 2.4,
    "fat": 0.3,
    "foodCode": "045120"
  },
  "spinach": {
    "name": "菠菜",
    "kcal": 28,
    "protein": 2.6,
    "carbs": 4.5,
    "fat": 0.3,
    "foodCode": "045301"
  },
  "rape_veg": {
    "name": "油菜",
    "kcal": 14,
    "protein": 1.3,
    "carbs": 2.0,
    "fat": 0.5,
    "foodCode": "045125"
  },
  "lettuce": {
    "name": "生菜",
    "kcal": 12,
    "protein": 1.6,
    "carbs": 1.1,
    "fat": 0.4,
    "foodCode": "045333"
  },
  "romaine": {
    "name": "油麦菜",
    "kcal": 12,
    "protein": 1.1,
    "carbs": 2.1,
    "fat": 0.4,
    "foodCode": "045334"
  },
  "celery": {
    "name": "芹菜",
    "kcal": 22,
    "protein": 1.2,
    "carbs": 4.5,
    "fat": 0.2,
    "foodCode": "045312"
  },
  "chives": {
    "name": "韭菜",
    "kcal": 25,
    "protein": 2.4,
    "carbs": 4.5,
    "fat": 0.4,
    "foodCode": "044404"
  },
  "water_spinach": {
    "name": "空心菜",
    "kcal": 19,
    "protein": 2.2,
    "carbs": 4.0,
    "fat": 0.2,
    "foodCode": "045337"
  },
  "garland_veg": {
    "name": "茼蒿",
    "kcal": 24,
    "protein": 1.9,
    "carbs": 3.9,
    "fat": 0.3,
    "foodCode": "045321"
  },
  "cabbage": {
    "name": "包菜",
    "kcal": 24,
    "protein": 1.5,
    "carbs": 4.6,
    "fat": 0.2,
    "foodCode": "045201"
  },
  "cauliflower": {
    "name": "花菜",
    "kcal": 20,
    "protein": 1.7,
    "carbs": 4.2,
    "fat": 0.2,
    "foodCode": "045216"
  },
  "kailan": {
    "name": "芥蓝",
    "kcal": 24,
    "protein": 3.1,
    "carbs": 4.1,
    "fat": 0.3,
    "foodCode": "045215"
  },
  "celtuce": {
    "name": "莴笋",
    "kcal": 15,
    "protein": 1.0,
    "carbs": 2.8,
    "fat": 0.1,
    "foodCode": "045324"
  },
  "chili": {
    "name": "红辣椒",
    "kcal": 38,
    "protein": 1.3,
    "carbs": 8.9,
    "fat": 0.4,
    "foodCode": "043109"
  },
  "dried_chili": {
    "name": "干辣椒",
    "kcal": 295,
    "protein": 15.0,
    "carbs": 52.7,
    "fat": 12.0,
    "foodCode": "043108"
  },
  "bell_pepper": {
    "name": "甜椒",
    "kcal": 18,
    "protein": 1.0,
    "carbs": 3.8,
    "fat": 0.2,
    "foodCode": "043124"
  },
  "onion": {
    "name": "洋葱",
    "kcal": 40,
    "protein": 1.1,
    "carbs": 9.0,
    "fat": 0.2,
    "foodCode": "044301"
  },
  "garlic_scape": {
    "name": "蒜薹",
    "kcal": 66,
    "protein": 2.0,
    "carbs": 15.4,
    "fat": 0.1,
    "foodCode": "044107"
  },
  "garlic_sprout": {
    "name": "蒜苗",
    "kcal": 40,
    "protein": 2.1,
    "carbs": 8.0,
    "fat": 0.4,
    "foodCode": "044106"
  },
  "welsh_onion": {
    "name": "大葱",
    "kcal": 28,
    "protein": 1.6,
    "carbs": 5.8,
    "fat": 0.3,
    "foodCode": "044206"
  },
  "cilantro": {
    "name": "香菜",
    "kcal": 33,
    "protein": 1.8,
    "carbs": 6.2,
    "fat": 0.4,
    "foodCode": "045317"
  },
  "soybean_sprout": {
    "name": "黄豆芽",
    "kcal": 47,
    "protein": 4.5,
    "carbs": 4.5,
    "fat": 1.6,
    "foodCode": "042202"
  },
  "mung_sprout": {
    "name": "绿豆芽",
    "kcal": 16,
    "protein": 1.7,
    "carbs": 2.6,
    "fat": 0.1,
    "foodCode": "042206"
  },
  "corn": {
    "name": "玉米",
    "kcal": 112,
    "protein": 4.0,
    "carbs": 22.8,
    "fat": 1.2,
    "foodCode": "013101"
  },
  "bamboo_shoot": {
    "name": "竹笋",
    "kcal": 23,
    "protein": 2.6,
    "carbs": 3.6,
    "fat": 0.2,
    "foodCode": "045401"
  },
  "asparagus": {
    "name": "芦笋",
    "kcal": 19,
    "protein": 2.6,
    "carbs": 3.3,
    "fat": 0.1,
    "foodCode": "045415"
  },
  "okra": {
    "name": "秋葵",
    "kcal": 25,
    "protein": 1.8,
    "carbs": 6.2,
    "fat": 0.2,
    "foodCode": "043126"
  },
  "green_bean": {
    "name": "四季豆",
    "kcal": 24,
    "protein": 2.0,
    "carbs": 6.0,
    "fat": 0.2,
    "foodCode": "042120"
  },
  "cowpea": {
    "name": "豇豆",
    "kcal": 32,
    "protein": 2.2,
    "carbs": 7.3,
    "fat": 0.3,
    "foodCode": "042119"
  },
  "string_bean": {
    "name": "豆角",
    "kcal": 34,
    "protein": 2.5,
    "carbs": 6.7,
    "fat": 0.2,
    "foodCode": "042104"
  },
  "snow_pea": {
    "name": "荷兰豆",
    "kcal": 30,
    "protein": 2.5,
    "carbs": 4.9,
    "fat": 0.3,
    "foodCode": "042106"
  },
  "shiitake": {
    "name": "香菇",
    "kcal": 26,
    "protein": 2.2,
    "carbs": 5.2,
    "fat": 0.3,
    "foodCode": "051019"
  },
  "oyster_mushroom": {
    "name": "平菇",
    "kcal": 24,
    "protein": 1.9,
    "carbs": 4.6,
    "fat": 0.3,
    "foodCode": "051015"
  },
  "enoki": {
    "name": "金针菇",
    "kcal": 32,
    "protein": 2.4,
    "carbs": 6.0,
    "fat": 0.4,
    "foodCode": "051008"
  },
  "king_oyster": {
    "name": "杏鲍菇",
    "kcal": 35,
    "protein": 1.3,
    "carbs": 8.3,
    "fat": 0.1,
    "foodCode": "051051"
  },
  "button_mushroom": {
    "name": "口蘑",
    "kcal": 29,
    "protein": 3.5,
    "carbs": 3.8,
    "fat": 0.4,
    "foodCode": "051028"
  },
  "wood_ear": {
    "name": "木耳",
    "kcal": 27,
    "protein": 1.5,
    "carbs": 6.0,
    "fat": 0.2,
    "foodCode": "051014"
  },
  "tremella": {
    "name": "银耳",
    "kcal": 261,
    "protein": 10.0,
    "carbs": 67.3,
    "fat": 1.4,
    "foodCode": "051024"
  },
  "kelp": {
    "name": "海带",
    "kcal": 13,
    "protein": 1.2,
    "carbs": 2.1,
    "fat": 0.1,
    "foodCode": "052002"
  },
  "laver": {
    "name": "紫菜",
    "kcal": 250,
    "protein": 26.7,
    "carbs": 44.1,
    "fat": 1.1,
    "foodCode": "052008"
  },
  "wakame": {
    "name": "裙带菜",
    "kcal": 219,
    "protein": 25.0,
    "carbs": 41.5,
    "fat": 1.7,
    "foodCode": "052010"
  },
  "rice": {
    "name": "大米",
    "kcal": 346,
    "protein": 7.9,
    "carbs": 77.2,
    "fat": 0.9,
    "foodCode": "012001x"
  },
  "glutinous_rice": {
    "name": "糯米",
    "kcal": 350,
    "protein": 7.3,
    "carbs": 78.3,
    "fat": 1.0,
    "foodCode": "012301"
  },
  "millet": {
    "name": "小米",
    "kcal": 361,
    "protein": 9.0,
    "carbs": 75.1,
    "fat": 3.1,
    "foodCode": "015101"
  },
  "flour": {
    "name": "面粉",
    "kcal": 359,
    "protein": 12.4,
    "carbs": 74.1,
    "fat": 1.7,
    "foodCode": "011201x"
  },
  "noodles": {
    "name": "挂面",
    "kcal": 353,
    "protein": 11.4,
    "carbs": 75.1,
    "fat": 0.9,
    "foodCode": "011301x"
  },
  "fresh_noodles": {
    "name": "面条",
    "kcal": 301,
    "protein": 8.9,
    "carbs": 65.6,
    "fat": 0.6,
    "foodCode": "011305x"
  },
  "vermicelli": {
    "name": "粉丝",
    "kcal": 338,
    "protein": 0.8,
    "carbs": 83.7,
    "fat": 0.2,
    "foodCode": "022201"
  },
  "sweet_potato_noodle": {
    "name": "粉条",
    "kcal": 338,
    "protein": 0.5,
    "carbs": 84.2,
    "fat": 0.1,
    "foodCode": "022203"
  },
  "oats": {
    "name": "燕麦",
    "kcal": 338,
    "protein": 10.1,
    "carbs": 77.4,
    "fat": 0.2,
    "foodCode": "019012"
  },
  "apple": {
    "name": "苹果",
    "kcal": 53,
    "protein": 0.4,
    "carbs": 13.7,
    "fat": 0.2,
    "foodCode": "061101x"
  },
  "banana": {
    "name": "香蕉",
    "kcal": 93,
    "protein": 1.4,
    "carbs": 22.0,
    "fat": 0.2,
    "foodCode": "065033"
  },
  "lemon": {
    "name": "柠檬",
    "kcal": 37,
    "protein": 1.1,
    "carbs": 6.2,
    "fat": 1.2,
    "foodCode": "064302"
  },
  "pear": {
    "name": "梨",
    "kcal": 51,
    "protein": 0.3,
    "carbs": 13.1,
    "fat": 0.1,
    "foodCode": "061201x"
  },
  "orange": {
    "name": "橙子",
    "kcal": 48,
    "protein": 0.8,
    "carbs": 11.1,
    "fat": 0.2,
    "foodCode": "064101"
  },
  "rapeseed_oil": {
    "name": "菜籽油",
    "kcal": 899,
    "protein": 0.0,
    "carbs": 0.0,
    "fat": 99.9,
    "foodCode": "192001"
  },
  "sesame_oil": {
    "name": "香油",
    "kcal": 898,
    "protein": 0.0,
    "carbs": 0.2,
    "fat": 99.7,
    "foodCode": "192017"
  },
  "olive_oil": {
    "name": "橄榄油",
    "kcal": 899,
    "protein": 0.0,
    "carbs": 0.0,
    "fat": 99.9,
    "foodCode": "192019"
  },
  "lard": {
    "name": "猪油",
    "kcal": 897,
    "protein": 0.0,
    "carbs": 0.2,
    "fat": 99.6,
    "foodCode": "191007"
  },
  "chili_oil": {
    "name": "辣椒油",
    "kcal": 900,
    "protein": 0.0,
    "carbs": 0.0,
    "fat": 100.0,
    "foodCode": "192010"
  }
};
