"""导入现代菜谱时恢复用量，检查食材、调味和步骤是否对应"""

import math
import re

from beginner_guides import GUIDES, apply_guide, read_catalog

# 只接收完整的单项用量，区间和量具沿用原单位
AMOUNT = r"(?:约|大约)?[一二三四五六七八九十半两\d.]+(?:[-~～至–][一二三四五六七八九十半两\d.]+)?"
UNIT = r"(?:千克|公斤|毫升|克|kg|g|ml|小勺|大勺|汤匙|茶匙|勺|根|瓣|只|个|片|块|条|颗|枚|把|斤|两|段|张|头|粒|碗)"
PORTION = re.compile(AMOUNT + UNIT + r"|适量|少许", re.I)

# 同一食材的常见叫法和切配后的名称
FOOD_NAMES = {
    "食盐": ("盐",), "食用盐": ("盐",), "精盐": ("盐",),
    "糖": ("糖",), "白砂糖": ("白糖", "砂糖", "加糖", "放糖"),
    "白糖": ("砂糖", "加糖", "放糖"), "鸡蛋": ("蛋液", "蛋黄", "蛋白", "蛋清"),
    "番茄": ("西红柿",), "西红柿": ("番茄",),
    "大蒜": ("蒜",), "蒜瓣": ("蒜",), "蒜头": ("蒜",),
    "小葱": ("葱",), "香葱": ("葱",), "生姜": ("姜",),
    "姜片": ("姜",), "姜末": ("姜",), "葱花": ("葱",),
    "蒜末": ("蒜",), "蒸鱼豉油": ("豉油",), "玉米淀粉": ("淀粉",),
    "清水": ("水",), "开水": ("水",), "热水": ("水",),
    "食用油": ("热油", "油热", "锅中油", "底油", "加油", "倒油", "放油", "淋油", "刷油", "少许油")
}
SEASONING = re.compile("盐|糖|生抽|老抽|酱油|醋|蚝油|料酒|酱|胡椒|花椒|辣椒|鸡精|味精|香油|淀粉|孜然|咖喱|豉油|五香粉|豆豉")
SPECIALTY = re.compile("唇膏|磨牙棒|宝宝|婴儿|药茶|祛湿|润肺|止咳|阿胶糕|微波炉荷包蛋|海参自己泡发")
MIN_ACTION_LENGTH = 45
OLD_MEASURE = re.compile("[一二三四五六七八九十半百]+[钱两分斤]")
OIL_NAMES = re.compile("食用油|植物油|菜籽油|菜油|花生油|玉米油|橄榄油|黄油|猪油|色拉油|葵花籽油|调和油|(?:^|、)油(?:、|$)")
EXPLICIT_AMOUNT = re.compile(r"(?:加入|倒入|放入|加|倒|放)(约?\d+(?:\.\d+)?(?:ml|毫升|g|克))(食用油|酱油)", re.I)
SAUCE_NAMES = re.compile("酱油|生抽|老抽|豉油")
EXTRA_FOODS = {
    "食用油": ("cooking_oil", OIL_NAMES),
    "酱油": ("soy_sauce", SAUCE_NAMES)
}
COMMON_EXTRAS = ("生抽", "老抽", "料酒", "蚝油", "豆瓣酱", "花椒", "鸡精", "香油", "蒸鱼豉油", "蜂蜜", "酵母", "淀粉", "香菜", "味精")
OIL_USE = re.compile("食用油|热油|油热|锅[中里内]?放油|倒油|刷油|加油|下油|热锅凉油|油烧|适量油|放油|倒入油|油炸|烧油|锅里炸")
SEASON_ACTION = re.compile("[加放撒淋拌调腌倒入炒抹浇煮搅抓混泡揉刷煎打融化裹蒸爆涂下挤蘸浸煸焖煲搓]")
PLACEHOLDER = re.compile("如图|看图|如上图|看视频|见视频|上面所有|略去|省略|忘记拍|随便加|自己体会|详见|公众号|微信|Varoma|https?://")
COOK_ACTION = re.compile("炒|蒸|煮|焖|烧|炸|炖|拌|烤|煎|焯|腌|搅|打发|揉|泡|煲|烙|淋|熬|冷藏|冷冻|榨|混合|加热")
TOOL = re.compile("锅具|砧板|烤盘|打蛋器|锅铲|克称|电子秤|量杯|滤袋|容器|平底锅|烤箱|蒸锅|炒锅|厨房纸|牙签")


def short_name(item):
    """去掉食材名称末尾的括号说明，原始名称保留在食材表中"""
    name = re.split("[（(]", item["name"])[0]
    return name.strip()


def recover_explicit_additions(recipe):
    """核对步骤里写明的油和酱油用量，只补食材表缺失且用量唯一的项目"""
    names = []
    matches = {}
    for item in recipe["ingredients"]:
        names.append(short_name(item))
    for step in recipe["steps"]:
        text = re.sub(r"\s+", "", step["action"])
        for match in EXPLICIT_AMOUNT.finditer(text):
            value = match.group(1)
            label = match.group(2)
            matches.setdefault(label, []).append(value)

    food_list = "、".join(names)
    for label in matches:
        rule = EXTRA_FOODS[label]
        if len(matches[label]) == 1 and not rule[1].search(food_list):
            recipe["ingredients"].append({
                "id": rule[0], "name": label, "amountText": matches[label][0],
                "isMain": False, "grams": None, "avoidGroup": ""
            })


def recover_amounts(recipe):
    """仅在同名食材与原方用量一一对应时补上文字用量"""
    lines = recipe.get("originalAmountLines", [])
    if not lines:
        return
    amounts = {}
    for line in lines:
        text = re.sub(r"\s+", "", line.lstrip("-* "))
        text = re.sub(r"[×*]份数$", "", text)
        for item in recipe["ingredients"]:
            name = short_name(item)
            if not name or not text.startswith(name):
                continue
            value = text[len(name):].lstrip("：:")
            if PORTION.fullmatch(value):
                amounts.setdefault(name, []).append(value)
    for item in recipe["ingredients"]:
        values = amounts.get(short_name(item), [])
        if len(values) == 1 and not item.get("grams") and not item.get("amountText"):
            item["amountText"] = values[0]


def has_season_action(label, action):
    """调料和操作词应在同一分句，保留用顿号列出的调料组合"""
    for part in re.split("[。；！？]", action):
        if label not in part:
            continue
        if re.search("(?:不放|不加|不用|无需|没有)" + re.escape(label), part):
            continue
        if SEASON_ACTION.search(part):
            return True
    return False


def food_in_steps(name, actions):
    """按名称及别名寻找使用食材的步骤，调料要能定位到操作句"""
    names = [name]
    names.extend(FOOD_NAMES.get(name, ()))
    for action in actions:
        for label in names:
            if label not in action:
                continue
            if SEASONING.search(name):
                # “加水煮沸，盐留到最后”这类句子优先看调料所在的分句
                if not has_season_action(label, action):
                    continue
            return True
    return False


def missing_seasoning(names, text):
    """检查步骤中明确出现、食材表中缺失的常用调料"""
    # 配方中明确要求干煎、无油时不补油
    cooking = re.sub("不要放油|不放油|不用放油|不加油|不用再加油", "", text)
    if "酱油" in text and not SAUCE_NAMES.search(names):
        return "酱油"
    if "芝麻" in text and "芝麻" not in names:
        return "芝麻"
    if OIL_USE.search(cooking) and not OIL_NAMES.search(names):
        return "烹调用油"
    for label in ("葱", "蒜", "姜"):
        if label in text and label not in names:
            return label
    for label in COMMON_EXTRAS:
        if label in text and label not in names:
            return label
    if "盐" in text and "盐" not in names:
        return "盐"
    if re.search("白糖|砂糖|冰糖|加糖|放糖", text) and "糖" not in names:
        return "糖"
    if re.search("陈醋|米醋|白醋|香醋|加醋|放醋", text) and "醋" not in names:
        return "醋"
    return ""


def review_reason(recipe):
    """返回第一项待补信息，空字符串表示通过本次文字筛查"""
    if not recipe["steps"] or not recipe.get("cookable", True):
        if recipe.get("videoId"):
            return "视频教程"
        return "缺少文字步骤"
    if len(recipe["steps"]) < 2:
        return "步骤过少"
    if not recipe["ingredients"]:
        return "缺少食材表"
    if SPECIALTY.search(recipe["name"]):
        return "专题资料"
    if "1972" in recipe.get("sourceName", ""):
        for food in recipe["ingredients"]:
            if OLD_MEASURE.search(food.get("amountText", "")):
                return "原书使用旧制用量"
    actions = []
    for step in recipe["steps"]:
        action = re.sub(r"\s+", "", step["action"])
        if len(action) < 3 or PLACEHOLDER.search(action):
            return "步骤缺少操作说明"
        actions.append(action)
    text = "。".join(actions)
    if len(set(actions)) < 2:
        return "做法重复"
    if len(text) < MIN_ACTION_LENGTH or not COOK_ACTION.search(text):
        return "烹饪过程待补充"

    names = []
    missing_food = ""
    missing_amount = ""
    for item in recipe["ingredients"]:
        name = short_name(item)
        if not name or len(name) > 12 or TOOL.search(name):
            return "食材表待整理"
        names.append(name)
        if not food_in_steps(name, actions):
            if SEASONING.search(name):
                return name + "的使用步骤待补充"
            missing_food = name
        if not item.get("grams") and not item.get("amountText"):
            missing_amount = name

    food_list = "、".join(names)
    if "咖喱饭" in recipe["name"] and "米" not in food_list:
        return "食材表缺少米饭"
    extra = missing_seasoning(food_list, text)
    if extra:
        return "食材表缺少" + extra
    if missing_food:
        return missing_food + "的使用步骤待补充"
    if missing_amount:
        return missing_amount + "的用量待补充"
    return ""


def check_total_time(recipe):
    """旧版导入器把步骤计时相加当成总耗时，缺少独立总时长时按步骤显示"""
    minutes = recipe.get("cookMinutes")
    if recipe.get("sourceName") != "HowToCook" or minutes is None:
        return
    timed_seconds = 0
    for step in recipe["steps"]:
        timed_seconds = timed_seconds + step["timerSeconds"]
    if minutes <= round(timed_seconds / 60) or minutes < 5:
        recipe["cookMinutes"] = None


def review_recipes(recipes):
    """原始资料先补能确认的用量，改写过的家用版也要重新检查正文"""
    catalog = read_catalog()
    for recipe in recipes:
        if recipe.get("id") in GUIDES:
            apply_guide(recipe, catalog)
        else:
            check_total_time(recipe)
            recover_amounts(recipe)
            recover_explicit_additions(recipe)
        recipe["reviewReason"] = review_reason(recipe)


def positive_amount(value):
    """只接受有限的正数，避免把空值、布尔值或无穷大写入备料表"""
    return type(value) in (int, float) and math.isfinite(value) and value > 0


def validate_instructions(dish):
    """逐步对照备料表、下料克数和计时，发现错误时指出具体菜名和步骤"""
    name = dish["name"]
    reason = review_reason(dish)
    if reason:
        raise ValueError(name + "：" + reason)
    if not positive_amount(dish.get("cookMinutes")):
        raise ValueError(name + "没有总时长")
    totals = {}
    names = {}
    for food in dish["ingredients"]:
        key = food["id"]
        if key in totals or not positive_amount(food.get("grams")):
            raise ValueError(name + "的食材重复或用量不明：" + food["name"])
        totals[key] = 0
        names[key] = food["name"]

    seconds = 0
    for index, step in enumerate(dish["steps"], start=1):
        label = name + "第 " + str(index) + " 步"
        if not step.get("title") or not step.get("heat") or not step["action"].strip():
            raise ValueError(label + "缺少标题、火候或操作")
        if "适量" in step["action"] or "少许" in step["action"]:
            raise ValueError(label + "需写明实际用量")
        timer = step.get("timerSeconds")
        if type(timer) is not int or timer < 0:
            raise ValueError(label + "计时不正确")
        seconds = seconds + timer
        for key, amount in step["addGrams"].items():
            if key not in totals or not positive_amount(amount):
                raise ValueError(label + "下料与备料表不符：" + key)
            portion = names[key] + " " + format(amount, "g") + " 克"
            if portion not in step["action"]:
                raise ValueError(label + "正文没有写出本次用量：" + portion)
            totals[key] = round(totals[key] + amount, 2)
    if seconds > dish["cookMinutes"] * 60:
        raise ValueError(name + "分步计时超过总时长")
    for item in dish["ingredients"]:
        if totals[item["id"]] != item["grams"]:
            raise ValueError(name + "的分步用量不等于备料总量：" + item["name"])


def select_home_recipes(recipes, reviewed):
    """整库导入和离线更新共用这一关，只打包已编写并通过复查的家用做法"""
    selected = []
    for dish in recipes:
        if dish["id"] in GUIDES:
            selected.append(dish)
    review_recipes(selected)
    for dish in selected:
        key = dish["id"]
        if key in reviewed:
            raise ValueError("菜谱编号重复：" + key)
        validate_instructions(dish)
        # 原版配方的份量和烹调顺序可能不同，应用只保留来源链接和统一后的做法
        dish["originalAmountLines"] = []
        dish["originalIngredients"] = ""
        dish["originalMethod"] = ""
        dish["variants"] = []
        reviewed[key] = dish
    return selected


def check_guide_ids(reviewed):
    """上游改名或删除原菜谱时停下来核对，避免误删已有的家用做法"""
    missing = set(GUIDES).difference(reviewed)
    if missing:
        raise ValueError("以下菜谱找不到原始编号：" + "、".join(sorted(missing)))
