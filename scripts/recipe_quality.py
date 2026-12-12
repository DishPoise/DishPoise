"""整理导入菜谱的用量、做法和食材分组"""

TOOLS = {
    "砧板", "菜刀", "平底煎锅", "厨房用夹", "微波炉", "空气炸锅",
    "烤箱", "烤盘", "电饭锅", "平底锅", "锅"
}

# 用菜谱编号和句子开头定位需要整理的文字，保留作者给出的用量、温度和时间
STEP_WORDING = {
    "howtocook_9990afe9babe2653": (
        "老豆腐切片 （", "老豆腐切片", "老豆腐切成约 1.2 厘米厚的片，每人约 5 片。"
    ),
    "xcf_7fe9cb62c665a50a": (
        "温度160度，时间20分钟", "烤制蛋糕", "160℃ 烤约 20 分钟，根据自家烤箱的温差调整。"
    ),
    "xcf_a57111c865697945": (
        "纸杯准备好，装入面糊", "装杯烘烤",
        "纸杯装入面糊至八分满，放入预热好的烤箱。上火 151℃、下火 150℃，烤约 55 分钟，按烤箱温差调整。"
    )
}

# 用量行和备注都是文本列表，按字段名选择需要修改的列表
LINE_WORDING = {
    "howtocook_ec9f0780bddb3fb4": (
        "notes", "1. 常见原料的换算", "1. 常见原料的体积与重量换算表（约值）"
    ),
    "howtocook_29c228e47a501f08": (
        "originalAmountLines", "- 鸡精的家庭用量", "- 鸡精用同一把小盐匙量七至九成，估算约 1 g。"
    ),
    "howtocook_ecbf1bf555cf90ed": (
        "originalAmountLines", "* 酱油 : 醋 : 油泼辣子 =", "* 酱油 : 醋 : 油泼辣子约为 3 : 2 : 2，按蕨根粉的分量调整酱料总量。"
    )
}

# 每行依次记录食材编号、名称、原文用量、已明确的克数和忌口分组
# 用量为区间时保留原文的上下限
VERIFIED_ROWS = {
    "howtocook_65787a402898eee6": [
        ("prawn", "大虾", "8–10 只，约 200 克", 200, "shrimp"),
        ("butter", "无盐黄油", "30 克", 30, "milk"),
        ("garlic", "大蒜", "4 瓣，约 20 克", 20, "garlic"),
        ("white_wine", "白葡萄酒", "15 毫升，可选", None, ""),
        ("lemon", "柠檬", "四分之一个", None, ""),
        ("olive_oil", "橄榄油", "10 毫升", None, "")
    ],
    "howtocook_0eb9f4426ab5d8da": [
        ("pork_belly", "猪五花肉", "约 3–4 斤", None, "pork_loin"),
        ("ginger", "生姜", "6 片", None, ""),
        ("rock_sugar", "冰糖", "15 克", 15, ""),
        ("soy_sauce", "生抽", "10 毫升", None, ""),
        ("dark_soy", "老抽", "15 毫升", None, ""),
        ("cooking_wine", "料酒", "5 毫升", None, ""),
        ("water", "开水", "600–900 毫升", None, ""),
        ("bay_leaf", "香叶", "3 片", None, ""),
        ("star_anise", "八角", "2 个", None, ""),
        ("quail_egg", "鹌鹑蛋", "0–2 个，可选", None, "egg"),
        ("tofu_skin", "豆皮", "0–80 克，可选", None, ""),
        ("salt", "盐", "2–3 克", None, "")
    ],
    "howtocook_ecae5220671c39af": [
        ("egg", "鸡蛋", "2 个", None, "egg"),
        ("water", "水", "200 毫升", None, ""),
        ("dried_shrimp", "虾皮", "10 个，可选", None, "shrimp"),
        ("scallion", "葱", "5 克，可选", 5, "scallion"),
        ("salt", "盐", "3 克", 3, ""),
        ("soy_sauce", "酱油", "可选", None, ""),
        ("sesame_oil", "香油", "1 毫升，可选", None, "")
    ]
}


def edit_recipe_wording(recipe):
    """根据菜谱编号整理已核对的动作、用量和备注"""
    recipe_id = recipe["id"]
    if recipe_id in STEP_WORDING:
        rule = STEP_WORDING[recipe_id]
        prefix = rule[0]
        for step in recipe["steps"]:
            if step["action"].startswith(prefix):
                step["title"] = rule[1]
                step["action"] = rule[2]
                break

    if recipe_id in LINE_WORDING:
        rule = LINE_WORDING[recipe_id]
        field = rule[0]
        prefix = rule[1]
        lines = recipe.get(field, [])
        for index in range(len(lines)):
            if lines[index].startswith(prefix):
                lines[index] = rule[2]
                break


def verified_ingredients(rows):
    """把核过原文的食材列表还原为菜谱库的通用格式"""
    ingredients = []
    for row in rows:
        ingredients.append({
            "id": row[0],
            "avoidGroup": row[4],
            "name": row[1],
            "grams": row[3],
            "amountText": row[2],
            "isMain": len(ingredients) == 0
        })
    return ingredients


def clean_food_rows(recipes):
    """整理菜谱文案，把工具和说明从食材表移到相应字段，返回移出行数"""
    moved = 0
    for recipe in recipes:
        edit_recipe_wording(recipe)
        foods = []
        for item in recipe["ingredients"]:
            name = item["name"].strip()
            if name in TOOLS or name.startswith(("工具：", "需要烤箱")):
                if name not in recipe["tools"]:
                    recipe["tools"].append(name)
            elif name == "工具" or name.startswith(("注：", "备注：", "#")):
                if name not in recipe["notes"]:
                    recipe["notes"].append(name)
            else:
                foods.append(item)
                continue
            moved = moved + 1

        if recipe["id"] in VERIFIED_ROWS:
            foods = verified_ingredients(VERIFIED_ROWS[recipe["id"]])
        recipe["ingredients"] = foods
    return moved
