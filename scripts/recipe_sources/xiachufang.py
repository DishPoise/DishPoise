"""下厨房来源的菜名筛选、食材拆分和步骤转换"""

import re

from .steps import MAIN_FOOD_COUNT, heat_label, timer_seconds

# 长度按字符计算，数量按原始食材和有效步骤计算。筛选顺序会影响旧菜谱编号
MIN_NAME_LENGTH = 2
MAX_NAME_LENGTH = 14
MIN_FOODS = 3
MAX_FOODS = 16
MIN_PARSED_FOODS = 2
MIN_STEPS = 3
MAX_STEPS = 12
INTERMEDIATE_STEPS = 7
CATEGORY_FOOD_COUNT = 3

# 过滤过短的步骤，以及只写了拍照、摆盘等字样的短句
MIN_ACTION_LENGTH = 4
BRIEF_ACTION_LENGTH = 8
LEAD_AMOUNT_PATTERN = re.compile(r"^([0-9一二两三四五六七八九十半./~～-]+(?:\s*(?:个|只|根|片|瓣|把|勺|汤匙|茶匙|碗|杯|盒|袋|块|条|颗|kg|g|克|千克|公斤|斤|两|ml|毫升)))\s*(.+)$", re.I)
TAIL_AMOUNT_PATTERN = re.compile(r"^(.+?)\s+([0-9一二两三四五六七八九十半适量少许许些./~～-]+.*)$")
VALID_DISH_NAME_PATTERN = re.compile(r"^[\u4e00-\u9fff0-9A-Za-z·（）()]+$")

XCF_BAD_NAME_WORDS = [
    "微信", "淘宝", "公众号", "微博", "打卡", "作业", "交作业",
    "测试", "凑数", "合集", "选购", "怎么挑", "如何保存", "教程贴"
]
XCF_TRIVIAL_STEP_WORDS = [
    "完成", "开动", "拍照", "成品", "开吃", "交作业", "摆盘", "美美哒", "享用"
]


def recipe_name(raw):
    """去掉来源标题统一带上的尾词，筛选和生成编号使用同一个菜名"""
    return re.sub(r"的做法$", "", str(raw.get("name") or "").strip()).strip()


def split_ingredient(raw_line):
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


def classify_category(name, ingredients):
    """根据菜名和主料将下厨房菜谱归入简洁统一的家常分类"""
    if "汤" in name or "粥" in name or "羹" in name:
        return "汤羹"
    if any_keyword_in(name, ("蛋糕", "饼干", "曲奇", "布丁", "吐司", "慕斯", "蛋挞", "甜点", "芝士焗")):
        return "甜点"
    if any_keyword_in(name, ("面", "饭", "饺", "饼", "馒头", "包子", "吐司")):
        return "主食"
    main_names = []
    for item in ingredients[:CATEGORY_FOOD_COUNT]:
        main_names.append(item["name"])
    food_names = " ".join(main_names)
    aquatic_words = ("鱼", "虾", "蟹", "蛤", "鱿鱼", "贝", "海鲜", "花甲", "生蚝")
    meat_words = ("猪肉", "五花肉", "排骨", "里脊", "牛肉", "牛腩", "肥牛", "羊肉", "鸡肉", "鸡翅", "鸡腿", "鸭肉", "培根", "腊肠", "火腿")
    if any_keyword_in(name, aquatic_words) or any_keyword_in(food_names, aquatic_words):
        return "水产"
    if any_keyword_in(name, meat_words) or any_keyword_in(food_names, meat_words):
        return "荤菜"
    return "素菜"


def any_keyword_in(text, keywords):
    """判断文本中是否包含词表内的任意词语"""
    for word in keywords:
        if word in text:
            return True
    return False


def candidate_name(raw_obj):
    """按食材、步骤和广告关键词筛选下厨房菜谱"""
    clean_name = recipe_name(raw_obj)
    if not MIN_NAME_LENGTH <= len(clean_name) <= MAX_NAME_LENGTH:
        return ""
    if VALID_DISH_NAME_PATTERN.fullmatch(clean_name) is None:
        return ""
    for bad_word in XCF_BAD_NAME_WORDS:
        if bad_word in clean_name:
            return ""

    foods = raw_obj.get("recipeIngredient")
    steps = raw_obj.get("recipeInstructions")
    if not isinstance(foods, list) or not isinstance(steps, list):
        return ""
    if not MIN_FOODS <= len(foods) <= MAX_FOODS:
        return ""

    actions = read_actions(steps)
    if not MIN_STEPS <= len(actions) <= MAX_STEPS:
        return ""
    return clean_name


def read_actions(steps):
    """初筛和最终导入共用同一组有效步骤，避免两次计数不一致"""
    actions = []
    for raw in steps:
        action = str(raw or "").strip()
        if len(action) < MIN_ACTION_LENGTH:
            continue
        if action in XCF_TRIVIAL_STEP_WORDS:
            continue
        if len(action) <= BRIEF_ACTION_LENGTH and any_keyword_in(action, XCF_TRIVIAL_STEP_WORDS):
            continue
        actions.append(action)
    return actions


def read_ingredients(raw_items):
    """沿用原食材顺序判断主料，即使其中有空行也不改变后面食材的位置"""
    ingredients = []
    for index, value in enumerate(raw_items):
        food = split_ingredient(value)
        if food and food["name"]:
            food["isMain"] = index < MAIN_FOOD_COUNT
            ingredients.append(food)
    return ingredients


def structure_steps(actions):
    """用操作的第一小句作为标题，同时保留完整做法"""
    steps = []
    for action in actions:
        parts = re.split(r"[，。；：、！?？\n]", action, maxsplit=1)
        title = parts[0].strip() or "制作步骤"
        steps.append({
            "title": title,
            "action": action,
            "heat": heat_label(action),
            "timerSeconds": timer_seconds(action, True)
        })
    return steps
