"""把各地零售监测表中的品名对应到菜谱里的食材编号"""

# 一律按原表里的具体规格匹配，整虾、虾仁和不同部位的肉不能互换
SOURCES = {
    "sjz": "https://www.sjz.gov.cn/columns/794a9172-e807-4fa3-8cc5-b4d321544b31/",
    "suzhou": "https://fg.suzhou.gov.cn/szfgw/scdt/",
    "yantai": "https://www.yantai.gov.cn/col/col43963/art/"
}
# 烟台栏目使用动态列表，核实新一期采价日期后更新这条公开链接
YANTAI_REPORT = SOURCES["yantai"] + "2026/art_5b03420e84954bc8bc1a4a254302e829.html"
CITIES = {"sjz": "石家庄", "suzhou": "苏州", "yantai": "烟台"}

# 名称、分类和编号由三个城市共用。旧食材沿用原编号，方便找回用户记录的单价
FOODS = {
    "egg": ("鸡蛋", "egg"), "tomato": ("西红柿", "veg"), "green_pepper": ("青椒", "veg"),
    "potato": ("土豆", "veg"), "cucumber": ("黄瓜", "veg"), "pork_lean": ("精瘦肉", "meat"),
    "beef": ("牛肉", "meat"), "beef_shank": ("牛腱子", "meat"), "lamb": ("羊肉", "meat"),
    "chicken": ("白条鸡", "meat"), "carp": ("鲤鱼", "meat"), "napa_cabbage": ("大白菜", "veg"),
    "cabbage": ("包菜", "veg"), "chives": ("韭菜", "veg"), "eggplant": ("茄子", "veg"),
    "celery": ("芹菜", "veg"), "spinach": ("菠菜", "veg"), "cauliflower": ("花菜", "veg"),
    "string_bean": ("豆角", "veg"), "zucchini": ("西葫芦", "veg"),
    "white_radish": ("白萝卜", "veg"), "winter_melon": ("冬瓜", "veg"),
    "flour": ("面粉", "grain"), "rice": ("粳米", "grain"), "corn_flour": ("玉米粉", "grain"),
    "pork_leg": ("猪后腿肉", "meat"), "hairtail": ("带鱼", "meat"), "garlic_scape": ("蒜薹", "veg"),
    "apple": ("苹果", "fruit"), "banana": ("香蕉", "fruit"),
    "sugar": ("绵白糖", "seasoning"), "salt": ("食盐", "seasoning"),
    "welsh_onion": ("大葱", "veg"), "garlic": ("大蒜", "veg"), "ginger": ("生姜", "veg"),
    "mung_bean": ("绿豆", "grain"), "red_bean": ("红豆", "grain"), "soybean": ("黄豆", "grain"),
    "peanut": ("花生仁", "grain"), "job_tears": ("薏米", "grain"), "millet": ("小米", "grain"),
    "buckwheat": ("荞麦", "grain"), "black_rice": ("黑米", "grain"),
    "black_bean": ("黑豆", "grain"), "black_sesame": ("黑芝麻", "grain"),
    "noodles": ("挂面", "grain"), "fresh_noodles": ("鲜面条", "grain"),
    "pork_chop": ("猪大排", "meat"), "beef_brisket": ("牛腩", "meat"), "duck": ("鸭肉", "meat"),
    "duck_egg": ("鸭蛋", "egg"), "silver_carp": ("鲢鱼", "meat"), "crucian_carp": ("鲫鱼", "meat"),
    "river_shrimp": ("河虾", "meat"), "grass_carp": ("草鱼", "meat"), "river_crab": ("河蟹", "meat"),
    "pomfret": ("鲳鱼", "meat"), "black_carp": ("青鱼", "meat"), "bream_fish": ("鳊鱼", "meat"),
    "tofu": ("豆腐", "grain"), "tofu_sheets": ("千张", "grain"), "mock_chicken": ("素鸡", "grain"),
    "pear": ("梨", "fruit"), "watermelon": ("西瓜", "fruit"), "grapes": ("葡萄", "fruit"),
    "hami_melon": ("哈密瓜", "fruit"), "pomelo": ("柚子", "fruit"), "strawberry": ("草莓", "fruit"),
    "cherry_tomato": ("小番茄", "veg"), "carrot": ("胡萝卜", "veg"),
    "soybean_sprout": ("黄豆芽", "veg"), "mung_sprout": ("绿豆芽", "veg"),
    "bamboo_shoot": ("冬笋", "veg"), "edamame": ("毛豆", "veg"), "celtuce": ("莴笋", "veg"),
    "water_spinach": ("空心菜", "veg"), "green_bean": ("四季豆", "veg"), "cowpea": ("豇豆", "veg"),
    "amaranth": ("苋菜", "veg"), "wild_rice_stem": ("茭白", "veg"), "luffa": ("丝瓜", "veg"),
    "onion": ("洋葱", "veg"), "hyacinth_bean": ("扁豆", "veg"), "lotus_root": ("莲藕", "veg"),
    "yam": ("山药", "veg"), "lettuce": ("生菜", "veg"), "sweet_potato": ("红薯", "veg"),
    "broccoli": ("西蓝花", "veg"), "pumpkin": ("南瓜", "veg"), "pork_belly": ("五花肉", "meat"),
    "pork_ribs": ("排骨", "meat"), "rape_veg": ("油菜", "veg"), "mackerel": ("鲅鱼", "meat"),
    "brown_sugar": ("红糖", "seasoning")
}

# 一些地方叫法与菜谱不同，保留原始品名供核对
REPORT_NAMES = {
    "牛腱子": "beef_shank", "鲜牛肉": "beef", "鲜羊肉": "lamb", "鸡肉": "chicken",
    "洋白菜": "cabbage", "卷心菜": "cabbage", "菜花": "cauliflower", "后坐肉": "pork_leg",
    "食用盐": "salt", "中等粳米": "rice", "赤豆": "red_bean", "薏仁": "job_tears",
    "面粉（特一）": "flour", "生面": "fresh_noodles", "腿肉（后腿肉）": "pork_leg",
    "大排": "pork_chop", "牛肉（牛腩）": "beef_brisket", "肉鸡": "chicken", "鸭子": "duck",
    "百叶": "tofu_sheets", "长豇豆": "cowpea", "大蒜头": "garlic", "山芋": "sweet_potato",
    "西兰花": "broccoli", "去骨后腿肉": "pork_leg", "大豆": "soybean", "青辣椒": "green_pepper"
}
for food_id, food in FOODS.items():
    REPORT_NAMES[food[0]] = food_id
