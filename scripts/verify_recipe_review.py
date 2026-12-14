"""检查导入菜谱的调味步骤和发布到手机的筛查结果"""

import json
from copy import deepcopy
from pathlib import Path

from beginner_guides import GUIDES, MODERN
from modern_catalog import SOURCE_TYPE
from recipe_sources import quantities, sichuan, xiachufang
from recipe_review import review_recipes, select_home_recipes, validate_instructions


DATA_FOLDER = Path(__file__).resolve().parents[1] / "frontend" / "data"
LIBRARIES = ["recipe_curated_library.js", "recipe_search_pool.js"]


def check_sources():
    """用短样例核对原料解析、跨行步骤、时间范围和单份公式，不需要下载来源库"""
    lines = [
        r"\begin{recipe}[1]{测试小炒}",
        r"\ingredient{青椒}{2个}",
        r"\preparation", "切成小块",
        r"\step 中火炒 2 分钟", "翻动防粘",
        r"\step 再炒 1 至 2 分钟", r"\end{recipe}"
    ]
    text = "\n".join(lines)
    assert sichuan.read_name(text) == "测试小炒"
    assert sichuan.read_ingredients(text)[0]["amountText"] == "2个"
    steps = sichuan.structure_steps(sichuan.read_actions(text))
    assert steps[1]["timerSeconds"] == 120 and steps[1]["heat"] == "中火"
    assert steps[1]["action"].endswith("翻动防粘")
    assert steps[2]["timerSeconds"] == 0

    ingredients = xiachufang.read_ingredients(["300g五花肉", "鸡蛋 2个", "少许盐"])
    assert ingredients[0]["name"] == "五花肉" and ingredients[0]["amountText"] == "300g"
    assert ingredients[1]["amountText"] == "2个"
    assert ingredients[2]["name"] == "盐" and not ingredients[2]["isMain"]
    actions = xiachufang.read_actions(["洗净切丝", "摆盘拍照", "大火炒 30 秒，盛出"])
    assert len(actions) == 2
    assert xiachufang.structure_steps(actions)[1]["timerSeconds"] == 30

    fixed = {"op": "literal", "lower": 0.2, "unit": "kg"}
    scaled = {"op": "multiply", "args": [fixed, {"op": "servings"}]}
    assert quantities.read_amount(fixed) == [200, "g", False]
    assert quantities.read_amount(scaled) == [200, "g", True]
    assert quantities.read_servings([{"text": "2 至 3 人份"}]) is None
    assert quantities.read_amount({"op": "multiply", "args": []}) is None


def check_seasoning():
    """用一份简短菜谱验证原文用量、缺失调味时机和重复检查"""
    recipe = {
        "name": "清炒花菜",
        "sourceName": "HowToCook",
        "cookMinutes": 1,
        "ingredients": [
            {"name": "花菜", "amountText": "300克"},
            {"name": "食盐", "amountText": ""}
        ],
        "originalAmountLines": ["- 食盐 2-3 克"],
        "steps": [
            {"action": "花菜掰成大小均匀的小朵，清洗后沥干水分。", "timerSeconds": 0},
            {"action": "锅烧热，倒入 15ml 食用油，放入花菜翻炒一分钟。", "timerSeconds": 60}
        ]
    }
    review_recipes([recipe])
    assert "食盐" in recipe["reviewReason"]
    assert recipe["ingredients"][1]["amountText"] == "2-3克"
    assert recipe["ingredients"][2]["amountText"] == "15ml"
    assert recipe["cookMinutes"] is None

    recipe["steps"][1]["action"] = recipe["steps"][1]["action"] + "加盐炒匀，花梗熟透后盛出。"
    review_recipes([recipe])
    assert recipe["reviewReason"] == ""
    assert len(recipe["ingredients"]) == 3

    recipe["steps"][1]["action"] = recipe["steps"][1]["action"] + "沿锅边淋入生抽。"
    review_recipes([recipe])
    assert recipe["reviewReason"] == "食材表缺少生抽"


def check_incomplete_examples(example):
    """用损坏的副本验证缺步骤、错分量和超时都会被挡住，不改正式菜谱"""
    missing = deepcopy(example)
    missing["steps"] = []
    mismatch = deepcopy(example)
    mismatch["ingredients"][0]["grams"] = mismatch["ingredients"][0]["grams"] + 1
    wrong_time = deepcopy(example)
    wrong_time["steps"][0]["timerSeconds"] = wrong_time["cookMinutes"] * 60 + 1
    for invalid in (missing, mismatch, wrong_time):
        try:
            validate_instructions(invalid)
        except ValueError:
            continue
        raise AssertionError("错误的配方通过了检查：" + invalid["name"])

    video = {"id": "test_video", "name": "仅供查阅", "videoId": "video", "steps": []}
    assert select_home_recipes([video], {}) == [], "单独的视频索引不能作为完整菜谱"


def check_featured():
    """两组招牌菜也复查正文和分次下料，避免只检查从网上导入的菜"""
    text = (DATA_FOLDER / "recipes.js").read_text(encoding="utf-8")
    decoder = json.JSONDecoder()
    count = 0
    for name in ("RECIPES_DATA", "AI_EXTENDED_RECIPE_KB"):
        start = text.index("[", text.index("var " + name + " ="))
        recipes, end = decoder.raw_decode(text, start)
        for dish in recipes:
            validate_instructions(dish)
            count = count + 1
    assert count == 10
    print("招牌菜", count)


def check_library(filename, reviewed):
    """核对离线重建结果和包内数据，不允许资料不完整的条目被静默跳过"""
    text = (DATA_FOLDER / filename).read_text(encoding="utf-8")
    payload = text[text.index("["):text.rindex("]") + 1]
    expected = json.loads(payload)
    recipes = select_home_recipes(json.loads(payload), reviewed)
    assert len(recipes) == len(expected), "请移除未核对的导入条目"
    for index in range(len(recipes)):
        dish = recipes[index]
        key = dish["id"]
        assert dish == expected[index], "请更新家用菜谱 " + dish["name"]
        assert not dish["reviewReason"] and dish["cookable"], dish["name"]
        assert dish["servingAmountsVerified"] and dish["baseServings"] == 2, key
        for step in dish["steps"]:
            assert step["clips"], key
        if dish["sourceType"] == SOURCE_TYPE:
            assert dish["sourceId"] == MODERN[key]["sourceId"], key
            assert len(dish["steps"]) >= 5, key
    print(filename, "可跟做", len(recipes))


if __name__ == "__main__":
    check_sources()
    check_seasoning()
    check_featured()
    reviewed_ids = {}
    for library in LIBRARIES:
        check_library(library, reviewed_ids)
    check_incomplete_examples(reviewed_ids["howtocook_dacc0e7e690a15f0"])
    assert set(reviewed_ids) == set(GUIDES), "请检查是否遗漏家用版菜谱"
