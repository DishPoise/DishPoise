/* 各市零售价按元每 500 克记录，由 scripts/sync_prices.py 生成 */
var MARKET_REPORTS = {
  "sjz": {
    "source": "sjz",
    "city": "石家庄",
    "date": "2026-12-09",
    "url": "https://www.sjz.gov.cn/columns/794a9172-e807-4fa3-8cc5-b4d321544b31/202612/09/d4119b3e-9eb4-44e7-9257-a642b0572fab.html",
    "previousUrl": null,
    "unit": "CNY/500g",
    "items": [
      {
        "id": "egg",
        "name": "鸡蛋",
        "category": "egg",
        "pricePerJin": 6.22,
        "changePercent": 2.13,
        "originalName": "鸡蛋"
      },
      {
        "id": "tomato",
        "name": "西红柿",
        "category": "veg",
        "pricePerJin": 2.79,
        "changePercent": -6.69,
        "originalName": "西红柿"
      },
      {
        "id": "green_pepper",
        "name": "青椒",
        "category": "veg",
        "pricePerJin": 3.99,
        "changePercent": 5.28,
        "originalName": "青椒"
      },
      {
        "id": "potato",
        "name": "土豆",
        "category": "veg",
        "pricePerJin": 1.8,
        "changePercent": 4.05,
        "originalName": "土豆"
      },
      {
        "id": "cucumber",
        "name": "黄瓜",
        "category": "veg",
        "pricePerJin": 5.49,
        "changePercent": 10.02,
        "originalName": "黄瓜"
      },
      {
        "id": "pork_lean",
        "name": "精瘦肉",
        "category": "meat",
        "pricePerJin": 17.85,
        "changePercent": 0.0,
        "originalName": "精瘦肉"
      },
      {
        "id": "beef_shank",
        "name": "牛腱子",
        "category": "meat",
        "pricePerJin": 42.85,
        "changePercent": 0.0,
        "originalName": "牛腱子"
      },
      {
        "id": "lamb",
        "name": "羊肉",
        "category": "meat",
        "pricePerJin": 40.35,
        "changePercent": 1.25,
        "originalName": "鲜羊肉"
      },
      {
        "id": "chicken",
        "name": "白条鸡",
        "category": "meat",
        "pricePerJin": 14.85,
        "changePercent": 0.0,
        "originalName": "鸡肉"
      },
      {
        "id": "carp",
        "name": "鲤鱼",
        "category": "meat",
        "pricePerJin": 9.9,
        "changePercent": 0.0,
        "originalName": "鲤鱼"
      },
      {
        "id": "napa_cabbage",
        "name": "大白菜",
        "category": "veg",
        "pricePerJin": 0.59,
        "changePercent": 9.26,
        "originalName": "大白菜"
      },
      {
        "id": "cabbage",
        "name": "包菜",
        "category": "veg",
        "pricePerJin": 1.39,
        "changePercent": 0.0,
        "originalName": "洋白菜"
      },
      {
        "id": "chives",
        "name": "韭菜",
        "category": "veg",
        "pricePerJin": 7.4,
        "changePercent": 29.82,
        "originalName": "韭菜"
      },
      {
        "id": "eggplant",
        "name": "茄子",
        "category": "veg",
        "pricePerJin": 3.49,
        "changePercent": 9.4,
        "originalName": "茄子"
      },
      {
        "id": "celery",
        "name": "芹菜",
        "category": "veg",
        "pricePerJin": 2.75,
        "changePercent": -20.29,
        "originalName": "芹菜"
      },
      {
        "id": "spinach",
        "name": "菠菜",
        "category": "veg",
        "pricePerJin": 5.1,
        "changePercent": -6.42,
        "originalName": "菠菜"
      },
      {
        "id": "cauliflower",
        "name": "花菜",
        "category": "veg",
        "pricePerJin": 3.95,
        "changePercent": 0.0,
        "originalName": "菜花"
      },
      {
        "id": "string_bean",
        "name": "豆角",
        "category": "veg",
        "pricePerJin": 7.49,
        "changePercent": 10.31,
        "originalName": "豆角"
      },
      {
        "id": "zucchini",
        "name": "西葫芦",
        "category": "veg",
        "pricePerJin": 3.79,
        "changePercent": 15.2,
        "originalName": "西葫芦"
      },
      {
        "id": "white_radish",
        "name": "白萝卜",
        "category": "veg",
        "pricePerJin": 1.04,
        "changePercent": 5.05,
        "originalName": "白萝卜"
      },
      {
        "id": "winter_melon",
        "name": "冬瓜",
        "category": "veg",
        "pricePerJin": 1.29,
        "changePercent": 0.0,
        "originalName": "冬瓜"
      },
      {
        "id": "flour",
        "name": "面粉",
        "category": "grain",
        "pricePerJin": 2.39,
        "changePercent": 4.37,
        "originalName": "面粉"
      },
      {
        "id": "rice",
        "name": "粳米",
        "category": "grain",
        "pricePerJin": 2.89,
        "changePercent": 0.0,
        "originalName": "粳米"
      },
      {
        "id": "corn_flour",
        "name": "玉米粉",
        "category": "grain",
        "pricePerJin": 2.89,
        "changePercent": 0.0,
        "originalName": "玉米粉"
      },
      {
        "id": "pork_leg",
        "name": "猪后腿肉",
        "category": "meat",
        "pricePerJin": 7.49,
        "changePercent": -5.19,
        "originalName": "后坐肉"
      },
      {
        "id": "hairtail",
        "name": "带鱼",
        "category": "meat",
        "pricePerJin": 24.35,
        "changePercent": 2.1,
        "originalName": "带鱼"
      },
      {
        "id": "garlic_scape",
        "name": "蒜薹",
        "category": "veg",
        "pricePerJin": 6.9,
        "changePercent": 0.0,
        "originalName": "蒜薹"
      },
      {
        "id": "apple",
        "name": "苹果",
        "category": "fruit",
        "pricePerJin": 7.49,
        "changePercent": 0.0,
        "originalName": "苹果"
      },
      {
        "id": "banana",
        "name": "香蕉",
        "category": "fruit",
        "pricePerJin": 5.49,
        "changePercent": 0.0,
        "originalName": "香蕉"
      },
      {
        "id": "sugar",
        "name": "绵白糖",
        "category": "seasoning",
        "pricePerJin": 7.19,
        "changePercent": 0.0,
        "originalName": "绵白糖"
      },
      {
        "id": "salt",
        "name": "食盐",
        "category": "seasoning",
        "pricePerJin": 2.5,
        "changePercent": 0.0,
        "originalName": "食用盐"
      },
      {
        "id": "welsh_onion",
        "name": "大葱",
        "category": "veg",
        "pricePerJin": 4.35,
        "changePercent": 55.91,
        "originalName": "大葱"
      },
      {
        "id": "garlic",
        "name": "大蒜",
        "category": "veg",
        "pricePerJin": 5.99,
        "changePercent": 0.0,
        "originalName": "大蒜"
      },
      {
        "id": "ginger",
        "name": "生姜",
        "category": "veg",
        "pricePerJin": 5.99,
        "changePercent": -13.81,
        "originalName": "生姜"
      }
    ]
  },
  "suzhou": {
    "source": "suzhou",
    "city": "苏州",
    "date": "2026-12-14",
    "url": "https://fg.suzhou.gov.cn/szfgw/scdt/202612/5470f4858f124fb5a222f4e6f8b61907.shtml",
    "previousUrl": "https://fg.suzhou.gov.cn/szfgw/scdt/202612/0b520e8a7f12487aa4297f05d5ea4fee.shtml",
    "unit": "CNY/500g",
    "items": [
      {
        "id": "egg",
        "name": "鸡蛋",
        "category": "egg",
        "pricePerJin": 4.82,
        "changePercent": -1.63,
        "originalName": "鸡蛋"
      },
      {
        "id": "tomato",
        "name": "西红柿",
        "category": "veg",
        "pricePerJin": 4.5,
        "changePercent": 0.0,
        "originalName": "西红柿"
      },
      {
        "id": "green_pepper",
        "name": "青椒",
        "category": "veg",
        "pricePerJin": 4.06,
        "changePercent": 0.0,
        "originalName": "青椒"
      },
      {
        "id": "potato",
        "name": "土豆",
        "category": "veg",
        "pricePerJin": 2.78,
        "changePercent": 0.0,
        "originalName": "土豆"
      },
      {
        "id": "cucumber",
        "name": "黄瓜",
        "category": "veg",
        "pricePerJin": 4.81,
        "changePercent": 11.6,
        "originalName": "黄瓜"
      },
      {
        "id": "lamb",
        "name": "羊肉",
        "category": "meat",
        "pricePerJin": 35.75,
        "changePercent": 0.0,
        "originalName": "羊肉"
      },
      {
        "id": "chicken",
        "name": "白条鸡",
        "category": "meat",
        "pricePerJin": 11.8,
        "changePercent": 0.0,
        "originalName": "肉鸡"
      },
      {
        "id": "cabbage",
        "name": "包菜",
        "category": "veg",
        "pricePerJin": 2.69,
        "changePercent": 2.28,
        "originalName": "包菜"
      },
      {
        "id": "chives",
        "name": "韭菜",
        "category": "veg",
        "pricePerJin": 4.19,
        "changePercent": 0.0,
        "originalName": "韭菜"
      },
      {
        "id": "eggplant",
        "name": "茄子",
        "category": "veg",
        "pricePerJin": 4.88,
        "changePercent": 0.0,
        "originalName": "茄子"
      },
      {
        "id": "spinach",
        "name": "菠菜",
        "category": "veg",
        "pricePerJin": 5.13,
        "changePercent": 0.0,
        "originalName": "菠菜"
      },
      {
        "id": "cauliflower",
        "name": "花菜",
        "category": "veg",
        "pricePerJin": 3.81,
        "changePercent": 0.0,
        "originalName": "花菜"
      },
      {
        "id": "zucchini",
        "name": "西葫芦",
        "category": "veg",
        "pricePerJin": 4.56,
        "changePercent": 5.8,
        "originalName": "西葫芦"
      },
      {
        "id": "white_radish",
        "name": "白萝卜",
        "category": "veg",
        "pricePerJin": 1.69,
        "changePercent": -3.43,
        "originalName": "白萝卜"
      },
      {
        "id": "winter_melon",
        "name": "冬瓜",
        "category": "veg",
        "pricePerJin": 2.21,
        "changePercent": 0.0,
        "originalName": "冬瓜"
      },
      {
        "id": "flour",
        "name": "面粉",
        "category": "grain",
        "pricePerJin": 3.21,
        "changePercent": 0.0,
        "originalName": "面粉（特一）"
      },
      {
        "id": "rice",
        "name": "粳米",
        "category": "grain",
        "pricePerJin": 2.95,
        "changePercent": 0.0,
        "originalName": "中等粳米"
      },
      {
        "id": "pork_leg",
        "name": "猪后腿肉",
        "category": "meat",
        "pricePerJin": 12.06,
        "changePercent": 1.01,
        "originalName": "腿肉（后腿肉）"
      },
      {
        "id": "hairtail",
        "name": "带鱼",
        "category": "meat",
        "pricePerJin": 29.13,
        "changePercent": 0.0,
        "originalName": "带鱼"
      },
      {
        "id": "apple",
        "name": "苹果",
        "category": "fruit",
        "pricePerJin": 6.43,
        "changePercent": 0.0,
        "originalName": "苹果"
      },
      {
        "id": "banana",
        "name": "香蕉",
        "category": "fruit",
        "pricePerJin": 3.76,
        "changePercent": 0.0,
        "originalName": "香蕉"
      },
      {
        "id": "garlic",
        "name": "大蒜",
        "category": "veg",
        "pricePerJin": 7.75,
        "changePercent": 0.0,
        "originalName": "大蒜头"
      },
      {
        "id": "ginger",
        "name": "生姜",
        "category": "veg",
        "pricePerJin": 7.5,
        "changePercent": 0.0,
        "originalName": "生姜"
      },
      {
        "id": "mung_bean",
        "name": "绿豆",
        "category": "grain",
        "pricePerJin": 7.0,
        "changePercent": 0.0,
        "originalName": "绿豆"
      },
      {
        "id": "red_bean",
        "name": "红豆",
        "category": "grain",
        "pricePerJin": 7.88,
        "changePercent": 0.0,
        "originalName": "赤豆"
      },
      {
        "id": "soybean",
        "name": "黄豆",
        "category": "grain",
        "pricePerJin": 5.0,
        "changePercent": 0.0,
        "originalName": "黄豆"
      },
      {
        "id": "job_tears",
        "name": "薏米",
        "category": "grain",
        "pricePerJin": 9.5,
        "changePercent": 0.0,
        "originalName": "薏仁"
      },
      {
        "id": "millet",
        "name": "小米",
        "category": "grain",
        "pricePerJin": 6.5,
        "changePercent": 0.0,
        "originalName": "小米"
      },
      {
        "id": "buckwheat",
        "name": "荞麦",
        "category": "grain",
        "pricePerJin": 5.08,
        "changePercent": 0.0,
        "originalName": "荞麦"
      },
      {
        "id": "black_rice",
        "name": "黑米",
        "category": "grain",
        "pricePerJin": 5.56,
        "changePercent": 0.0,
        "originalName": "黑米"
      },
      {
        "id": "black_bean",
        "name": "黑豆",
        "category": "grain",
        "pricePerJin": 7.29,
        "changePercent": 0.0,
        "originalName": "黑豆"
      },
      {
        "id": "black_sesame",
        "name": "黑芝麻",
        "category": "grain",
        "pricePerJin": 14.29,
        "changePercent": 0.0,
        "originalName": "黑芝麻"
      },
      {
        "id": "noodles",
        "name": "挂面",
        "category": "grain",
        "pricePerJin": 3.61,
        "changePercent": 0.0,
        "originalName": "挂面"
      },
      {
        "id": "fresh_noodles",
        "name": "鲜面条",
        "category": "grain",
        "pricePerJin": 3.28,
        "changePercent": 0.0,
        "originalName": "生面"
      },
      {
        "id": "pork_chop",
        "name": "猪大排",
        "category": "meat",
        "pricePerJin": 14.06,
        "changePercent": 0.86,
        "originalName": "大排"
      },
      {
        "id": "beef_brisket",
        "name": "牛腩",
        "category": "meat",
        "pricePerJin": 40.13,
        "changePercent": 0.63,
        "originalName": "牛肉（牛腩）"
      },
      {
        "id": "duck",
        "name": "鸭肉",
        "category": "meat",
        "pricePerJin": 21.86,
        "changePercent": 0.0,
        "originalName": "鸭子"
      },
      {
        "id": "duck_egg",
        "name": "鸭蛋",
        "category": "egg",
        "pricePerJin": 7.88,
        "changePercent": 0.0,
        "originalName": "鸭蛋"
      },
      {
        "id": "silver_carp",
        "name": "鲢鱼",
        "category": "meat",
        "pricePerJin": 9.69,
        "changePercent": 0.62,
        "originalName": "鲢鱼"
      },
      {
        "id": "crucian_carp",
        "name": "鲫鱼",
        "category": "meat",
        "pricePerJin": 12.88,
        "changePercent": 1.02,
        "originalName": "鲫鱼"
      },
      {
        "id": "river_shrimp",
        "name": "河虾",
        "category": "meat",
        "pricePerJin": 67.88,
        "changePercent": -1.81,
        "originalName": "河虾"
      },
      {
        "id": "grass_carp",
        "name": "草鱼",
        "category": "meat",
        "pricePerJin": 9.64,
        "changePercent": 0.0,
        "originalName": "草鱼"
      },
      {
        "id": "river_crab",
        "name": "河蟹",
        "category": "meat",
        "pricePerJin": 55.0,
        "changePercent": 0.0,
        "originalName": "河蟹"
      },
      {
        "id": "pomfret",
        "name": "鲳鱼",
        "category": "meat",
        "pricePerJin": 33.86,
        "changePercent": 0.0,
        "originalName": "鲳鱼"
      },
      {
        "id": "black_carp",
        "name": "青鱼",
        "category": "meat",
        "pricePerJin": 10.8,
        "changePercent": 0.0,
        "originalName": "青鱼"
      },
      {
        "id": "bream_fish",
        "name": "鳊鱼",
        "category": "meat",
        "pricePerJin": 10.13,
        "changePercent": 0.0,
        "originalName": "鳊鱼"
      },
      {
        "id": "tofu",
        "name": "豆腐",
        "category": "grain",
        "pricePerJin": 3.25,
        "changePercent": 0.0,
        "originalName": "豆腐"
      },
      {
        "id": "tofu_sheets",
        "name": "千张",
        "category": "grain",
        "pricePerJin": 9.88,
        "changePercent": -1.2,
        "originalName": "百叶"
      },
      {
        "id": "mock_chicken",
        "name": "素鸡",
        "category": "grain",
        "pricePerJin": 8.0,
        "changePercent": 0.0,
        "originalName": "素鸡"
      },
      {
        "id": "pear",
        "name": "梨",
        "category": "fruit",
        "pricePerJin": 2.8,
        "changePercent": -1.06,
        "originalName": "梨"
      },
      {
        "id": "watermelon",
        "name": "西瓜",
        "category": "fruit",
        "pricePerJin": 3.83,
        "changePercent": 0.0,
        "originalName": "西瓜"
      },
      {
        "id": "grapes",
        "name": "葡萄",
        "category": "fruit",
        "pricePerJin": 9.16,
        "changePercent": 2.23,
        "originalName": "葡萄"
      },
      {
        "id": "hami_melon",
        "name": "哈密瓜",
        "category": "fruit",
        "pricePerJin": 4.85,
        "changePercent": 0.0,
        "originalName": "哈密瓜"
      },
      {
        "id": "pomelo",
        "name": "柚子",
        "category": "fruit",
        "pricePerJin": 3.8,
        "changePercent": 0.0,
        "originalName": "柚子"
      },
      {
        "id": "strawberry",
        "name": "草莓",
        "category": "fruit",
        "pricePerJin": 21.2,
        "changePercent": -7.83,
        "originalName": "草莓"
      },
      {
        "id": "cherry_tomato",
        "name": "小番茄",
        "category": "veg",
        "pricePerJin": 9.63,
        "changePercent": 0.0,
        "originalName": "小番茄"
      },
      {
        "id": "carrot",
        "name": "胡萝卜",
        "category": "veg",
        "pricePerJin": 3.21,
        "changePercent": 0.0,
        "originalName": "胡萝卜"
      },
      {
        "id": "soybean_sprout",
        "name": "黄豆芽",
        "category": "veg",
        "pricePerJin": 3.23,
        "changePercent": 0.0,
        "originalName": "黄豆芽"
      },
      {
        "id": "mung_sprout",
        "name": "绿豆芽",
        "category": "veg",
        "pricePerJin": 2.91,
        "changePercent": 0.0,
        "originalName": "绿豆芽"
      },
      {
        "id": "bamboo_shoot",
        "name": "冬笋",
        "category": "veg",
        "pricePerJin": 16.71,
        "changePercent": -4.95,
        "originalName": "冬笋"
      },
      {
        "id": "edamame",
        "name": "毛豆",
        "category": "veg",
        "pricePerJin": 5.56,
        "changePercent": 2.21,
        "originalName": "毛豆"
      },
      {
        "id": "celtuce",
        "name": "莴笋",
        "category": "veg",
        "pricePerJin": 3.29,
        "changePercent": -3.52,
        "originalName": "莴笋"
      },
      {
        "id": "water_spinach",
        "name": "空心菜",
        "category": "veg",
        "pricePerJin": 5.75,
        "changePercent": 0.0,
        "originalName": "空心菜"
      },
      {
        "id": "green_bean",
        "name": "四季豆",
        "category": "veg",
        "pricePerJin": 8.5,
        "changePercent": 1.67,
        "originalName": "四季豆"
      },
      {
        "id": "cowpea",
        "name": "豇豆",
        "category": "veg",
        "pricePerJin": 6.19,
        "changePercent": 9.75,
        "originalName": "长豇豆"
      },
      {
        "id": "amaranth",
        "name": "苋菜",
        "category": "veg",
        "pricePerJin": 3.0,
        "changePercent": 0.0,
        "originalName": "苋菜"
      },
      {
        "id": "wild_rice_stem",
        "name": "茭白",
        "category": "veg",
        "pricePerJin": 6.75,
        "changePercent": 2.9,
        "originalName": "茭白"
      },
      {
        "id": "luffa",
        "name": "丝瓜",
        "category": "veg",
        "pricePerJin": 7.75,
        "changePercent": 5.01,
        "originalName": "丝瓜"
      },
      {
        "id": "onion",
        "name": "洋葱",
        "category": "veg",
        "pricePerJin": 2.85,
        "changePercent": 0.0,
        "originalName": "洋葱"
      },
      {
        "id": "hyacinth_bean",
        "name": "扁豆",
        "category": "veg",
        "pricePerJin": 7.4,
        "changePercent": 2.07,
        "originalName": "扁豆"
      },
      {
        "id": "lotus_root",
        "name": "莲藕",
        "category": "veg",
        "pricePerJin": 5.45,
        "changePercent": 0.0,
        "originalName": "莲藕"
      },
      {
        "id": "yam",
        "name": "山药",
        "category": "veg",
        "pricePerJin": 7.38,
        "changePercent": 0.0,
        "originalName": "山药"
      },
      {
        "id": "lettuce",
        "name": "生菜",
        "category": "veg",
        "pricePerJin": 4.29,
        "changePercent": 0.0,
        "originalName": "生菜"
      },
      {
        "id": "sweet_potato",
        "name": "红薯",
        "category": "veg",
        "pricePerJin": 2.88,
        "changePercent": 0.0,
        "originalName": "山芋"
      },
      {
        "id": "broccoli",
        "name": "西蓝花",
        "category": "veg",
        "pricePerJin": 4.69,
        "changePercent": -2.49,
        "originalName": "西兰花"
      },
      {
        "id": "pumpkin",
        "name": "南瓜",
        "category": "veg",
        "pricePerJin": 2.75,
        "changePercent": 0.0,
        "originalName": "南瓜"
      }
    ]
  },
  "yantai": {
    "source": "yantai",
    "city": "烟台",
    "date": "2026-12-10",
    "url": "https://www.yantai.gov.cn/col/col43963/art/2026/art_5b03420e84954bc8bc1a4a254302e829.html",
    "previousUrl": null,
    "unit": "CNY/500g",
    "items": [
      {
        "id": "egg",
        "name": "鸡蛋",
        "category": "egg",
        "pricePerJin": 4.51,
        "changePercent": -2.17,
        "originalName": "鸡蛋"
      },
      {
        "id": "tomato",
        "name": "西红柿",
        "category": "veg",
        "pricePerJin": 3.22,
        "changePercent": 2.88,
        "originalName": "西红柿"
      },
      {
        "id": "green_pepper",
        "name": "青椒",
        "category": "veg",
        "pricePerJin": 3.12,
        "changePercent": 4.0,
        "originalName": "青辣椒"
      },
      {
        "id": "potato",
        "name": "土豆",
        "category": "veg",
        "pricePerJin": 1.78,
        "changePercent": 2.3,
        "originalName": "土豆"
      },
      {
        "id": "cucumber",
        "name": "黄瓜",
        "category": "veg",
        "pricePerJin": 5.14,
        "changePercent": 34.91,
        "originalName": "黄瓜"
      },
      {
        "id": "pork_lean",
        "name": "精瘦肉",
        "category": "meat",
        "pricePerJin": 11.84,
        "changePercent": 0.34,
        "originalName": "精瘦肉"
      },
      {
        "id": "beef",
        "name": "牛肉",
        "category": "meat",
        "pricePerJin": 44.24,
        "changePercent": 0.18,
        "originalName": "鲜牛肉"
      },
      {
        "id": "lamb",
        "name": "羊肉",
        "category": "meat",
        "pricePerJin": 46.31,
        "changePercent": 0.0,
        "originalName": "鲜羊肉"
      },
      {
        "id": "chicken",
        "name": "白条鸡",
        "category": "meat",
        "pricePerJin": 11.87,
        "changePercent": -0.92,
        "originalName": "白条鸡"
      },
      {
        "id": "carp",
        "name": "鲤鱼",
        "category": "meat",
        "pricePerJin": 9.92,
        "changePercent": -0.3,
        "originalName": "鲤鱼"
      },
      {
        "id": "napa_cabbage",
        "name": "大白菜",
        "category": "veg",
        "pricePerJin": 0.79,
        "changePercent": 1.28,
        "originalName": "大白菜"
      },
      {
        "id": "cabbage",
        "name": "包菜",
        "category": "veg",
        "pricePerJin": 1.59,
        "changePercent": -0.63,
        "originalName": "卷心菜"
      },
      {
        "id": "chives",
        "name": "韭菜",
        "category": "veg",
        "pricePerJin": 4.21,
        "changePercent": 7.4,
        "originalName": "韭菜"
      },
      {
        "id": "eggplant",
        "name": "茄子",
        "category": "veg",
        "pricePerJin": 2.53,
        "changePercent": 15.0,
        "originalName": "茄子"
      },
      {
        "id": "celery",
        "name": "芹菜",
        "category": "veg",
        "pricePerJin": 1.42,
        "changePercent": 4.41,
        "originalName": "芹菜"
      },
      {
        "id": "white_radish",
        "name": "白萝卜",
        "category": "veg",
        "pricePerJin": 1.35,
        "changePercent": -0.74,
        "originalName": "白萝卜"
      },
      {
        "id": "flour",
        "name": "面粉",
        "category": "grain",
        "pricePerJin": 2.5,
        "changePercent": 0.0,
        "originalName": "面粉"
      },
      {
        "id": "rice",
        "name": "粳米",
        "category": "grain",
        "pricePerJin": 3.06,
        "changePercent": 0.0,
        "originalName": "粳米"
      },
      {
        "id": "corn_flour",
        "name": "玉米粉",
        "category": "grain",
        "pricePerJin": 2.77,
        "changePercent": 0.0,
        "originalName": "玉米粉"
      },
      {
        "id": "pork_leg",
        "name": "猪后腿肉",
        "category": "meat",
        "pricePerJin": 10.24,
        "changePercent": 0.0,
        "originalName": "去骨后腿肉"
      },
      {
        "id": "hairtail",
        "name": "带鱼",
        "category": "meat",
        "pricePerJin": 18.53,
        "changePercent": 0.0,
        "originalName": "带鱼"
      },
      {
        "id": "garlic_scape",
        "name": "蒜薹",
        "category": "veg",
        "pricePerJin": 6.37,
        "changePercent": 0.0,
        "originalName": "蒜薹"
      },
      {
        "id": "apple",
        "name": "苹果",
        "category": "fruit",
        "pricePerJin": 4.53,
        "changePercent": 1.57,
        "originalName": "苹果"
      },
      {
        "id": "banana",
        "name": "香蕉",
        "category": "fruit",
        "pricePerJin": 2.78,
        "changePercent": -1.42,
        "originalName": "香蕉"
      },
      {
        "id": "sugar",
        "name": "绵白糖",
        "category": "seasoning",
        "pricePerJin": 5.41,
        "changePercent": 0.0,
        "originalName": "绵白糖"
      },
      {
        "id": "salt",
        "name": "食盐",
        "category": "seasoning",
        "pricePerJin": 2.19,
        "changePercent": 0.0,
        "originalName": "食用盐"
      },
      {
        "id": "welsh_onion",
        "name": "大葱",
        "category": "veg",
        "pricePerJin": 1.73,
        "changePercent": -2.81,
        "originalName": "大葱"
      },
      {
        "id": "garlic",
        "name": "大蒜",
        "category": "veg",
        "pricePerJin": 6.21,
        "changePercent": -1.11,
        "originalName": "大蒜"
      },
      {
        "id": "ginger",
        "name": "生姜",
        "category": "veg",
        "pricePerJin": 5.3,
        "changePercent": 1.53,
        "originalName": "生姜"
      },
      {
        "id": "mung_bean",
        "name": "绿豆",
        "category": "grain",
        "pricePerJin": 6.87,
        "changePercent": 0.0,
        "originalName": "绿豆"
      },
      {
        "id": "soybean",
        "name": "黄豆",
        "category": "grain",
        "pricePerJin": 4.52,
        "changePercent": 0.0,
        "originalName": "大豆"
      },
      {
        "id": "peanut",
        "name": "花生仁",
        "category": "grain",
        "pricePerJin": 7.24,
        "changePercent": 0.0,
        "originalName": "花生仁"
      },
      {
        "id": "millet",
        "name": "小米",
        "category": "grain",
        "pricePerJin": 5.67,
        "changePercent": 0.0,
        "originalName": "小米"
      },
      {
        "id": "noodles",
        "name": "挂面",
        "category": "grain",
        "pricePerJin": 3.87,
        "changePercent": 0.0,
        "originalName": "挂面"
      },
      {
        "id": "crucian_carp",
        "name": "鲫鱼",
        "category": "meat",
        "pricePerJin": 15.18,
        "changePercent": 0.0,
        "originalName": "鲫鱼"
      },
      {
        "id": "tofu",
        "name": "豆腐",
        "category": "grain",
        "pricePerJin": 3.41,
        "changePercent": 0.0,
        "originalName": "豆腐"
      },
      {
        "id": "pear",
        "name": "梨",
        "category": "fruit",
        "pricePerJin": 3.54,
        "changePercent": 0.57,
        "originalName": "梨"
      },
      {
        "id": "watermelon",
        "name": "西瓜",
        "category": "fruit",
        "pricePerJin": 3.16,
        "changePercent": 1.28,
        "originalName": "西瓜"
      },
      {
        "id": "carrot",
        "name": "胡萝卜",
        "category": "veg",
        "pricePerJin": 1.7,
        "changePercent": 0.0,
        "originalName": "胡萝卜"
      },
      {
        "id": "pork_belly",
        "name": "五花肉",
        "category": "meat",
        "pricePerJin": 12.05,
        "changePercent": 0.0,
        "originalName": "五花肉"
      },
      {
        "id": "pork_ribs",
        "name": "排骨",
        "category": "meat",
        "pricePerJin": 24.02,
        "changePercent": 0.29,
        "originalName": "排骨"
      },
      {
        "id": "rape_veg",
        "name": "油菜",
        "category": "veg",
        "pricePerJin": 2.64,
        "changePercent": 2.72,
        "originalName": "油菜"
      },
      {
        "id": "mackerel",
        "name": "鲅鱼",
        "category": "meat",
        "pricePerJin": 17.22,
        "changePercent": -0.69,
        "originalName": "鲅鱼"
      },
      {
        "id": "brown_sugar",
        "name": "红糖",
        "category": "seasoning",
        "pricePerJin": 6.97,
        "changePercent": 0.0,
        "originalName": "红糖"
      }
    ]
  }
};
