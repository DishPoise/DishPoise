"""把按菜谱编号整理的两人份做法转换成应用使用的备料表和分步用量"""

import hashlib
import json
import re
from pathlib import Path


FOLDER = Path(__file__).resolve().parent
GUIDE_FILE = FOLDER / "data" / "beginner_guides.json"
CATALOG_FILE = FOLDER.parent / "frontend" / "data" / "ingredient_aliases.js"
AMOUNT_MARKER = re.compile(r"【([^【】\d]+) (\d+(?:\.\d+)?) 克】")
BASE_SERVINGS = 2

# 烹调中的切法、部位和制品名称，沿用菜价和忌口使用的编号
ALIASES = {
    "去骨鸡腿肉": "鸡腿肉", "猪肉末": "肉末", "熟腊肠": "腊肠", "熟火腿": "火腿",
    "熟火腿肠": "火腿肠", "净鲍鱼肉": "鲍鱼", "蛋液": "鸡蛋", "全蛋液": "鸡蛋",
    "全脂牛奶": "牛奶", "芝士片": "芝士", "熟无糖豆浆": "豆浆",
    "熟白芝麻": "白芝麻", "熟芝麻": "芝麻", "黑胡椒粉": "黑胡椒",
    "葱末": "小葱", "花椒粉": "花椒", "干面条": "挂面", "燕麦片": "燕麦",
    "即食燕麦片": "燕麦", "快熟燕麦片": "燕麦", "中筋面粉": "面粉",
    "细砂糖": "白糖", "方糖": "白糖", "水发香菇": "香菇", "熟猪油": "猪油"
}
WATER_NAMES = ("清水", "开水", "凉开水", "饮用水", "热水", "温水")
# 紫薯和红薯会同时出现在一道菜里，备料和库存要分开记
SEPARATE_FOODS = ("紫薯", "熟米饭", "面包粉", "全麦粉", "熟猪血", "水牛奶")
AVOID_OVERRIDES = {
    "鸡蛋": "egg", "蛋液": "egg", "全蛋液": "egg", "蛋清": "egg", "蛋黄": "egg",
    "松花蛋": "egg", "蛋黄酱": "egg", "猪骨": "pork_loin", "猪皮": "pork_loin",
    "熟猪血": "pork_loin", "肉松": "pork_loin", "熟猪油": "pork_loin",
    "泡野山椒": "green_pepper", "红椒": "green_pepper", "剁椒": "green_pepper",
    "熟辣椒面": "green_pepper"
}


def read_catalog():
    """读取刚生成的食材目录，保持导入和离线复核使用相同编号"""
    tables = {}
    for line in CATALOG_FILE.read_text(encoding="utf-8").splitlines():
        if line.startswith("var "):
            parts = line[4:].split(" = ", 1)
            tables[parts[0]] = json.loads(parts[1].rstrip(";"))
    return tables


GUIDES = json.loads(GUIDE_FILE.read_text(encoding="utf-8"))



def food_id(name, catalog):
    """标准食材沿用现有编号，其余名称生成固定编号"""
    if name in WATER_NAMES:
        return "water"
    standard = ALIASES.get(name, name)
    names = catalog["INGREDIENT_NAME_TO_ID"]
    if standard in names and name not in SEPARATE_FOODS:
        return names[standard]
    digest = hashlib.sha256(name.encode("utf-8"))
    return "ing_" + digest.hexdigest()[:8]


def add_food(foods, name, grams, main, catalog):
    """每次实际投放都计入整菜总量，避免重复维护两张表"""
    key = food_id(name, catalog)
    if key not in foods:
        groups = catalog["INGREDIENT_AVOID_GROUPS"]
        foods[key] = {
            "id": key,
            "avoidGroup": AVOID_OVERRIDES.get(name, groups.get(key, "")),
            "name": name,
            "grams": 0,
            "amountText": "",
            "isMain": name in main
        }
    food = foods[key]
    if food["name"] != name:
        raise ValueError("同一配方的食材编号重复：" + food["name"] + "、" + name)
    food["grams"] = round(food["grams"] + grams, 2)
    return key


def build_step(source, foods, main, catalog):
    """读取正文中的称量标记，生成清晰的文字步骤和按投放顺序排列的克数"""
    text = source["action"]
    amounts = {}
    for match in AMOUNT_MARKER.finditer(text):
        name = match.group(1)
        grams = float(match.group(2))
        key = add_food(foods, name, grams, main, catalog)
        if key in amounts or grams <= 0:
            raise ValueError("请检查本步用量：" + text)
        amounts[key] = grams
    action = AMOUNT_MARKER.sub(r"\1 \2 克", text)
    if "【" in action or "】" in action:
        raise ValueError("用量格式错误：" + text)
    return {
        "title": source["title"],
        "heat": source["heat"],
        "action": action,
        "timerSeconds": source["timerSeconds"],
        "addGrams": amounts,
        "clips": source["clips"],
        "images": []
    }


def apply_guide(recipe, catalog):
    """用家用版替换跟做步骤，保留来源、原始编号和原方链接"""
    guide = GUIDES[recipe["id"]]
    if guide["name"] != recipe["name"]:
        raise ValueError("编号对应的菜名已改变：" + recipe["name"])
    foods = {}
    steps = []
    for source in guide["steps"]:
        steps.append(build_step(source, foods, guide["main"], catalog))

    # 主料先列，余下的配料和调味品按首次使用的顺序排列
    ingredients = []
    for name in guide["main"]:
        ingredients.append(foods[food_id(name, catalog)])
    for food in foods.values():
        if not food["isMain"]:
            ingredients.append(food)
    recipe["ingredients"] = ingredients
    recipe["steps"] = steps
    recipe["baseServings"] = BASE_SERVINGS
    recipe["cookMinutes"] = guide["cookMinutes"]
    recipe["guideNote"] = guide.get("note", "")
    recipe["servingAmountsVerified"] = False
    recipe["reviewReason"] = ""
    recipe["cookable"] = True
    recipe["notes"] = ["两人份家用改编，时间含备料和等待"]
    if recipe["guideNote"]:
        recipe["notes"].append(recipe["guideNote"])
