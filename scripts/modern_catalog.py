"""把按菜名重新编写的现代做法加入现有检索池，保留原菜谱编号和来源"""

from pathlib import Path

from beginner_guides import MODERN, apply_guide, read_catalog

# 固定上游版本，日后来源变动时仍然能按 sourceId 查回每道菜
SOURCE_COMMIT = "02a54789f23bad9790d5c66b8cc10916e084afa8"
SOURCE_ROOT = "https://github.com/Jiayu-zheng1/EveryDay_Food/tree/" + SOURCE_COMMIT
LICENSE = Path(__file__).parent / "data/everyday_license.txt"
LICENSE_HEADING = "=== EveryDay Food · MIT ==="
SOURCE_TYPE = "everyday"

# 这些原图是包装、示例菜或备菜过程。保留可供查阅的素材，封面另选
PROCESS_PHOTOS = {
    "泰国手标红茶": "红茶包装",
    "披萨饼皮": "用这份饼皮烤出的披萨",
    "蒜蓉炒芹菜": "切好的芹菜丁",
    "卤菜": "卤牛肉示例"
}


def source_notice():
    """整库导入和离线更新都保留数据作者的许可及改编说明"""
    notice = LICENSE.read_text(encoding="utf-8").strip()
    return LICENSE_HEADING + "\nSource: " + SOURCE_ROOT + "\n两人份家用做法由饭事有谱重新编写\n" + notice


def review_photo(dish):
    """核对菜名和照片内容，分清成品、配料及同系列其他做法"""
    name = dish["name"]
    photos = dish.get("photos", [])
    if name == "桂林十八酿":
        # 系列页的第一张是流程图，选同页的苦瓜酿实拍作为代表
        for photo in photos:
            if photo["caption"] == "苦瓜酿":
                dish["image"] = photo["url"]
    if name in PROCESS_PHOTOS:
        for photo in photos:
            if photo["url"] == dish["image"]:
                photo["caption"] = PROCESS_PHOTOS[name]
        dish["image"] = ""
    if name == "羊肉汤":
        # 原图拍的是羊杂汤，不作为这道菜的成品或步骤图
        dish["image"] = ""
        dish["photos"] = []
        for step in dish["steps"]:
            step["images"] = []


def modern_recipe(key, guide, catalog):
    """按应用统一格式生成两人份菜谱，营养和花费由实际用量另算"""
    dish = {
        "id": key, "name": guide["name"], "aliases": [], "image": "",
        "category": guide["category"], "categoryGroup": "home_cooking",
        "sourceType": SOURCE_TYPE, "sourceName": "每日食光", "sourceUrl": SOURCE_ROOT,
        "sourceId": guide["sourceId"], "licenseId": "mit",
        "licenseNotice": "MIT · Copyright (c) 2026 Jiayu Zheng",
        "videoId": "", "tools": [], "methods": [], "difficulty": guide["difficulty"],
        "variants": [], "photos": [], "originalAmountLines": [],
        "originalIngredients": "", "originalMethod": ""
    }
    apply_guide(dish, catalog)
    return dish


def rebuild_modern_pool(recipes):
    """先去掉上一次导出的条目，再追加新版，重复执行不会把同一批菜添加两次"""
    catalog = read_catalog()
    result = []
    names = set()
    for recipe in recipes:
        if recipe["sourceType"] != SOURCE_TYPE:
            result.append(recipe)
            names.add(recipe["name"])
    for key, guide in MODERN.items():
        if guide["name"] in names:
            raise ValueError("检索池菜名重复：" + guide["name"])
        names.add(guide["name"])
        result.append(modern_recipe(key, guide, catalog))
    return result
