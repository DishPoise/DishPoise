"""将所有核验通过的开源菜谱与《中国食物成分表》统一构建为两层现代菜谱库"""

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
from recipe_sources import sichuan, xiachufang
from recipe_sources.quantities import read_quantities
from recipe_sources.steps import MAIN_FOOD_COUNT, ingredient_text
from recipe_flavor import create_taste_vector
from recipe_review import check_guide_ids, select_home_recipes
from modern_catalog import rebuild_modern_pool, review_photo, source_notice

ROOT_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT_DIR / "frontend" / "data"
TEMP_DIR = Path(gettempdir())

CURATED_OUTPUT_FILE = DATA_DIR / "recipe_curated_library.js"
SEARCH_POOL_OUTPUT_FILE = DATA_DIR / "recipe_search_pool.js"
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

# 锁定来源版本，避免上游改名导致本地收藏和菜单找不到对应菜谱
SICHUAN_COMMIT = "f6eab2d05369d81b16cad816cdcfe37084baa0a4"
SANDWICH_COMMIT = "65c3cf98028b9b2c119b8851f143d74416695d59"
YUNYOUJUN_COMMIT = "c3f47baf914e6cbcf4f668b67a160828b542da43"
NUTRITION_COMMIT = "d15675c27582748307023b7ee7aca2a63fc52756"
XCF_COMMIT = "413b15ea4e70e0cc9effb4b7ad65aaee646a4964"

SICHUAN_ARCHIVE = TEMP_DIR / "zaowei-sichuan.zip"
SANDWICH_ARCHIVE = TEMP_DIR / "zaowei-sandwiches.zip"
FOOD_COMP_CSV = TEMP_DIR / "zaowei-food-composition.csv"
COOK_RECIPE_CSV = TEMP_DIR / "zaowei-cook-recipe.csv"
COOK_AMOUNTS_JSON = TEMP_DIR / "zaowei-cook-amounts.json"
COOK_ALIASES_JSON = TEMP_DIR / "zaowei-cook-aliases.json"
COOK_LICENSE_TXT = TEMP_DIR / "zaowei-cook-license.txt"
XCF_CACHE_JSONL = TEMP_DIR / "zaowei-xcf-1500.jsonl"
SICHUAN_LICENSE_CACHE = TEMP_DIR / "zaowei-sichuan-license.txt"
SANDWICH_LICENSE_CACHE = TEMP_DIR / "zaowei-sandwich-license.txt"

SICHUAN_DOWNLOAD_URL = "https://codeload.github.com/neo954/sichuan-cookbook/zip/" + SICHUAN_COMMIT
SANDWICH_DOWNLOAD_URL = "https://codeload.github.com/Sandwich-Zone/sandwiches/zip/" + SANDWICH_COMMIT
FOOD_COMP_URL = "https://raw.githubusercontent.com/Sanotsu/china-food-composition-data/" + NUTRITION_COMMIT + "/json_data_v3_20260825_qwen38max_kimi_k3_fixed_en/food_composition_full.csv"
COOK_RECIPE_URL = "https://raw.githubusercontent.com/YunYouJun/cook/" + YUNYOUJUN_COMMIT + "/packages/data/recipe.csv"
COOK_AMOUNTS_URL = "https://raw.githubusercontent.com/YunYouJun/cook/" + YUNYOUJUN_COMMIT + "/packages/data/recipe-amounts.json"
COOK_ALIASES_URL = "https://raw.githubusercontent.com/YunYouJun/cook/" + YUNYOUJUN_COMMIT + "/packages/data/aliases.json"
COOK_LICENSE_URL = "https://raw.githubusercontent.com/YunYouJun/cook/" + YUNYOUJUN_COMMIT + "/LICENSE"
XCF_STREAM_URL = "https://huggingface.co/datasets/xzm1999/XiaChuFang_Recipe_Corpus/resolve/" + XCF_COMMIT + "/recipe_corpus_full.json"

# 网络超时以秒计，数量是原始来源导入后的预期值，打包前还要逐条核对
DOWNLOAD_TIMEOUT_SECONDS = 45
TARGET_XCF_COUNT = 1500
EXPECTED_HOWTOCOOK_COUNT = 374
EXPECTED_SICHUAN_COUNT = 312
EXPECTED_SANDWICH_COUNT = 9
EXPECTED_CURATED_COUNT = EXPECTED_HOWTOCOOK_COUNT + EXPECTED_SICHUAN_COUNT + EXPECTED_SANDWICH_COUNT

SICHUAN_COPYRIGHT = "Copyright (c) 2023--2025 Quux System and Technology. All rights reserved."
SANDWICH_LICENSE_MARKER = "CC0 1.0 Universal"

SANDWICH_TITLE_PATTERN = re.compile(r"^#\s+(.+)$", re.M)
SANDWICH_STEP_PATTERN = re.compile(r"^\d+[.]\s*(.+)$")
EXACT_WEIGHT_PATTERN = re.compile(r"([0-9]+(?:\.[0-9]+)?)\s*(kg|g|克|千克|公斤|斤|两|ml|毫升)\b", re.I)
# 油按每毫升的估算克数折算，其他液体沿用对应的食材规则
OIL_GRAMS_PER_ML = 0.92
# 视频摘要保留前几个不同的标签，避免重复显示技法
VIDEO_TAG_LIMIT = 4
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
    for ingredient_id, row in recipe_vocab_data.BASE_NUTRITION_TABLE.items():
        table[ingredient_id] = dict(row)

    by_code = load_food_composition_by_code()
    for entry in recipe_vocab_data.EXTRA_CSV_ITEM_LIST:
        ingredient_id = entry[0]
        display_name = entry[1]
        food_code = entry[2]
        csv_row = by_code.get(food_code)
        if csv_row is None:
            raise ValueError("成分表缺失预设编码：" + food_code + " (" + display_name + ")")
        kcal = int(round(parse_nutrition_number(csv_row.get("energyKCal"))))
        protein = parse_nutrition_number(csv_row.get("protein"))
        carbs = parse_nutrition_number(csv_row.get("CHO"))
        fat = parse_nutrition_number(csv_row.get("fat"))
        table[ingredient_id] = {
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
    for ingredient_id, rule in recipe_vocab_data.BASE_KITCHEN_UNITS.items():
        units[ingredient_id] = dict(rule)
    for ingredient_id, rule in recipe_vocab_data.EXTRA_KITCHEN_UNITS.items():
        units[ingredient_id] = dict(rule)
    return units


def build_ingredient_vocab(nutrition_table):
    """结合食用手册别名表生成标准食材目录、别名映射、反查表与忌口大类"""
    ensure_source_file(COOK_ALIASES_URL, COOK_ALIASES_JSON)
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
    for ingredient_id, row in nutrition_table.items():
        id_to_name[ingredient_id] = row["name"]
        name_to_id[row["name"]] = ingredient_id
    for item in recipe_vocab_data.EXTRA_CULINARY_INGREDIENTS:
        ingredient_id = item[0]
        ingredient_name = item[1]
        id_to_name[ingredient_id] = ingredient_name
        if ingredient_name not in name_to_id:
            name_to_id[ingredient_name] = ingredient_id
    for keyword_pair in recipe_vocab_data.INGREDIENT_MATCH_KEYWORDS:
        keyword = keyword_pair[0]
        ingredient_id = keyword_pair[1]
        if keyword not in name_to_id:
            name_to_id[keyword] = ingredient_id

    catalog = []
    seen_ids = set()
    for ingredient_id, ingredient_name in id_to_name.items():
        if ingredient_id in seen_ids:
            continue
        seen_ids.add(ingredient_id)
        avoid_group = recipe_vocab_data.INGREDIENT_AVOID_GROUPS.get(ingredient_id, "")
        catalog.append({
            "id": ingredient_id,
            "name": ingredient_name,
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
        keyword = keyword_pair[0]
        ingredient_id = keyword_pair[1]
        if keyword in clean_name:
            return ingredient_id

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
            return [round(value * OIL_GRAMS_PER_ML, 1), "g"]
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
        ingredient_id = item.get("id")
        nutrient = nutrition_table.get(ingredient_id)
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
    raw_ingredients = raw_recipe.get("ingredients", [])
    for index in range(len(raw_ingredients)):
        item = dict(raw_ingredients[index])
        if "isMain" not in item:
            item["isMain"] = index < MAIN_FOOD_COUNT
        ingredients.append(normalize_ingredient(item, vocab))

    steps = []
    raw_steps = raw_recipe.get("steps", [])
    for raw_step in raw_steps:
        steps.append(normalize_step(raw_step))

    variants = []
    raw_variants = raw_recipe.get("variants", [])
    for variant in raw_variants:
        variant_steps = []
        for variant_step in variant.get("steps", []):
            variant_steps.append(normalize_step(variant_step))
        variants.append({"id": variant["id"], "name": variant["name"], "steps": variant_steps})

    tags = list(raw_recipe.get("flavorTags") or [])
    taste_vec = raw_recipe.get("tasteVector")
    if not taste_vec:
        taste_vec = create_taste_vector(tags, name, ingredients)

    has_nutrition = evaluate_has_nutrition_data(ingredients, base_servings, serving_verified, nutrition_table)
    source_type = raw_recipe.get("sourceType", "community")
    cookable = bool(raw_recipe.get("cookable", len(steps) > 0))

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
            base_servings, serving_verified, parsed_quantities = read_quantities(amounts_entry)

        if not video_id:
            video_id = yunyoujun_ref["byExactName"].get(normalize_dish_key(raw["name"]), "")

        # 补充对应食材精确用量与主副料标记
        ingredient_list = raw.get("ingredients", [])
        for index in range(len(ingredient_list)):
            ingredient = ingredient_list[index]
            ingredient_name = ingredient.get("name", "")
            short_name = re.sub(r"[（(][^）)]*[）)]", "", ingredient_name).strip()
            ingredient["isMain"] = index < MAIN_FOOD_COUNT
            quantity = parsed_quantities.get(ingredient_name)
            if quantity is None:
                quantity = parsed_quantities.get(short_name)
            if quantity is not None and serving_verified:
                canonical_id = resolve_canonical_ingredient_id(ingredient_name, vocab)
                if quantity[1] in ("ml", "毫升"):
                    if canonical_id in ("cooking_oil", "rapeseed_oil", "olive_oil", "sesame_oil", "chili_oil"):
                        ingredient["grams"] = round(quantity[0] * OIL_GRAMS_PER_ML, 1)
                    elif canonical_id in WATER_LIKE_LIQUIDS:
                        ingredient["grams"] = round(quantity[0], 1)
                else:
                    ingredient["grams"] = round(quantity[0], 1)
                ingredient["amountText"] = str(quantity[0]) + quantity[1]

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
    name = sichuan.read_name(raw_text)
    if not name:
        return None
    ingredients = sichuan.read_ingredients(raw_text)
    original_steps = sichuan.read_actions(raw_text)
    if not ingredients or not original_steps:
        return None
    structured_steps = sichuan.structure_steps(original_steps)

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
        "originalIngredients": ingredient_text(ingredients),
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
            clean_name = xiachufang.candidate_name(obj)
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
    for index, source in enumerate(xcf_raw_list):
        clean_name = xiachufang.recipe_name(source)
        ingredients = xiachufang.read_ingredients(source.get("recipeIngredient", []))
        if len(ingredients) < xiachufang.MIN_PARSED_FOODS:
            continue
        actions = xiachufang.read_actions(source.get("recipeInstructions", []))
        if len(actions) < xiachufang.MIN_STEPS:
            continue
        clean_steps = xiachufang.structure_steps(actions)
        category = xiachufang.classify_category(clean_name, ingredients)
        all_step_text = "\n".join(actions)
        tags = create_taste_tags(clean_name, all_step_text)
        if not tags:
            tags.append(category)

        difficulty = 1
        difficulty_label = "新手"
        if len(clean_steps) >= xiachufang.INTERMEDIATE_STEPS:
            difficulty = 2
            difficulty_label = "适中"

        video_id = yunyoujun_ref["byExactName"].get(normalize_dish_key(clean_name), "")
        recipe_id = create_stable_id("xcf", clean_name + "_" + str(index))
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
            "difficultyLabel": difficulty_label,
            "cookMinutes": None,
            "baseServings": None,
            "servingAmountsVerified": False,
            "ingredients": ingredients,
            "steps": clean_steps,
            "notes": ["原方克重为整锅用量。"],
            "originalIngredients": ingredient_text(ingredients),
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
        for position in range(len(stuff_parts)):
            part = stuff_parts[position].strip()
            if part:
                ingredients.append({"name": part, "amountText": "", "isMain": position < MAIN_FOOD_COUNT})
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
        raw_tags = re.split(r"[、,，\s]+", tags_raw)
        for word in raw_tags + methods:
            tag = word.strip()
            if tag and tag not in flavor_tags:
                flavor_tags.append(tag)
        if not flavor_tags:
            flavor_tags.append("视频教学")

        category = "视频教程"
        if tools:
            category = tools[0]
        elif methods:
            category = methods[0]

        difficulty_text = str(row.get("difficulty") or "").strip()
        difficulty = 1
        if "难" in difficulty_text:
            difficulty = 2
        if not difficulty_text:
            difficulty_text = "视频教学"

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
            "flavorTags": flavor_tags[:VIDEO_TAG_LIMIT],
            "difficulty": difficulty,
            "difficultyLabel": difficulty_text,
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


def read_builtin_dish_name_keys():
    """读取招牌菜与 AI 扩展库的菜名，防止第二层检索池重复收录"""
    recipes_js = (DATA_DIR / "recipes.js").read_text(encoding="utf-8")
    keys = set()
    for match in re.finditer(r'"name"\s*:\s*"([^"]+)"', recipes_js):
        keys.add(normalize_dish_key(match.group(1)))
    return keys


def write_outputs(nutrition_table, kitchen_units, vocab, curated_recipes, search_pool_recipes):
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

    # 两批数据先一起核对，缺少任意一份家用做法就停止导出
    clean_food_rows(curated_recipes)
    clean_food_rows(search_pool_recipes)
    reviewed = {}
    curated_recipes = select_home_recipes(curated_recipes, reviewed)
    pool = rebuild_modern_pool(search_pool_recipes)
    search_pool_recipes = select_home_recipes(pool, reviewed)
    check_guide_ids(reviewed)
    for dish in curated_recipes:
        review_photo(dish)
    curated_json = json.dumps(curated_recipes, ensure_ascii=False, separators=(",", ":"))
    CURATED_OUTPUT_FILE.write_text(
        "/* 第一层：现代精选互动菜谱库（含 HowToCook、川菜复原版、三明治，统一 Schema） */\n"
        "var RECIPE_CURATED_LIBRARY = " + curated_json + ";\n",
        encoding="utf-8"
    )

    # 第二批只包含有完整文字做法的菜，视频作为补充
    pool_json = json.dumps(search_pool_recipes, ensure_ascii=False, separators=(",", ":"))
    SEARCH_POOL_OUTPUT_FILE.write_text(
        "/* 第二层：现代家常菜、下厨房公开语料和食用手册视频索引 */\n"
        "var RECIPE_SEARCH_POOL = " + pool_json + ";\n",
        encoding="utf-8"
    )

    # 6. 统一合并全部开源许可与出处说明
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
    license_parts.append(source_notice())
    LICENSE_OUTPUT_FILE.write_text("\n\n".join(license_parts), encoding="utf-8")

    # 7. 清理历史遗留零散文件
    for old_path in LEGACY_FILES_TO_REMOVE:
        if old_path.is_file():
            old_path.unlink()
    return len(curated_recipes), len(search_pool_recipes)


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

    curated_count, pool_count = write_outputs(nutrition_table, kitchen_units, vocab, curated_recipes, search_pool_recipes)

    print("BUILD_SUCCESS:")
    print("  Nutrition items:", len(nutrition_table))
    print("  Kitchen units:", len(kitchen_units))
    print("  Curated Tier 1:", curated_count)
    print("  Search Pool Tier 2:", pool_count)


if __name__ == "__main__":
    main()
