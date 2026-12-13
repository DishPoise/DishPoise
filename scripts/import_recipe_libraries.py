"""将所有核验通过的开源菜谱与《中国食物成分表》统一构建为双层结构与按需档案"""

import csv
import hashlib
import json
import re
from pathlib import Path
from tempfile import gettempdir
from urllib.parse import quote, unquote
from urllib.request import Request, urlopen
from zipfile import ZipFile

import import_howtocook
import recipe_vocab_data
from recipe_quality import clean_food_rows
from recipe_review import review_recipes

ROOT_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT_DIR / "frontend" / "data"
TEMP_DIR = Path(gettempdir())

CURATED_OUTPUT_FILE = DATA_DIR / "recipe_curated_library.js"
SEARCH_POOL_OUTPUT_FILE = DATA_DIR / "recipe_search_pool.js"
HISTORICAL_JSON_FILE = DATA_DIR / "recipe_historical_archive.json"
NUTRITION_OUTPUT_FILE = DATA_DIR / "nutrition_table.js"
KITCHEN_UNITS_OUTPUT_FILE = DATA_DIR / "kitchen_units.js"
INGREDIENT_ALIASES_OUTPUT_FILE = DATA_DIR / "ingredient_aliases.js"
LICENSE_OUTPUT_FILE = DATA_DIR / "recipe_source_licenses.txt"

LEGACY_FILES_TO_REMOVE = [
    DATA_DIR / "recipe_libraries.js",
    DATA_DIR / "howtocook_recipes.js",
    DATA_DIR / "howtocook_license.txt",
    DATA_DIR / "sandwich-recipes-license.txt",
    DATA_DIR / "sichuan-cookbook-license.txt"
]

SICHUAN_COMMIT = "f6eab2d05369d81b16cad816cdcfe37084baa0a4"
SANDWICH_COMMIT = "65c3cf98028b9b2c119b8851f143d74416695d59"
HISTORICAL_COMMIT = "c5b6454d7cce7ebadd1c6e977aa7d62c421d1a9c"
YUNYOUJUN_COMMIT = "c3f47baf914e6cbcf4f668b67a160828b542da43"
NUTRITION_COMMIT = "d15675c27582748307023b7ee7aca2a63fc52756"
XCF_COMMIT = "413b15ea4e70e0cc9effb4b7ad65aaee646a4964"

SICHUAN_ARCHIVE = TEMP_DIR / "zaowei-sichuan.zip"
SANDWICH_ARCHIVE = TEMP_DIR / "zaowei-sandwiches.zip"
HISTORICAL_CSV = TEMP_DIR / "zaowei-ancient-recipes.csv"
FOOD_COMP_CSV = TEMP_DIR / "zaowei-food-composition.csv"
COOK_RECIPE_CSV = TEMP_DIR / "zaowei-cook-recipe.csv"
COOK_AMOUNTS_JSON = TEMP_DIR / "zaowei-cook-amounts.json"
COOK_ALIASES_JSON = TEMP_DIR / "zaowei-cook-aliases.json"
COOK_FOOD_JSON = TEMP_DIR / "zaowei-cook-food.json"
COOK_LICENSE_TXT = TEMP_DIR / "zaowei-cook-license.txt"
XCF_CACHE_JSONL = TEMP_DIR / "zaowei-xcf-1500.jsonl"
SICHUAN_LICENSE_CACHE = TEMP_DIR / "zaowei-sichuan-license.txt"
SANDWICH_LICENSE_CACHE = TEMP_DIR / "zaowei-sandwich-license.txt"

SICHUAN_DOWNLOAD_URL = "https://codeload.github.com/neo954/sichuan-cookbook/zip/" + SICHUAN_COMMIT
SANDWICH_DOWNLOAD_URL = "https://codeload.github.com/Sandwich-Zone/sandwiches/zip/" + SANDWICH_COMMIT
HISTORICAL_DOWNLOAD_URL = "https://raw.githubusercontent.com/xiaoyangyyy/chinese-ancient-recipes/" + HISTORICAL_COMMIT + "/data/%E5%8F%A4%E8%8F%9C%E8%B0%B1.csv"
FOOD_COMP_URL = "https://raw.githubusercontent.com/Sanotsu/china-food-composition-data/" + NUTRITION_COMMIT + "/json_data_v3_20260825_qwen38max_kimi_k3_fixed_en/food_composition_full.csv"
COOK_RECIPE_URL = "https://raw.githubusercontent.com/YunYouJun/cook/" + YUNYOUJUN_COMMIT + "/packages/data/recipe.csv"
COOK_AMOUNTS_URL = "https://raw.githubusercontent.com/YunYouJun/cook/" + YUNYOUJUN_COMMIT + "/packages/data/recipe-amounts.json"
COOK_ALIASES_URL = "https://raw.githubusercontent.com/YunYouJun/cook/" + YUNYOUJUN_COMMIT + "/packages/data/aliases.json"
COOK_FOOD_URL = "https://raw.githubusercontent.com/YunYouJun/cook/" + YUNYOUJUN_COMMIT + "/packages/data/food.json"
COOK_LICENSE_URL = "https://raw.githubusercontent.com/YunYouJun/cook/" + YUNYOUJUN_COMMIT + "/LICENSE"
XCF_STREAM_URL = "https://huggingface.co/datasets/xzm1999/XiaChuFang_Recipe_Corpus/resolve/" + XCF_COMMIT + "/recipe_corpus_full.json"

DOWNLOAD_TIMEOUT_SECONDS = 45
TARGET_XCF_COUNT = 1500
EXPECTED_HOWTOCOOK_COUNT = 374
EXPECTED_SICHUAN_COUNT = 312
EXPECTED_SANDWICH_COUNT = 9
EXPECTED_CURATED_COUNT = 695
EXPECTED_HISTORICAL_COUNT = 4923

SICHUAN_COPYRIGHT = "Copyright (c) 2023--2025 Quux System and Technology. All rights reserved."
SANDWICH_LICENSE_MARKER = "CC0 1.0 Universal"
TEX_SLASH = chr(92)
TEX_STEP_PREFIX = TEX_SLASH + "step"
TEX_INGREDIENT_PREFIX = TEX_SLASH + "ingredient{"
TEX_RECIPE_PREFIX = TEX_SLASH + "begin{recipe"

SANDWICH_TITLE_PATTERN = re.compile(r"^#\s+(.+)$", re.M)
SANDWICH_STEP_PATTERN = re.compile(r"^\d+[.]\s*(.+)$")
EXACT_WEIGHT_PATTERN = re.compile(r"([0-9]+(?:\.[0-9]+)?)\s*(kg|g|克|千克|公斤|斤|两|ml|毫升)\b", re.I)
LEAD_AMOUNT_PATTERN = re.compile(r"^([0-9一二两三四五六七八九十半./~～-]+(?:\s*(?:个|只|根|片|瓣|把|勺|汤匙|茶匙|碗|杯|盒|袋|块|条|颗|kg|g|克|千克|公斤|斤|两|ml|毫升)))\s*(.+)$", re.I)
TAIL_AMOUNT_PATTERN = re.compile(r"^(.+?)\s+([0-9一二两三四五六七八九十半适量少许许些./~～-]+.*)$")
SINGLE_MINUTE_PATTERN = re.compile(r"(\d+)\s*分钟")
SECOND_PATTERN = re.compile(r"(\d+)\s*秒")
FIRE_PATTERN = re.compile(r"中大火|中小火|大火|中火|小火|微火")
SINGLE_SERVING_PATTERN = re.compile(r"(?:每份|一份)?[^0-9]*?([1-9])\s*(?:人食用|个人食用|个人吃|人份)")
VALID_DISH_NAME_PATTERN = re.compile(r"^[\u4e00-\u9fff0-9A-Za-z·（）()]+$")

XCF_BAD_NAME_WORDS = [
    "微信", "淘宝", "公众号", "微博", "打卡", "作业", "交作业",
    "测试", "凑数", "合集", "选购", "怎么挑", "如何保存", "教程贴"
]
XCF_TRIVIAL_STEP_WORDS = [
    "完成", "开动", "拍照", "成品", "开吃", "交作业", "摆盘", "美美哒", "享用"
]
WATER_LIKE_LIQUIDS = {
    "soy_sauce", "dark_soy", "vinegar", "cooking_wine", "milk", "beer", "cola"
}
FLAVOR_WORDS = {
    "酸甜": "酸 醋 糖醋 番茄",
    "香辣": "辣椒 花椒 辣 麻辣 豆瓣",
    "咸鲜": "酱油 生抽 蚝油 咸鲜 酱",
    "清淡": "清淡 清水 清蒸 水煮 白灼 蒸",
    "下饭": "下饭 拌饭 酱汁 红烧 鱼香",
    "快手": "快手 快炒 几分钟",
    "锅气": "锅气 爆炒 猛火 干煸"
}


def create_stable_id(source, relative_path):
    """将来源与唯一标识字符串转为固定短编号"""
    full_path = source + "/" + relative_path
    digest = hashlib.sha256(full_path.encode("utf-8"))
    return source + "_" + digest.hexdigest()[:16]


def ensure_source_file(source_url, destination_path):
    """缺少本地临时缓存时从锁定地址下载来源文件"""
    if destination_path.is_file():
        return
    request = Request(source_url, headers={"User-Agent": "ZaoWeiRecipeBuilder/1.0"})
    with urlopen(request, timeout=DOWNLOAD_TIMEOUT_SECONDS) as response:
        source_bytes = response.read()
    destination_path.write_bytes(source_bytes)


def normalize_dish_key(raw_name):
    """去掉菜名中的括号附注和空格，便于去重和匹配视频"""
    text = str(raw_name or "").strip()
    text = re.sub(r"[（(][^）)]*[）)]", "", text)
    text = re.sub(r"的做法$", "", text)
    text = re.sub(r"[\s·、，,!！?？:：\"'“”]+", "", text)
    return text.lower()


def parse_nutrition_number(raw_value):
    """将食物成分表文本数值转换为浮点数，微量 Tr 与缺失标记转为 0"""
    text = str(raw_value or "").strip()
    if not text or text == "—" or text == "-" or text.lower() == "tr":
        return 0.0
    cleaned = text.replace("*", "").strip()
    try:
        return round(float(cleaned), 1)
    except ValueError:
        return 0.0


def load_food_composition_by_code():
    """读取并按食物编码索引《中国食物成分表标准版（第6版）》"""
    ensure_source_file(FOOD_COMP_URL, FOOD_COMP_CSV)
    by_code = {}
    with FOOD_COMP_CSV.open("r", encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        for row in reader:
            code = str(row.get("foodCode") or "").strip()
            if code:
                by_code[code] = row
    return by_code


def build_nutrition_table():
    """合并基础 16 项与从成分表精确核验的 140+ 项家常食材营养数据"""
    table = {}
    for ing_id, row in recipe_vocab_data.BASE_NUTRITION_TABLE.items():
        table[ing_id] = dict(row)

    by_code = load_food_composition_by_code()
    for entry in recipe_vocab_data.EXTRA_CSV_ITEM_LIST:
        ing_id = entry[0]
        display_name = entry[1]
        food_code = entry[2]
        csv_row = by_code.get(food_code)
        if csv_row is None:
            raise ValueError("成分表缺失预设编码：" + food_code + " (" + display_name + ")")
        kcal = int(round(parse_nutrition_number(csv_row.get("energyKCal"))))
        protein = parse_nutrition_number(csv_row.get("protein"))
        carbs = parse_nutrition_number(csv_row.get("CHO"))
        fat = parse_nutrition_number(csv_row.get("fat"))
        table[ing_id] = {
            "name": display_name,
            "kcal": kcal,
            "protein": protein,
            "carbs": carbs,
            "fat": fat,
            "foodCode": food_code
        }
    return table


def build_kitchen_units_table():
    """合并基础量具与扩展常见食材实物换算规则"""
    units = {}
    for ing_id, rule in recipe_vocab_data.BASE_KITCHEN_UNITS.items():
        units[ing_id] = dict(rule)
    for ing_id, rule in recipe_vocab_data.EXTRA_KITCHEN_UNITS.items():
        units[ing_id] = dict(rule)
    return units


def build_ingredient_vocab(nutrition_table):
    """结合食用手册别名表生成标准食材目录、别名映射、反查表与忌口大类"""
    ensure_source_file(COOK_ALIASES_URL, COOK_ALIASES_JSON)
    ensure_source_file(COOK_FOOD_URL, COOK_FOOD_JSON)
    raw_aliases = json.loads(COOK_ALIASES_JSON.read_text(encoding="utf-8"))

    alias_map = {
        "西红柿": "番茄",
        "西兰花": "西蓝花",
        "马铃薯": "土豆",
        "鸡中翅": "鸡翅",
        "翅中": "鸡翅",
        "生粉": "玉米淀粉",
        "卷心菜": "包菜",
        "圆白菜": "包菜",
        "蕹菜": "空心菜"
    }
    for alias_key, target_name in raw_aliases.items():
        clean_alias = str(alias_key).strip()
        clean_target = str(target_name).strip()
        if clean_alias and clean_target and clean_alias not in alias_map:
            alias_map[clean_alias] = clean_target

    name_to_id = {}
    id_to_name = {}
    for ing_id, row in nutrition_table.items():
        id_to_name[ing_id] = row["name"]
        name_to_id[row["name"]] = ing_id
    for item in recipe_vocab_data.EXTRA_CULINARY_INGREDIENTS:
        ing_id = item[0]
        ing_name = item[1]
        id_to_name[ing_id] = ing_name
        if ing_name not in name_to_id:
            name_to_id[ing_name] = ing_id
    for keyword_pair in recipe_vocab_data.INGREDIENT_MATCH_KEYWORDS:
        kw = keyword_pair[0]
        ing_id = keyword_pair[1]
        if kw not in name_to_id:
            name_to_id[kw] = ing_id

    catalog = []
    seen_ids = set()
    for ing_id, ing_name in id_to_name.items():
        if ing_id in seen_ids:
            continue
        seen_ids.add(ing_id)
        avoid_group = recipe_vocab_data.INGREDIENT_AVOID_GROUPS.get(ing_id, "")
        catalog.append({
            "id": ing_id,
            "name": ing_name,
            "avoidGroup": avoid_group
        })

    return {
        "catalog": catalog,
        "aliasMap": alias_map,
        "nameToId": name_to_id,
        "idToName": id_to_name,
        "avoidGroups": dict(recipe_vocab_data.INGREDIENT_AVOID_GROUPS)
    }


def resolve_canonical_ingredient_id(raw_name, vocab):
    """优先用较长的食材名称匹配标准编号"""
    clean_name = str(raw_name or "").strip()
    name_to_id = vocab["nameToId"]
    if clean_name in name_to_id:
        return name_to_id[clean_name]

    for keyword_pair in recipe_vocab_data.INGREDIENT_MATCH_KEYWORDS:
        kw = keyword_pair[0]
        ing_id = keyword_pair[1]
        if kw in clean_name:
            return ing_id

    alias_map = vocab["aliasMap"]
    if clean_name in alias_map:
        mapped_name = alias_map[clean_name]
        if mapped_name in name_to_id:
            return name_to_id[mapped_name]

    digest = hashlib.sha256(clean_name.encode("utf-8"))
    return "ing_" + digest.hexdigest()[:8]


def resolve_avoid_group(canonical_id, raw_name):
    """判定食材所属忌口大类（如五花肉归入猪肉类、草鱼归入鱼类），其余返回空字符串"""
    avoid_groups = recipe_vocab_data.INGREDIENT_AVOID_GROUPS
    if canonical_id in avoid_groups:
        return avoid_groups[canonical_id]
    clean_name = str(raw_name or "")
    if "猪" in clean_name or "排骨" in clean_name or "五花肉" in clean_name or "里脊" in clean_name:
        return "pork_loin"
    if "鱼" in clean_name and "鱼露" not in clean_name and "鱼香" not in clean_name:
        return "sea_bass"
    if "虾" in clean_name:
        return "shrimp"
    if "青椒" in clean_name or "辣椒" in clean_name or "小米椒" in clean_name:
        return "green_pepper"
    if "蒜" in clean_name:
        return "garlic"
    if "鸡蛋" in clean_name or "鸭蛋" in clean_name or "皮蛋" in clean_name or "蛋" == clean_name:
        return "egg"
    return ""


def parse_exact_grams(amount_text, canonical_id):
    """将标有重量单位或常见液体毫升数的用量换算为克"""
    text = str(amount_text or "").strip()
    if not text:
        return [None, "source"]
    if re.search(r"\d\s*[-~～至到]\s*\d", text):
        return [None, "source"]
    match = EXACT_WEIGHT_PATTERN.search(text)
    if match is None:
        return [None, "source"]
    value = float(match.group(1))
    unit = match.group(2).lower()
    if unit == "g" or unit == "克":
        return [round(value, 1), "g"]
    if unit == "kg" or unit == "千克" or unit == "公斤":
        return [round(value * 1000.0, 1), "g"]
    if unit == "斤":
        return [round(value * 500.0, 1), "g"]
    if unit == "两":
        return [round(value * 50.0, 1), "g"]
    if unit == "ml" or unit == "毫升":
        if canonical_id in ("cooking_oil", "rapeseed_oil", "olive_oil", "sesame_oil", "chili_oil"):
            return [round(value * 0.92, 1), "g"]
        if canonical_id in WATER_LIKE_LIQUIDS:
            return [round(value * 1.0, 1), "g"]
    return [None, "source"]


def create_taste_tags(name, source_text):
    """从菜名和步骤中提取风味标签"""
    tags = []
    for label, words_text in FLAVOR_WORDS.items():
        words = words_text.split(" ")
        for word in words:
            if word in name or word in source_text:
                tags.append(label)
                break
    return tags


def create_taste_vector(tags, name, ingredients):
    """根据风味标签和调味料计算五项口味分值"""
    vector = {"savory": 60, "spicy": 25, "sweetSour": 28, "light": 58, "wokAroma": 45}
    joined = " ".join(tags) + " " + name
    ing_names = []
    for item in ingredients:
        ing_names.append(item.get("name", ""))
    ing_joined = " ".join(ing_names)

    if "香辣" in joined or "麻辣" in joined or "辣椒" in ing_joined or "花椒" in ing_joined or "豆瓣" in ing_joined:
        vector["spicy"] = 82
        vector["light"] = 36
        vector["wokAroma"] = 78
    if "酸甜" in joined or "糖醋" in joined or "番茄" in ing_joined or "醋" in ing_joined:
        vector["sweetSour"] = 78
    if "咸鲜" in joined or "下饭" in joined or "生抽" in ing_joined or "蚝油" in ing_joined:
        vector["savory"] = 76
    if "清淡" in joined or "蒸" in name or "水煮" in name or "凉拌" in name:
        vector["light"] = 86
        vector["spicy"] = 18
    if "锅气" in joined or "炒" in name or "煸" in name:
        vector["wokAroma"] = 76
    return vector


def evaluate_has_nutrition_data(ingredients, base_servings, serving_verified, nutrition_table):
    """仅当菜谱份数已核实且全部主料均具精确克重并命中成分表（总热量大于0）时才标记可计算营养"""
    if not serving_verified or not base_servings or base_servings <= 0:
        return False
    kcal_sum = 0.0
    main_count = 0
    main_covered = 0
    for item in ingredients:
        is_main = bool(item.get("isMain"))
        grams = item.get("grams")
        ing_id = item.get("id")
        nutrient = nutrition_table.get(ing_id)
        if is_main:
            main_count = main_count + 1
            if grams is None or grams <= 0 or nutrient is None:
                return False
            main_covered = main_covered + 1
        if grams is not None and grams > 0 and nutrient is not None:
            kcal_sum = kcal_sum + (float(nutrient["kcal"]) * float(grams) / 100.0)
    if main_count == 0 or main_covered != main_count:
        return False
    return kcal_sum > 0


def restore_full_step_title(title_text, action_text):
    """当缓存的步骤标题末尾带截断省略号时，从完整动作首句还原完整标题"""
    if not title_text:
        return "制作步骤"
    if title_text.endswith("…") and action_text:
        prefix = title_text[:-1]
        if prefix and action_text.startswith(prefix):
            parts = re.split(r"[，。；：、！?？\n]", action_text, maxsplit=1)
            restored = parts[0].strip()
            if len(restored) >= len(prefix):
                return restored
    return title_text


def normalize_step(source_step):
    """生成精简统一格式的单步烹饪指令（5 个核心字段）"""
    action_text = str(source_step.get("action") or "").strip()
    raw_title = str(source_step.get("title") or "").strip()
    full_title = restore_full_step_title(raw_title, action_text)
    return {
        "title": full_title,
        "heat": str(source_step.get("heat") or "").strip(),
        "action": action_text,
        "timerSeconds": int(source_step.get("timerSeconds") or 0),
        "images": list(source_step.get("images") or [])
    }


def normalize_ingredient(source_ing, vocab):
    """生成食材条目，分别记录食材编号和忌口分组"""
    name = str(source_ing.get("name") or "").strip()
    canonical_id = resolve_canonical_ingredient_id(name, vocab)
    avoid_group = resolve_avoid_group(canonical_id, name)
    amount_text = str(source_ing.get("amountText") or "").strip()

    grams = source_ing.get("grams")
    if grams is None and amount_text:
        parsed = parse_exact_grams(amount_text, canonical_id)
        grams = parsed[0]

    if grams is not None:
        grams = round(float(grams), 1)
        if grams <= 0:
            grams = None

    return {
        "id": canonical_id,
        "avoidGroup": avoid_group,
        "name": name,
        "grams": grams,
        "amountText": amount_text,
        "isMain": bool(source_ing.get("isMain"))
    }


def normalize_unified_recipe(raw_recipe, vocab, nutrition_table):
    """输出字段完全一致的精简统一菜谱对象"""
    recipe_id = raw_recipe["id"]
    name = str(raw_recipe["name"]).strip()
    base_servings = raw_recipe.get("baseServings")
    if base_servings is not None and base_servings <= 0:
        base_servings = None
    serving_verified = bool(raw_recipe.get("servingAmountsVerified", False))

    ingredients = []
    raw_ings = raw_recipe.get("ingredients", [])
    for idx in range(len(raw_ings)):
        item = dict(raw_ings[idx])
        if "isMain" not in item:
            item["isMain"] = idx < 2
        ingredients.append(normalize_ingredient(item, vocab))

    steps = []
    raw_steps = raw_recipe.get("steps", [])
    for raw_step in raw_steps:
        steps.append(normalize_step(raw_step))

    variants = []
    raw_variants = raw_recipe.get("variants", [])
    for raw_v in raw_variants:
        v_steps = []
        for raw_v_step in raw_v.get("steps", []):
            v_steps.append(normalize_step(raw_v_step))
        variants.append({"id": raw_v["id"], "name": raw_v["name"], "steps": v_steps})

    tags = list(raw_recipe.get("flavorTags") or [])
    taste_vec = raw_recipe.get("tasteVector")
    if not taste_vec:
        taste_vec = create_taste_vector(tags, name, ingredients)

    has_nutrition = evaluate_has_nutrition_data(ingredients, base_servings, serving_verified, nutrition_table)
    source_type = raw_recipe.get("sourceType", "community")
    cookable = bool(raw_recipe.get("cookable", len(steps) > 0))
    if source_type == "historical":
        cookable = False

    original_ingredients = str(raw_recipe.get("originalIngredients") or "")
    original_method = str(raw_recipe.get("originalMethod") or "")
    if len(steps) > 0:
        original_ingredients = ""
        original_method = ""

    return {
        "id": recipe_id,
        "name": name,
        "aliases": list(raw_recipe.get("aliases") or []),
        "image": str(raw_recipe.get("image") or ""),
        "category": str(raw_recipe.get("category") or "家常菜"),
        "categoryGroup": str(raw_recipe.get("categoryGroup") or "home_cooking"),
        "sourceType": source_type,
        "sourceName": str(raw_recipe.get("sourceName") or ""),
        "sourceUrl": str(raw_recipe.get("sourceUrl") or ""),
        "licenseId": str(raw_recipe.get("licenseId") or ""),
        "licenseNotice": str(raw_recipe.get("licenseNotice") or ""),
        "cookable": cookable,
        "videoId": str(raw_recipe.get("videoId") or ""),
        "tools": list(raw_recipe.get("tools") or []),
        "methods": list(raw_recipe.get("methods") or []),
        "flavorTags": tags,
        "tasteVector": taste_vec,
        "hasNutritionData": has_nutrition,
        "difficulty": raw_recipe.get("difficulty"),
        "difficultyLabel": str(raw_recipe.get("difficultyLabel") or "参考做法"),
        "cookMinutes": raw_recipe.get("cookMinutes"),
        "baseServings": base_servings,
        "servingAmountsVerified": serving_verified,
        "ingredients": ingredients,
        "steps": steps,
        "variants": variants,
        "photos": list(raw_recipe.get("photos") or []),
        "notes": list(raw_recipe.get("notes") or []),
        "originalAmountLines": list(raw_recipe.get("originalAmountLines") or raw_recipe.get("amountLines") or []),
        "originalIngredients": original_ingredients,
        "originalMethod": original_method
    }


def load_yunyoujun_reference():
    """读取食用手册的 906 条视频索引、233 条解析克重和 MIT 许可证"""
    ensure_source_file(COOK_RECIPE_URL, COOK_RECIPE_CSV)
    ensure_source_file(COOK_AMOUNTS_URL, COOK_AMOUNTS_JSON)
    ensure_source_file(COOK_LICENSE_URL, COOK_LICENSE_TXT)

    amounts_doc = json.loads(COOK_AMOUNTS_JSON.read_text(encoding="utf-8"))
    amounts_by_id = amounts_doc.get("recipes", {})
    csv_rows = []
    by_exact_name = {}
    by_howtocook_relpath = {}

    with COOK_RECIPE_CSV.open("r", encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        for row in reader:
            csv_rows.append(row)
            bv = str(row.get("bv") or "").strip()
            name_key = normalize_dish_key(row.get("name", ""))
            if bv and name_key and name_key not in by_exact_name:
                by_exact_name[name_key] = bv
            link = str(row.get("link") or "").strip()
            if "/dishes/" in link:
                rel_part = unquote(link.split("/dishes/", 1)[1])
                by_howtocook_relpath["dishes/" + rel_part] = {
                    "id": str(row.get("id") or "").strip(),
                    "bv": bv,
                    "tools": row.get("tools", ""),
                    "methods": row.get("methods", "")
                }

    return {
        "rows": csv_rows,
        "amountsById": amounts_by_id,
        "byExactName": by_exact_name,
        "byHowToCookPath": by_howtocook_relpath
    }


def extract_serving_and_quantities_from_yunyoujun(amounts_entry):
    """从食用手册的公式中读取标明的克重和份数"""
    if not amounts_entry:
        return [None, False, {}]

    base_servings = None
    evidences = amounts_entry.get("servingEvidence", [])
    for ev in evidences:
        ev_text = str(ev.get("text") or "")
        if re.search(r"\d\s*[-~～至到]\s*\d", ev_text):
            base_servings = None
            break
        hit = SINGLE_SERVING_PATTERN.search(ev_text)
        if hit is not None:
            base_servings = int(hit.group(1))
            break

    per_serving_quantities = {}
    uses_servings_multiplier = False
    for q in amounts_entry.get("quantities", []):
        q_name = str(q.get("name") or "").strip()
        formula = q.get("formula")
        if not q_name or not isinstance(formula, dict):
            continue
        op = formula.get("op")
        if op == "literal":
            unit = str(formula.get("unit") or "").lower()
            lower = formula.get("lower")
            upper = formula.get("upper")
            if lower is not None and upper is None and unit in ("g", "克", "kg", "千克", "ml", "毫升"):
                val = float(lower)
                if unit in ("kg", "千克"):
                    val = val * 1000.0
                parsed_unit = "g"
                if unit in ("ml", "毫升"):
                    parsed_unit = unit
                per_serving_quantities[q_name] = [val, parsed_unit, False]
        elif op == "multiply":
            args = formula.get("args", [])
            if len(args) == 2 and isinstance(args[0], dict) and isinstance(args[1], dict):
                if args[1].get("op") == "servings" and args[0].get("op") == "literal":
                    lit = args[0]
                    unit = str(lit.get("unit") or "").lower()
                    lower = lit.get("lower")
                    upper = lit.get("upper")
                    if lower is not None and upper is None and unit in ("g", "克", "kg", "千克", "ml", "毫升"):
                        val = float(lower)
                        if unit in ("kg", "千克"):
                            val = val * 1000.0
                        parsed_unit = "g"
                        if unit in ("ml", "毫升"):
                            parsed_unit = unit
                        per_serving_quantities[q_name] = [val, parsed_unit, True]
                        uses_servings_multiplier = True

    if uses_servings_multiplier:
        return [1, True, per_serving_quantities]
    if base_servings is not None and len(per_serving_quantities) > 0:
        return [base_servings, True, per_serving_quantities]
    return [base_servings, False, per_serving_quantities]


def enrich_howtocook_recipes(yunyoujun_ref, vocab, nutrition_table):
    """读取 HowToCook 374 道菜谱，融合精确克重与同名视频编号"""
    if not import_howtocook.PARSED_CACHE_PATH.is_file():
        legacy_js = DATA_DIR / "howtocook_recipes.js"
        if legacy_js.is_file():
            raw_js = legacy_js.read_text(encoding="utf-8")
            start = raw_js.index(" = ") + len(" = ")
            end = raw_js.rindex(";")
            parsed_data = json.loads(raw_js[start:end])
            import_howtocook.PARSED_CACHE_PATH.write_text(
                json.dumps(parsed_data, ensure_ascii=False, separators=(",", ":")),
                encoding="utf-8"
            )
        else:
            import_howtocook.import_catalog(import_howtocook.SOURCE_ARCHIVE_PATH)

    raw_recipes = json.loads(import_howtocook.PARSED_CACHE_PATH.read_text(encoding="utf-8"))
    if len(raw_recipes) != EXPECTED_HOWTOCOOK_COUNT:
        raise ValueError("HowToCook 数量检查失败：" + str(len(raw_recipes)))

    result = []
    for raw in raw_recipes:
        source_url = raw.get("sourceUrl", "")
        rel_path = ""
        if "/dishes/" in source_url:
            rel_path = "dishes/" + unquote(source_url.split("/dishes/", 1)[1])

        meta = yunyoujun_ref["byHowToCookPath"].get(rel_path)
        video_id = ""
        base_servings = None
        serving_verified = False
        parsed_quantities = {}
        tools = []
        methods = []

        if meta:
            video_id = meta.get("bv", "")
            if meta.get("tools"):
                tools = meta["tools"].split("、")
            if meta.get("methods"):
                methods = meta["methods"].split("、")
            amounts_entry = yunyoujun_ref["amountsById"].get(meta.get("id", ""))
            extracted = extract_serving_and_quantities_from_yunyoujun(amounts_entry)
            base_servings = extracted[0]
            serving_verified = extracted[1]
            parsed_quantities = extracted[2]

        if not video_id:
            video_id = yunyoujun_ref["byExactName"].get(normalize_dish_key(raw["name"]), "")

        # 补充对应食材精确用量与主副料标记
        ing_list = raw.get("ingredients", [])
        for idx in range(len(ing_list)):
            ing_item = ing_list[idx]
            ing_name = ing_item.get("name", "")
            clean_ing_name = re.sub(r"[（(][^）)]*[）)]", "", ing_name).strip()
            ing_item["isMain"] = idx < 2
            matched_q = parsed_quantities.get(ing_name)
            if matched_q is None:
                matched_q = parsed_quantities.get(clean_ing_name)
            if matched_q is not None and serving_verified:
                canonical_id = resolve_canonical_ingredient_id(ing_name, vocab)
                if matched_q[1] in ("ml", "毫升"):
                    if canonical_id in ("cooking_oil", "rapeseed_oil", "olive_oil", "sesame_oil", "chili_oil"):
                        ing_item["grams"] = round(matched_q[0] * 0.92, 1)
                    elif canonical_id in WATER_LIKE_LIQUIDS:
                        ing_item["grams"] = round(matched_q[0], 1)
                else:
                    ing_item["grams"] = round(matched_q[0], 1)
                ing_item["amountText"] = str(matched_q[0]) + matched_q[1]

        raw["videoId"] = video_id
        raw["tools"] = tools
        raw["methods"] = methods
        raw["baseServings"] = base_servings
        raw["servingAmountsVerified"] = serving_verified
        raw["licenseNotice"] = "Unlicense (Public Domain)"
        result.append(normalize_unified_recipe(raw, vocab, nutrition_table))
    return result


def parse_sandwich_markdown(markdown_text, relative_path, vocab, nutrition_table):
    """解析 Sandwich-Zone 三明治菜谱并输出统一格式"""
    title_match = SANDWICH_TITLE_PATTERN.search(markdown_text)
    if title_match is None:
        return None
    title = title_match.group(1).strip()
    ingredients = []
    steps = []
    in_ingredients = False
    in_construction = False
    for line in markdown_text.splitlines():
        stripped_line = line.strip()
        if re.match(r"^#{1,3}\s*ingredients\b", stripped_line, re.I):
            in_ingredients = True
            in_construction = False
            continue
        if re.match(r"^#{1,3}\s*construction\b", stripped_line, re.I):
            in_ingredients = False
            in_construction = True
            continue
        if in_ingredients and stripped_line.startswith("### "):
            ingredients.append({"name": stripped_line[4:].strip(), "amountText": ""})
            continue
        if stripped_line.startswith("## ") or stripped_line.startswith("# "):
            if in_ingredients and "recommended" in stripped_line.lower():
                in_ingredients = False
            elif not in_ingredients:
                in_construction = False
            elif not re.match(r"^#{1,3}\s*ingredients\b", stripped_line, re.I):
                in_ingredients = False
            continue
        if in_ingredients and stripped_line.startswith("- "):
            ingredients.append({"name": stripped_line[2:].strip().rstrip(","), "amountText": ""})
            continue
        step_match = SANDWICH_STEP_PATTERN.match(stripped_line)
        if step_match is not None and (in_construction or not in_ingredients):
            steps.append({"title": "第 " + str(len(steps) + 1) + " 步", "action": step_match.group(1).strip()})
            continue
        if not steps and not in_ingredients and stripped_line and not stripped_line.startswith("#") and not stripped_line.lower().startswith("this "):
            if stripped_line != "or":
                steps.append({"title": "制作说明", "action": stripped_line})
    if not ingredients:
        return None
    recipe_id = create_stable_id("sandwich", relative_path)
    source_url = "https://github.com/Sandwich-Zone/sandwiches/blob/" + SANDWICH_COMMIT + "/" + quote(relative_path)
    return normalize_unified_recipe({
        "id": recipe_id,
        "name": title,
        "category": "三明治",
        "categoryGroup": "sandwiches",
        "sourceType": "community",
        "sourceName": "Sandwich-Zone",
        "sourceUrl": source_url,
        "licenseId": "cc0-1.0",
        "licenseNotice": SANDWICH_LICENSE_MARKER,
        "ingredients": ingredients,
        "steps": steps,
        "cookable": len(steps) > 0,
        "flavorTags": ["快手"],
        "originalMethod": markdown_text.strip(),
        "baseServings": None,
        "cookMinutes": None
    }, vocab, nutrition_table)


def import_sandwich_catalog(vocab, nutrition_table):
    """读取 CC0 三明治精选菜谱并缓存许可证"""
    ensure_source_file(SANDWICH_DOWNLOAD_URL, SANDWICH_ARCHIVE)
    recipes = []
    with ZipFile(SANDWICH_ARCHIVE) as archive:
        names = archive.namelist()
        root = names[0].split("/")[0]
        license_text = archive.read(root + "/LICENSE.md").decode("utf-8-sig")
        if SANDWICH_LICENSE_MARKER not in license_text:
            raise ValueError("三明治 CC0 许可核对失败")
        SANDWICH_LICENSE_CACHE.write_text(license_text, encoding="utf-8")
        for member in sorted(names):
            if not member.endswith(".md"):
                continue
            if member in (root + "/README.md", root + "/CONTRIBUTING.md", root + "/LICENSE.md"):
                continue
            relative_path = member[len(root) + 1:]
            recipe = parse_sandwich_markdown(archive.read(member).decode("utf-8-sig"), relative_path, vocab, nutrition_table)
            if recipe:
                recipes.append(recipe)
    if len(recipes) != EXPECTED_SANDWICH_COUNT:
        raise ValueError("三明治数量不符合预期：" + str(len(recipes)))
    return recipes


def parse_sichuan_recipe(raw_text, relative_path, yunyoujun_ref, vocab, nutrition_table):
    """解析四川菜谱复原版 LaTeX 原文并统一输出格式"""
    recipe_start = raw_text.find(TEX_RECIPE_PREFIX)
    if recipe_start < 0:
        return None
    name_start = recipe_start + len(TEX_RECIPE_PREFIX)
    if raw_text[name_start:name_start + 1] == "[":
        option_end = raw_text.find("]", name_start)
        if option_end >= 0:
            name_start = option_end + 1
    name_start = raw_text.find("{", name_start) + 1
    name_end = raw_text.find("}", name_start)
    if name_end < 0:
        return None
    name = raw_text[name_start:name_end].strip()

    ingredients = []
    for line in raw_text.splitlines():
        stripped_line = line.strip()
        if not stripped_line.startswith(TEX_INGREDIENT_PREFIX):
            continue
        amount_start = stripped_line.find("}{", len(TEX_INGREDIENT_PREFIX))
        ingredient_end = stripped_line.find("}", len(TEX_INGREDIENT_PREFIX))
        amount_end = stripped_line.find("}", amount_start + 2)
        if amount_start < 0 or ingredient_end < 0 or amount_end < 0:
            continue
        ing_name = stripped_line[len(TEX_INGREDIENT_PREFIX):ingredient_end].strip()
        amt_text = stripped_line[amount_start + 2:amount_end].strip()
        ingredients.append({
            "name": ing_name,
            "amountText": amt_text,
            "isMain": len(ingredients) < 2
        })

    original_steps = []
    current_step = ""
    in_preparation = False
    for line in raw_text.splitlines():
        stripped_line = line.strip()
        if stripped_line.startswith(TEX_SLASH + "preparation"):
            in_preparation = True
            continue
        if stripped_line.startswith(TEX_SLASH + "features") or stripped_line.startswith(TEX_SLASH + "end{recipe"):
            if current_step:
                original_steps.append(current_step.strip())
                current_step = ""
            break
        if in_preparation and not stripped_line.startswith(TEX_STEP_PREFIX) and stripped_line:
            if current_step:
                current_step = current_step + " " + stripped_line
            else:
                current_step = stripped_line
            continue
        if stripped_line.startswith(TEX_STEP_PREFIX):
            if current_step:
                original_steps.append(current_step.strip())
            current_step = stripped_line[len(TEX_STEP_PREFIX):].strip()
        elif current_step:
            current_step = current_step + " " + line.strip()
    if current_step:
        original_steps.append(current_step.strip())
    if not ingredients or not original_steps:
        return None

    structured_steps = []
    for step_index in range(len(original_steps)):
        action = original_steps[step_index]
        title = "步骤 " + str(step_index + 1)
        for marker in ["洗净", "切", "腌", "煮", "蒸", "炒", "焖", "烧", "炸", "拌", "出锅", "装盘"]:
            if marker in action:
                title = marker + "处理"
                break
        timer_seconds = 0
        if not re.search(r"\d\s*[-~～至到]\s*\d", action):
            time_match = SINGLE_MINUTE_PATTERN.search(action)
            if time_match:
                mins = int(time_match.group(1))
                if 1 <= mins <= 180:
                    timer_seconds = mins * 60
        heat_match = FIRE_PATTERN.search(action)
        heat = ""
        if heat_match:
            heat = heat_match.group()
        structured_steps.append({
            "title": title,
            "action": action,
            "phase": "复原川菜做法",
            "heat": heat,
            "timerSeconds": timer_seconds
        })

    orig_ing_parts = []
    for item in ingredients:
        if item["amountText"]:
            orig_ing_parts.append(item["name"] + " " + item["amountText"])
        else:
            orig_ing_parts.append(item["name"])

    video_id = yunyoujun_ref["byExactName"].get(normalize_dish_key(name), "")
    tags = create_taste_tags(name, raw_text)
    if "川菜" not in tags:
        tags.append("川菜")

    return normalize_unified_recipe({
        "id": create_stable_id("sichuan", relative_path),
        "name": name,
        "category": "川菜",
        "categoryGroup": "sichuan_cookbook",
        "sourceType": "community",
        "sourceName": "四川菜谱（1972年复原版）",
        "sourceUrl": "https://github.com/neo954/sichuan-cookbook/blob/" + SICHUAN_COMMIT + "/" + quote(relative_path),
        "licenseId": "bsd-3-clause",
        "licenseNotice": SICHUAN_COPYRIGHT,
        "cookable": True,
        "videoId": video_id,
        "flavorTags": tags,
        "difficulty": None,
        "difficultyLabel": "原书做法",
        "cookMinutes": None,
        "baseServings": None,
        "servingAmountsVerified": False,
        "ingredients": ingredients,
        "steps": structured_steps,
        "notes": ["用料沿用原书写法，按自家炉灶调节火力。"],
        "originalIngredients": "、".join(orig_ing_parts),
        "originalMethod": "\n".join(original_steps)
    }, vocab, nutrition_table)


def import_sichuan_catalog(yunyoujun_ref, vocab, nutrition_table):
    """读取 BSD 许可的 312 道川菜复原版菜谱"""
    ensure_source_file(SICHUAN_DOWNLOAD_URL, SICHUAN_ARCHIVE)
    recipes = []
    with ZipFile(SICHUAN_ARCHIVE) as archive:
        names = archive.namelist()
        root = names[0].split("/")[0]
        license_text = archive.read(root + "/LICENSE.md").decode("utf-8-sig")
        if SICHUAN_COPYRIGHT not in license_text:
            raise ValueError("川菜 BSD 许可核对失败")
        SICHUAN_LICENSE_CACHE.write_text(license_text, encoding="utf-8")
        for member in sorted(names):
            if not member.startswith(root + "/latex/recipe-") or not member.endswith(".tex"):
                continue
            source_text = archive.read(member).decode("utf-8-sig")
            recipe = parse_sichuan_recipe(source_text, member[len(root) + 1:], yunyoujun_ref, vocab, nutrition_table)
            if recipe:
                recipes.append(recipe)
    if len(recipes) != EXPECTED_SICHUAN_COUNT:
        raise ValueError("川菜数量不符合预期：" + str(len(recipes)))
    return recipes


def split_xcf_ingredient(raw_line):
    """把下厨房“1kg羊肉 / 西红柿 2个 / 适量盐”拆分为食材名称和用量说明"""
    cleaned = re.sub(r"\s+", " ", str(raw_line or "")).strip()
    if not cleaned:
        return None

    # 匹配如 "适量盐"、"少许胡椒粉"
    prefix_word = re.match(r"^(适量|少许|许些|一点|若干)\s*(.+)$", cleaned)
    if prefix_word is not None:
        return {"name": prefix_word.group(2).strip(), "amountText": prefix_word.group(1).strip()}

    # 匹配前面带数量单位："300g五花肉"、"2个鸡蛋"
    lead_match = LEAD_AMOUNT_PATTERN.match(cleaned)
    if lead_match is not None:
        return {"name": lead_match.group(2).strip(), "amountText": lead_match.group(1).strip()}

    # 匹配末尾带用量："鸡蛋 2个"、"盐 3克"
    tail_match = TAIL_AMOUNT_PATTERN.match(cleaned)
    if tail_match is not None:
        return {"name": tail_match.group(1).strip(), "amountText": tail_match.group(2).strip()}

    return {"name": cleaned, "amountText": ""}


def classify_xcf_category(name, ingredients):
    """根据菜名和主料将下厨房菜谱归入简洁统一的家常分类"""
    if "汤" in name or "粥" in name or "羹" in name:
        return "汤羹"
    if any_keyword_in(name, ("蛋糕", "饼干", "曲奇", "布丁", "吐司", "慕斯", "蛋挞", "甜点", "芝士焗")):
        return "甜点"
    if any_keyword_in(name, ("面", "饭", "饺", "饼", "馒头", "包子", "吐司")):
        return "主食"
    main_names = []
    for item in ingredients[:3]:
        main_names.append(item["name"])
    ing_text = " ".join(main_names)
    aquatic_words = ("鱼", "虾", "蟹", "蛤", "鱿鱼", "贝", "海鲜", "花甲", "生蚝")
    meat_words = ("猪肉", "五花肉", "排骨", "里脊", "牛肉", "牛腩", "肥牛", "羊肉", "鸡肉", "鸡翅", "鸡腿", "鸭肉", "培根", "腊肠", "火腿")
    if any_keyword_in(name, aquatic_words) or any_keyword_in(ing_text, aquatic_words):
        return "水产"
    if any_keyword_in(name, meat_words) or any_keyword_in(ing_text, meat_words):
        return "荤菜"
    return "素菜"


def any_keyword_in(text, keywords):
    """判断文本中是否包含词表内的任意词语"""
    for word in keywords:
        if word in text:
            return True
    return False


def is_valid_xcf_record(raw_obj):
    """按食材、步骤和广告关键词筛选下厨房菜谱"""
    raw_name = str(raw_obj.get("name") or "").strip()
    clean_name = re.sub(r"的做法$", "", raw_name).strip()
    if len(clean_name) < 2 or len(clean_name) > 14:
        return ""
    if VALID_DISH_NAME_PATTERN.fullmatch(clean_name) is None:
        return ""
    for bad_word in XCF_BAD_NAME_WORDS:
        if bad_word in clean_name:
            return ""

    ings = raw_obj.get("recipeIngredient")
    steps = raw_obj.get("recipeInstructions")
    if not isinstance(ings, list) or not isinstance(steps, list):
        return ""
    if len(ings) < 3 or len(ings) > 16:
        return ""

    valid_steps = []
    for raw_step in steps:
        st_text = str(raw_step or "").strip()
        if len(st_text) < 4:
            continue
        is_trivial = False
        for trivial in XCF_TRIVIAL_STEP_WORDS:
            if st_text == trivial or (len(st_text) <= 8 and trivial in st_text):
                is_trivial = True
                break
        if not is_trivial:
            valid_steps.append(st_text)
    if len(valid_steps) < 3 or len(valid_steps) > 12:
        return ""
    return clean_name


def fetch_or_load_xcf_raw(existing_name_keys):
    """流式读取下厨房 MIT 语料并本地缓存 1,500 道去重后的高质量条目"""
    if XCF_CACHE_JSONL.is_file():
        cached_rows = []
        for line in XCF_CACHE_JSONL.read_text(encoding="utf-8").split("\n"):
            if line.strip():
                cached_rows.append(json.loads(line))
        if len(cached_rows) >= TARGET_XCF_COUNT:
            return cached_rows[:TARGET_XCF_COUNT]

    print("Streaming XiaChuFang MIT corpus for", TARGET_XCF_COUNT, "curated recipes...")
    seen_keys = set(existing_name_keys)
    collected = []
    request = Request(XCF_STREAM_URL, headers={"User-Agent": "ZaoWeiRecipeBuilder/1.0"})
    with urlopen(request, timeout=DOWNLOAD_TIMEOUT_SECONDS) as response:
        for raw_bytes in response:
            line = raw_bytes.decode("utf-8", errors="ignore").strip()
            if not line:
                continue
            try:
                obj = json.loads(line)
            except ValueError:
                continue
            clean_name = is_valid_xcf_record(obj)
            if not clean_name:
                continue
            dish_key = normalize_dish_key(clean_name)
            if not dish_key or dish_key in seen_keys:
                continue
            seen_keys.add(dish_key)
            collected.append(obj)
            if len(collected) >= TARGET_XCF_COUNT:
                break

    if len(collected) < TARGET_XCF_COUNT:
        raise ValueError("下厨房严选数量不足：" + str(len(collected)))

    lines_out = []
    for item in collected:
        lines_out.append(json.dumps(item, ensure_ascii=True))
    XCF_CACHE_JSONL.write_text("\n".join(lines_out), encoding="utf-8")
    return collected


def convert_xcf_to_unified(xcf_raw_list, yunyoujun_ref, vocab, nutrition_table):
    """将下厨房菜谱转为统一格式，保留原文克重，缺失的份数留空"""
    recipes = []
    for idx in range(len(xcf_raw_list)):
        obj = xcf_raw_list[idx]
        clean_name = re.sub(r"的做法$", "", str(obj.get("name") or "").strip()).strip()
        ingredients = []
        raw_ings = obj.get("recipeIngredient", [])
        for ing_idx in range(len(raw_ings)):
            parsed_ing = split_xcf_ingredient(raw_ings[ing_idx])
            if parsed_ing and parsed_ing["name"]:
                parsed_ing["isMain"] = ing_idx < 2
                ingredients.append(parsed_ing)
        if len(ingredients) < 2:
            continue

        clean_steps = []
        raw_steps = obj.get("recipeInstructions", [])
        for st_text in raw_steps:
            st_clean = str(st_text or "").strip()
            if len(st_clean) < 4:
                continue
            is_trivial = False
            for trivial in XCF_TRIVIAL_STEP_WORDS:
                if st_clean == trivial or (len(st_clean) <= 8 and trivial in st_clean):
                    is_trivial = True
                    break
            if is_trivial:
                continue
            parts = re.split(r"[，。；：、！?？\n]", st_clean, maxsplit=1)
            title = parts[0].strip()
            if not title:
                title = "制作步骤"
            timer_seconds = 0
            if not re.search(r"\d\s*[-~～至到]\s*\d", st_clean):
                min_match = SINGLE_MINUTE_PATTERN.search(st_clean)
                if min_match:
                    mins = int(min_match.group(1))
                    if 1 <= mins <= 180:
                        timer_seconds = mins * 60
                else:
                    sec_match = SECOND_PATTERN.search(st_clean)
                    if sec_match:
                        secs = int(sec_match.group(1))
                        if 5 <= secs <= 300:
                            timer_seconds = secs
            heat_match = FIRE_PATTERN.search(st_clean)
            heat = ""
            if heat_match:
                heat = heat_match.group()
            clean_steps.append({
                "title": title,
                "action": st_clean,
                "heat": heat,
                "timerSeconds": timer_seconds
            })

        if len(clean_steps) < 3:
            continue

        category = classify_xcf_category(clean_name, ingredients)
        action_lines = []
        for step_obj in clean_steps:
            action_lines.append(step_obj["action"])
        all_step_text = "\n".join(action_lines)
        tags = create_taste_tags(clean_name, all_step_text)
        if not tags:
            tags.append(category)

        difficulty = 1
        diff_label = "新手"
        if len(clean_steps) >= 7:
            difficulty = 2
            diff_label = "适中"

        video_id = yunyoujun_ref["byExactName"].get(normalize_dish_key(clean_name), "")
        orig_ing_parts = []
        for item in ingredients:
            if item["amountText"]:
                orig_ing_parts.append(item["name"] + " " + item["amountText"])
            else:
                orig_ing_parts.append(item["name"])

        recipe_id = create_stable_id("xcf", clean_name + "_" + str(idx))
        recipes.append(normalize_unified_recipe({
            "id": recipe_id,
            "name": clean_name,
            "category": category,
            "categoryGroup": "xiachufang_pool",
            "sourceType": "xiachufang",
            "sourceName": "下厨房精选语料",
            "sourceUrl": "https://huggingface.co/datasets/xzm1999/XiaChuFang_Recipe_Corpus",
            "licenseId": "mit",
            "licenseNotice": "MIT License · XiaChuFang_Recipe_Corpus",
            "cookable": True,
            "videoId": video_id,
            "flavorTags": tags,
            "difficulty": difficulty,
            "difficultyLabel": diff_label,
            "cookMinutes": None,
            "baseServings": None,
            "servingAmountsVerified": False,
            "ingredients": ingredients,
            "steps": clean_steps,
            "notes": ["原方克重为整锅用量。"],
            "originalIngredients": "、".join(orig_ing_parts),
            "originalMethod": all_step_text
        }, vocab, nutrition_table))
    return recipes


def build_yunyoujun_video_pool(yunyoujun_ref, seen_name_keys, vocab, nutrition_table):
    """将食用手册其余带 B站视频编号且不重复的菜谱收录为视频教学索引"""
    recipes = []
    for row in yunyoujun_ref["rows"]:
        name = str(row.get("name") or "").strip()
        bv = str(row.get("bv") or "").strip()
        if not name or not bv:
            continue
        dish_key = normalize_dish_key(name)
        if not dish_key or dish_key in seen_name_keys:
            continue
        seen_name_keys.add(dish_key)

        stuff_raw = str(row.get("stuff") or "").strip()
        stuff_parts = re.split(r"[、,，\s]+", stuff_raw)
        ingredients = []
        for p_idx in range(len(stuff_parts)):
            part = stuff_parts[p_idx].strip()
            if part:
                ingredients.append({"name": part, "amountText": "", "isMain": p_idx < 2})
        if not ingredients:
            continue

        methods_raw = str(row.get("methods") or "").strip()
        tools_raw = str(row.get("tools") or "").strip()
        tags_raw = str(row.get("tags") or "").strip()
        methods = []
        if methods_raw:
            methods = methods_raw.split("、")
        tools = []
        if tools_raw:
            tools = tools_raw.split("、")

        flavor_tags = []
        if tags_raw:
            for t in re.split(r"[、,，\s]+", tags_raw):
                if t.strip() and t.strip() not in flavor_tags:
                    flavor_tags.append(t.strip())
        for m in methods:
            if m.strip() and m.strip() not in flavor_tags:
                flavor_tags.append(m.strip())
        if not flavor_tags:
            flavor_tags.append("视频教学")

        category = "视频教程"
        if tools:
            category = tools[0]
        elif methods:
            category = methods[0]

        diff_text = str(row.get("difficulty") or "").strip()
        difficulty = 1
        if "难" in diff_text:
            difficulty = 2
        if not diff_text:
            diff_text = "视频教学"

        recipe_id = "cook_" + str(row.get("id") or create_stable_id("cook", name))
        recipes.append(normalize_unified_recipe({
            "id": recipe_id,
            "name": name,
            "category": category,
            "categoryGroup": "yunyoujun_video",
            "sourceType": "yunyoujun",
            "sourceName": "食用手册视频索引",
            "sourceUrl": "https://www.bilibili.com/video/" + bv + "/",
            "licenseId": "mit",
            "licenseNotice": "MIT License · YunYouJun/cook",
            "cookable": False,
            "videoId": bv,
            "tools": tools,
            "methods": methods,
            "flavorTags": flavor_tags[:4],
            "difficulty": difficulty,
            "difficultyLabel": diff_text,
            "cookMinutes": None,
            "baseServings": None,
            "servingAmountsVerified": False,
            "ingredients": ingredients,
            "steps": [],
            "notes": ["按食材表备料，展开「食用手册」视频跟做。"],
            "originalIngredients": stuff_raw,
            "originalMethod": ""
        }, vocab, nutrition_table))
    return recipes


def read_historical_catalog(vocab, nutrition_table):
    """读取公有领域古籍菜谱档案 4,923 条并用统一格式输出"""
    ensure_source_file(HISTORICAL_DOWNLOAD_URL, HISTORICAL_CSV)
    recipes = []
    with HISTORICAL_CSV.open("r", encoding="utf-8-sig", newline="") as source:
        reader = csv.DictReader(source)
        expected_fields = ["菜名", "原料", "做法", "出处", "时代", "原文"]
        if reader.fieldnames != expected_fields:
            raise ValueError("古籍菜谱 CSV 字段和来源版本不一致")
        for row in reader:
            name = row["菜名"].strip()
            ingredients_text = row["原料"].strip()
            method_text = row["做法"].strip()
            if not name or not ingredients_text or not method_text:
                continue
            source_label = row["出处"].strip() + " · " + row["时代"].strip()
            recipe_id = create_stable_id("ancient", name + source_label + method_text)
            recipes.append(normalize_unified_recipe({
                "id": recipe_id,
                "name": name,
                "category": "古籍原文",
                "categoryGroup": "historical_archive",
                "sourceType": "historical",
                "sourceName": source_label,
                "sourceUrl": "https://github.com/xiaoyangyyy/chinese-ancient-recipes/blob/" + HISTORICAL_COMMIT + "/" + quote("data/古菜谱.csv"),
                "licenseId": "public-domain",
                "licenseNotice": "Public domain",
                "cookable": False,
                "flavorTags": ["古籍资料"],
                "difficulty": None,
                "difficultyLabel": "古籍原文",
                "cookMinutes": None,
                "baseServings": None,
                "servingAmountsVerified": False,
                "ingredients": [{
                    "name": ingredients_text,
                    "amountText": ingredients_text,
                    "isMain": True,
                    "group": "原书原料"
                }],
                "steps": [],
                "notes": ["用量沿用原书的度量单位。"],
                "originalIngredients": ingredients_text,
                "originalMethod": method_text
            }, vocab, nutrition_table))
    if len(recipes) != EXPECTED_HISTORICAL_COUNT:
        raise ValueError("公有领域古籍数量不符合预期：" + str(len(recipes)))
    return recipes


def read_builtin_dish_name_keys():
    """读取招牌菜与 AI 扩展库的菜名，防止第二层检索池重复收录"""
    recipes_js = (DATA_DIR / "recipes.js").read_text(encoding="utf-8")
    keys = set()
    for match in re.finditer(r'"name"\s*:\s*"([^"]+)"', recipes_js):
        keys.add(normalize_dish_key(match.group(1)))
    return keys


def write_outputs(nutrition_table, kitchen_units, vocab, curated_recipes, search_pool_recipes, historical_recipes):
    """生成规范、分层且字段统一的数据文件，并清理冗余旧文件"""
    # 1. 营养成分表
    nut_json = json.dumps(nutrition_table, ensure_ascii=False, indent=2)
    NUTRITION_OUTPUT_FILE.write_text(
        "/* 中国食物成分表常用子集（数值均为每 100g 可食部含量） */\n"
        "/* 数据来源：《中国食物成分表标准版（第6版）》（含 foodCode 溯源），用于离线精确计算营养素 */\n\n"
        "var NUTRITION_PER_100G = " + nut_json + ";\n",
        encoding="utf-8"
    )

    # 2. 实物量具基准表
    units_json = json.dumps(kitchen_units, ensure_ascii=False, indent=2)
    KITCHEN_UNITS_OUTPUT_FILE.write_text(
        "/* 厨房食材密度与实物量具换算基准表 */\n"
        "/* 用于把食谱中的克数直观模拟为家庭常见量具（调料勺/汤匙/手掌/个） */\n\n"
        "var KITCHEN_UNIT_STANDARDS = {\n  teaspoonMl: 5,\n  tablespoonMl: 15,\n  bowlMl: 250\n};\n\n"
        "var INGREDIENT_MEASURE_RULES = " + units_json + ";\n",
        encoding="utf-8"
    )

    # 3. 食材别名与忌口分组词典
    aliases_content = (
        "/* 统一食材标准目录、别名映射与忌口大类规则（结合 YunYouJun/cook 与《中国食物成分表》） */\n\n"
        "var STANDARD_INGREDIENT_CATALOG = " + json.dumps(vocab["catalog"], ensure_ascii=False, separators=(",", ":")) + ";\n"
        "var INGREDIENT_ALIAS_MAP = " + json.dumps(vocab["aliasMap"], ensure_ascii=False, separators=(",", ":")) + ";\n"
        "var INGREDIENT_NAME_TO_ID = " + json.dumps(vocab["nameToId"], ensure_ascii=False, separators=(",", ":")) + ";\n"
        "var INGREDIENT_AVOID_GROUPS = " + json.dumps(vocab["avoidGroups"], ensure_ascii=False, separators=(",", ":")) + ";\n"
    )
    INGREDIENT_ALIASES_OUTPUT_FILE.write_text(aliases_content, encoding="utf-8")

    # 4. 第一层：现代精选互动菜谱（695 道）
    clean_food_rows(curated_recipes)
    review_recipes(curated_recipes)
    curated_json = json.dumps(curated_recipes, ensure_ascii=False, separators=(",", ":"))
    CURATED_OUTPUT_FILE.write_text(
        "/* 第一层：现代精选互动菜谱库（含 HowToCook、川菜复原版、三明治，统一 Schema） */\n"
        "var RECIPE_CURATED_LIBRARY = " + curated_json + ";\n",
        encoding="utf-8"
    )

    # 5. 第二层：现代海量检索池（下厨房严选 1,500 道 + 食用手册 B站视频索引）
    clean_food_rows(search_pool_recipes)
    review_recipes(search_pool_recipes)
    pool_json = json.dumps(search_pool_recipes, ensure_ascii=False, separators=(",", ":"))
    SEARCH_POOL_OUTPUT_FILE.write_text(
        "/* 第二层：现代海量菜谱检索池（含下厨房精选语料与食用手册视频菜谱索引，统一 Schema） */\n"
        "var RECIPE_SEARCH_POOL = " + pool_json + ";\n",
        encoding="utf-8"
    )

    # 6. 按需异步加载的古籍档案 JSON（不阻塞首屏解析）
    for recipe in historical_recipes:
        recipe["reviewReason"] = "古籍原文"
    hist_json = json.dumps(historical_recipes, ensure_ascii=False, separators=(",", ":"))
    HISTORICAL_JSON_FILE.write_text(hist_json, encoding="utf-8")

    # 7. 统一合并全部开源许可与出处说明
    license_parts = []
    if import_howtocook.LICENSE_CACHE_PATH.is_file():
        license_parts.append("=== HowToCook · Unlicense ===\n" + import_howtocook.LICENSE_CACHE_PATH.read_text(encoding="utf-8"))
    else:
        license_parts.append("=== HowToCook · Unlicense ===\nReleased into the public domain under Unlicense.")
    if SICHUAN_LICENSE_CACHE.is_file():
        license_parts.append("=== Sichuan Cookbook (1972) · BSD 3-Clause ===\n" + SICHUAN_LICENSE_CACHE.read_text(encoding="utf-8"))
    if SANDWICH_LICENSE_CACHE.is_file():
        license_parts.append("=== Sandwich-Zone · CC0 1.0 Universal ===\n" + SANDWICH_LICENSE_CACHE.read_text(encoding="utf-8"))
    if COOK_LICENSE_TXT.is_file():
        license_parts.append("=== YunYouJun/cook (食用手册) · MIT ===\n" + COOK_LICENSE_TXT.read_text(encoding="utf-8"))
    license_parts.append("=== XiaChuFang_Recipe_Corpus (xzm1999) · MIT ===\nMIT License\nSource: https://huggingface.co/datasets/xzm1999/XiaChuFang_Recipe_Corpus")
    license_parts.append("=== China Food Composition Standard Edition (6th Ed.) ===\nSource: https://github.com/Sanotsu/china-food-composition-data (commit " + NUTRITION_COMMIT + ")")
    license_parts.append("=== Chinese Ancient Recipes · Public Domain ===\nSource: https://github.com/xiaoyangyyy/chinese-ancient-recipes (commit " + HISTORICAL_COMMIT + ")")
    LICENSE_OUTPUT_FILE.write_text("\n\n".join(license_parts), encoding="utf-8")

    # 8. 清理历史遗留零散文件
    for old_path in LEGACY_FILES_TO_REMOVE:
        if old_path.is_file():
            old_path.unlink()


def main():
    """生成两层菜谱库和食物成分表"""
    nutrition_table = build_nutrition_table()
    kitchen_units = build_kitchen_units_table()
    vocab = build_ingredient_vocab(nutrition_table)
    yunyoujun_ref = load_yunyoujun_reference()

    curated_recipes = []
    curated_recipes.extend(enrich_howtocook_recipes(yunyoujun_ref, vocab, nutrition_table))
    curated_recipes.extend(import_sichuan_catalog(yunyoujun_ref, vocab, nutrition_table))
    curated_recipes.extend(import_sandwich_catalog(vocab, nutrition_table))
    if len(curated_recipes) != EXPECTED_CURATED_COUNT:
        raise ValueError("第一层精选库总数未通过校验：" + str(len(curated_recipes)))

    seen_name_keys = read_builtin_dish_name_keys()
    for rec in curated_recipes:
        seen_name_keys.add(normalize_dish_key(rec["name"]))

    xcf_raw_list = fetch_or_load_xcf_raw(seen_name_keys)
    xcf_recipes = convert_xcf_to_unified(xcf_raw_list, yunyoujun_ref, vocab, nutrition_table)
    for rec in xcf_recipes:
        seen_name_keys.add(normalize_dish_key(rec["name"]))

    yunyoujun_pool = build_yunyoujun_video_pool(yunyoujun_ref, seen_name_keys, vocab, nutrition_table)
    search_pool_recipes = []
    search_pool_recipes.extend(xcf_recipes)
    search_pool_recipes.extend(yunyoujun_pool)

    historical_recipes = read_historical_catalog(vocab, nutrition_table)
    write_outputs(nutrition_table, kitchen_units, vocab, curated_recipes, search_pool_recipes, historical_recipes)

    print("BUILD_SUCCESS:")
    print("  Nutrition items:", len(nutrition_table))
    print("  Kitchen units:", len(kitchen_units))
    print("  Curated Tier 1:", len(curated_recipes))
    print("  Search Pool Tier 2:", len(search_pool_recipes), "(XCF=", len(xcf_recipes), ", YunYouJun=", len(yunyoujun_pool), ")")
    print("  Historical JSON:", len(historical_recipes))


if __name__ == "__main__":
    main()
