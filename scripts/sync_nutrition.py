"""从 USDA FoodData Central 的 SR Legacy 原始压缩包提取每百克可食部营养值"""

import csv
import hashlib
import io
import json
import sys
import zipfile
from pathlib import Path

TARGET = Path(__file__).resolve().parents[1] / "frontend/data/nutrition_table.js"
ARCHIVE = "FoodData_Central_sr_legacy_food_csv_2018-04"
CHECKSUM = "b80817294b8850530aaedf2e515c02593b1824f763a0ff356e5c2081643e6fd0"
DECLARATION = "var NUTRITION_PER_100G = "
SOURCE_NOTICE = """=== USDA FoodData Central · SR Legacy (April 2018) ===
Source: https://fdc.nal.usda.gov/download-datasets/
Dataset: FoodData_Central_sr_legacy_food_csv_2018-04.zip"""
# SR Legacy 中 1008 是千卡，其余三项的单位是克
NUTRIENTS = {"1008": "kcal", "1003": "protein", "1005": "carbs", "1004": "fat"}
# 左边是可回查的 FDC 编号，熟饭、干米和同种原料的不同加工方式分开收录
FOODS = {
    "168930": ("cooked_rice", "熟米饭"),
    "168875": ("cooked_brown_rice", "熟糙米饭"),
    "169706": ("brown_rice", "糙米"),
    "168917": ("cooked_quinoa", "熟藜麦"),
    "168874": ("quinoa", "藜麦"),
    "173757": ("cooked_chickpeas", "熟鹰嘴豆"),
    "170420": ("cooked_peas", "熟豌豆"),
    "169999": ("cooked_corn", "熟玉米粒"),
    "173728": ("cooked_red_bean", "熟红豆"),
    "174257": ("cooked_mung_bean", "熟绿豆"),
    "168927": ("pasta", "意大利面"),
    "174924": ("bread", "吐司"),
    "172688": ("wheat_bread", "全麦面包"),
    "168896": ("bread_flour", "面包粉"),
    "168893": ("wheat_flour", "全麦粉"),
    "169723": ("cake_flour", "低筋面粉"),
    "169695": ("corn_flour", "玉米粉"),
    "169714": ("rice_flour", "大米粉"),
    "170286": ("buckwheat", "荞麦"),
    "169717": ("tapioca", "干西米"),
    "169977": ("red_cabbage", "紫甘蓝"),
    "169226": ("dandelion", "食用蒲公英"),
    "168436": ("dry_shiitake", "干香菇"),
    "168222": ("pork_leg", "猪后腿肉"),
    "169907": ("dried_longan", "桂圆肉"),
    "168152": ("dried_jujube", "红枣"),
    "170164": ("chestnut", "板栗仁"),
    "170166": ("cooked_chestnut", "熟栗仁"),
    "170556": ("pumpkin_seed", "南瓜子仁"),
    "170554": ("chia", "奇亚籽"),
    "170162": ("cashew", "腰果"),
    "170567": ("almond", "扁桃仁"),
    "170170": ("coconut_flakes", "椰蓉"),
    "170172": ("coconut_milk", "椰浆"),
    "174831": ("coconut_water", "椰子水"),
    "171705": ("avocado", "牛油果"),
    "169910": ("mango", "芒果"),
    "167762": ("strawberry", "草莓"),
    "167765": ("watermelon", "西瓜"),
    "174683": ("grapes", "葡萄"),
    "168153": ("kiwi", "猕猴桃"),
    "171711": ("blueberry", "蓝莓"),
    "167747": ("lemon_juice", "柠檬汁"),
    "168156": ("lime_juice", "青柠汁"),
    "169947": ("pineapple_juice", "菠萝汁"),
    "169109": ("passion_juice", "百香果汁"),
    "170845": ("mozzarella", "马苏里拉奶酪"),
    "170859": ("cream", "淡奶油"),
    "173418": ("cream_cheese", "奶油奶酪"),
    "173430": ("unsalted_butter", "无盐黄油"),
    "171275": ("condensed_milk", "甜炼乳"),
    "171276": ("evaporated_milk", "淡奶"),
    "171284": ("plain_yogurt", "原味酸奶"),
    "173454": ("milk_powder", "全脂奶粉"),
    "171890": ("coffee", "咖啡液"),
    "174852": ("cola", "可乐"),
    "168746": ("beer", "啤酒"),
    "173647": ("water", "清水"),
    "169593": ("cocoa", "可可粉"),
    "170272": ("dark_chocolate", "黑巧克力"),
    "167995": ("marshmallow", "棉花糖"),
    "169640": ("honey", "蜂蜜"),
    "169656": ("sugar_powder", "糖粉"),
    "168833": ("brown_sugar", "红糖"),
    "169661": ("maple_syrup", "枫糖浆"),
    "169660": ("malt_syrup", "麦芽糖浆"),
    "172803": ("baking_powder", "泡打粉"),
    "175040": ("baking_soda", "小苏打"),
    "175043": ("dry_yeast", "干酵母"),
    "169599": ("gelatin", "吉利丁粉"),
    "170931": ("black_pepper", "黑胡椒粉"),
    "170933": ("white_pepper", "白胡椒粉"),
    "170932": ("chili_powder", "辣椒粉"),
    "170923": ("cumin", "孜然粒"),
    "170924": ("curry", "咖喱粉"),
    "170917": ("bay_leaf", "香叶"),
    "171320": ("cinnamon_powder", "肉桂粉"),
    "172231": ("turmeric", "姜黄粉"),
    "171328": ("oregano", "牛至碎"),
    "174529": ("oyster_sauce", "蚝油"),
    "174531": ("fish_sauce", "鱼露"),
    "171009": ("mayonnaise", "蛋黄酱"),
    "170189": ("sesame_paste", "芝麻酱"),
    "172470": ("peanut_butter", "无盐花生酱"),
    "171412": ("coconut_oil", "椰子油"),
    "168556": ("ketchup", "番茄沙司"),
    "170459": ("tomato_puree", "纯番茄膏")
}


def read_nutrients(archive):
    """直接读取压缩包中的营养长表，不解压其他文件，也不将空值补零"""
    records = {}
    with archive.open(ARCHIVE + "/food_nutrient.csv") as stream:
        reader = csv.DictReader(io.TextIOWrapper(stream, encoding="utf-8-sig"))
        for row in reader:
            code = row["fdc_id"]
            field = NUTRIENTS.get(row["nutrient_id"])
            if code not in FOODS or not field:
                continue
            value = float(row["amount"])
            if not 0 <= value <= 900 or (field != "kcal" and value > 100):
                raise ValueError("营养值异常 " + code)
            records.setdefault(code, {})[field] = value
    return records


def save_table(table):
    """两条导入路径使用同一个字段顺序、单位和文件格式"""
    header = "/* 每 100 克可食部，能量用千卡，其余用克。FDC 编号来自 USDA SR Legacy */\n"
    output = header + DECLARATION + json.dumps(table, ensure_ascii=False, indent=2) + ";\n"
    TARGET.write_bytes(output.encode("utf-8"))


def save_chinese_foods(chinese):
    """原菜谱导入器只负责更新本地成分表，禁止静默丢掉其他来源的记录"""
    content = TARGET.read_text(encoding="utf-8")
    previous = json.loads(content.split(DECLARATION)[1].rstrip(";\n"))
    merged = dict(chinese)
    for code, food in FOODS.items():
        key = food[0]
        if key in merged or previous[key]["foodCode"] != "FDC:" + code:
            raise ValueError("营养编号不一致 " + key)
        merged[key] = previous[key]
    save_table(merged)


def import_foods(path):
    """仅更新清单指定的条目，保留原有食物成分表和每个条目的来源编号"""
    if hashlib.sha256(path.read_bytes()).hexdigest() != CHECKSUM:
        raise ValueError("请使用 SR Legacy 2018 年 4 月的 CSV 压缩包")
    with zipfile.ZipFile(path) as archive:
        records = read_nutrients(archive)
    content = TARGET.read_text(encoding="utf-8")
    table = json.loads(content.split(DECLARATION)[1].rstrip(";\n"))
    for code, food in FOODS.items():
        key, name = food
        if key in table and table[key]["foodCode"] != "FDC:" + code:
            raise ValueError("已有其他来源的记录 " + name)
        row = {"name": name}
        for field in NUTRIENTS.values():
            row[field] = records[code][field]
        row["foodCode"] = "FDC:" + code
        table[key] = row
    save_table(table)
    print("USDA 条目", len(FOODS), "成分表总数", len(table))


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("用法：python -B scripts/sync_nutrition.py " + ARCHIVE + ".zip")
    import_foods(Path(sys.argv[1]))
