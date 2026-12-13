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
