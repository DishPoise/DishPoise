"""按来源原文修正食材表，保留工具、分组和来源备注"""

TOOLS = {
    "砧板", "菜刀", "平底煎锅", "厨房用夹", "微波炉", "空气炸锅",
    "烤箱", "烤盘", "电饭锅", "平底锅", "锅"
}

# 每行依次记录食材编号、名称、原文用量、已明确的克数和忌口分组
# 数量有范围时保留原文，避免把区间随意换算为一个重量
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
    """把误入购物清单的工具和说明移回相应字段，返回移出行数"""
    moved = 0
    for recipe in recipes:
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
