"""检查导入菜谱的调味步骤和发布到手机的筛查结果"""

import json
from pathlib import Path

from beginner_guides import GUIDES
from recipe_review import review_recipes


DATA_FOLDER = Path(__file__).resolve().parents[1] / "frontend" / "data"
LIBRARIES = ["recipe_curated_library.js", "recipe_search_pool.js"]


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


def check_library(filename, reviewed):
    """逐条重新检查打包的数据，确保发布的标记与当前规则一致"""
    text = (DATA_FOLDER / filename).read_text(encoding="utf-8")
    payload = text[text.index("["):text.rindex("]") + 1]
    recipes = json.loads(payload)
    review_recipes(recipes)
    expected = json.loads(payload)
    ready = 0
    for index in range(len(recipes)):
        dish = recipes[index]
        assert dish == expected[index], "请更新菜谱筛查结果 " + dish["name"]
        if not dish["reviewReason"]:
            assert dish["id"] in GUIDES, "精选菜谱需要对应的家用版做法"
            reviewed.add(dish["id"])
            ready = ready + 1
    print(filename, "可推荐", ready, "总计", len(recipes))


if __name__ == "__main__":
    check_seasoning()
    reviewed_ids = set()
    for library in LIBRARIES:
        check_library(library, reviewed_ids)
    assert reviewed_ids == set(GUIDES), "请检查是否遗漏家用版菜谱"
