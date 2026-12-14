"""离线重建家用菜谱、分步手册和来源说明，保留其他做法的原始编号"""

import json
from pathlib import Path

from beginner_guides import GUIDES, MODERN, REGIONAL, REVISED
from recipe_review import check_guide_ids, select_home_recipes
from modern_catalog import LICENSE_HEADING, rebuild_modern_pool, review_photo, source_notice

ROOT = Path(__file__).resolve().parents[1]
FOLDER = ROOT / "frontend" / "data"
BOOK = ROOT / "docs" / "beginner_recipes.md"
LIBRARIES = ["recipe_curated_library.js", "recipe_search_pool.js"]
INTRO = """# 饭事有谱 · 两人份家用菜谱

按两人份备料，克数是该步实际投入的量。总时长包含备料与等待。增加人数时用量按比例换算，锅小就分批，按每锅的食物状态决定何时出锅。

这次补全的做法还参考了[四川菜谱](https://github.com/neo954/sichuan-cookbook)和[食用手册](https://github.com/YunYouJun/cook)，沿用各自的菜谱编号。

现代家常菜取自[每日食光的公开食谱](https://github.com/Jiayu-zheng1/EveryDay_Food/tree/02a54789f23bad9790d5c66b8cc10916e084afa8)，按家庭厨房的做法重新设计用量、下料顺序、火候和熟度判断。计时按分、秒显示，满一小时后显示时、分、秒，浸泡等需提前安排的事项见各道菜的说明。

原有配方基于 [HowToCook](https://github.com/Anduin2017/HowToCook) 和[下厨房菜谱语料](https://huggingface.co/datasets/xzm1999/XiaChuFang_Recipe_Corpus) 重新编写。选题参考[乐活干饭的菜系示例](https://github.com/txegoo/lehuo-eat/blob/82f7d927b106ca678e852cd80d49a630d1e1dccf/src/views/About.vue)和[酱料用途](https://github.com/txegoo/lehuo-eat/blob/82f7d927b106ca678e852cd80d49a630d1e1dccf/src/config/sauces.ts)，保留原菜谱编号和来源。菜系表示家常做法的风味方向。

熟度参考 [FoodSafety.gov 中心温度表](https://www.foodsafety.gov/food-safety-charts/safe-minimum-internal-temperatures)、[CDC 生蚝处理](https://www.cdc.gov/vibrio/prevention/index.html)、[香港食物安全中心豆类处理](https://www.cfs.gov.hk/english/multimedia/multimedia_pub/multimedia_pub_fsf_139_04.html)和[英国食品标准局米饭处理](https://www.food.gov.uk/sites/default/files/media/document/sfbb-chinese-05-cooking-04-rice_0.pdf)。"""


def update_library(path, reviewed):
    """把两批数据都收至已核对的配方范围内，保留原来的脚本声明"""
    text = path.read_text(encoding="utf-8")
    start = text.index("[")
    end = text.rindex("]") + 1
    dishes = json.loads(text[start:end])
    if path.name == "recipe_search_pool.js":
        dishes = rebuild_modern_pool(dishes)
    dishes = select_home_recipes(dishes, reviewed)
    for dish in dishes:
        review_photo(dish)
    content = json.dumps(dishes, ensure_ascii=False, separators=(",", ":"))
    return text[:start] + content + text[end:]


def recipe_page(dish, number):
    """使用应用内同一份步骤和用量生成可阅读的菜谱页"""
    lines = ['<a id="dish-' + str(number) + '"></a>', "", "## " + dish["name"], ""]
    lines.append(dish["cuisine"] + " · " + dish["category"] + " · " + dish["difficultyLabel"] + " · " + str(dish["cookMinutes"]) + " 分钟")
    if dish["guideNote"]:
        lines.append("")
        lines.append(dish["guideNote"])
    lines.append("")
    for index, step in enumerate(dish["steps"], start=1):
        heading = step["title"] + " · " + step["heat"]
        if step["timerSeconds"]:
            minutes, seconds = divmod(step["timerSeconds"], 60)
            if minutes >= 60:
                hours, minutes = divmod(minutes, 60)
                heading = heading + f" · {hours}:{minutes:02d}:{seconds:02d}"
            else:
                heading = heading + f" · {minutes:02d}:{seconds:02d}"
        lines.append(str(index) + ". **" + heading + "**  " + step["action"])
    return "\n".join(lines)


def refresh():
    """先核对完整合集再写文件，避免只更新了其中一个库"""
    reviewed = {}
    outputs = {}
    for filename in LIBRARIES:
        path = FOLDER / filename
        outputs[path] = update_library(path, reviewed)
    check_guide_ids(reviewed)
    pages = []
    sections = [INTRO]
    for title, collection in [("原有家常菜", GUIDES), ("地方风味菜", REGIONAL), ("现代家常菜", MODERN), ("补全的家常菜", REVISED)]:
        names = []
        for key in collection:
            if collection is GUIDES and (key in REGIONAL or key in MODERN or key in REVISED):
                continue
            dish = reviewed[key]
            number = len(pages) + 1
            pages.append(recipe_page(dish, number))
            names.append("[" + dish["name"] + "](#dish-" + str(number) + ")")
        sections.append("**" + title + "**　" + " · ".join(names))
    outputs[BOOK] = "\n\n".join(sections + pages) + "\n"
    license_file = FOLDER / "recipe_source_licenses.txt"
    previous = license_file.read_text(encoding="utf-8").split(LICENSE_HEADING)[0]
    outputs[license_file] = previous.rstrip() + "\n\n" + source_notice() + "\n"
    for path in outputs:
        path.write_bytes(outputs[path].encode("utf-8"))
    print("已更新家用菜谱", len(pages))


if __name__ == "__main__":
    refresh()
