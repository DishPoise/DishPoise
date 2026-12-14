"""根据来源的风味标签和原料，给家用配方生成初始口味分"""

# 配方没有明确标签时沿用基础分，后续规则只调整与标签相关的维度
BASE_TASTE = {"savory": 60, "spicy": 25, "sweetSour": 28, "light": 58, "wokAroma": 45}
SPICY = {"spicy": 82, "light": 36, "wokAroma": 78}
SWEET_SOUR = {"sweetSour": 78}
SAVORY = {"savory": 76}
LIGHT = {"light": 86, "spicy": 18}
STIR_FRIED = {"wokAroma": 76}


def create_taste_vector(tags, name, ingredients):
    """按标签和用料更新五项分值，最后结合菜名中的实际做法校正清淡度和锅气"""
    vector = BASE_TASTE.copy()
    description = " ".join(tags) + " " + name
    food_names = []
    for item in ingredients:
        food_names.append(item.get("name", ""))
    foods = " ".join(food_names)

    if "香辣" in description or "麻辣" in description or "辣椒" in foods or "花椒" in foods or "豆瓣" in foods:
        vector.update(SPICY)
    if "酸甜" in description or "糖醋" in description or "番茄" in foods or "醋" in foods:
        vector.update(SWEET_SOUR)
    if "咸鲜" in description or "下饭" in description or "生抽" in foods or "蚝油" in foods:
        vector.update(SAVORY)
    if "清淡" in description or "蒸" in name or "水煮" in name or "凉拌" in name:
        vector.update(LIGHT)
    if "锅气" in description or "炒" in name or "煸" in name:
        vector.update(STIR_FRIED)
    return vector
