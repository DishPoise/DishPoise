"""校验自创菜输入，约束本机模型输出可换算的两人份菜谱"""

import json
import re
from pathlib import Path

from backend.local_model import MODEL_SERVICE

# 本机模型的随机程度越低，越容易保持格式一致。纠错说明只保留简短的问题描述
MODEL_TEMPERATURE = 0.55
MAX_CORRECTION = 100

# 读取网页和云函数使用的同一份规则，食材数量和选项随应用一起更新
ROOT = Path(__file__).resolve().parents[1]
RULE_FILE = ROOT / "frontend" / "data" / "creation_rules.js"
RULE_TEXT = RULE_FILE.read_text(encoding="utf-8")
RULES = json.loads(RULE_TEXT.split(" = ", 1)[1].strip().rstrip(";"))
CREATE_PATH = RULES["path"]
AVOID_PATTERNS = {}
for option in RULES["avoidOptions"]:
    AVOID_PATTERNS[option["label"]] = re.compile(option["pattern"])
INVALID_FOOD = re.compile(RULES["invalidFood"], re.IGNORECASE)


def check_text(value, limit):
    """检查一段用户输入，避免把空白或过长的内容交给模型"""
    if not isinstance(value, str) or not value.strip() or len(value) > limit:
        raise ValueError("请输入有效的菜谱要求")
    return value.strip()


def check_list(values, maximum):
    """去掉重复名称，限制食材、口味或忌口的数量"""
    if not isinstance(values, list) or len(values) > maximum:
        raise ValueError("选项数量超出限制")
    result = []
    for value in values:
        name = check_text(value, RULES["maxName"])
        if name not in result:
            result.append(name)
    return result


def check_foods(foods, flavors, avoid):
    """核对原料名称、辣度和忌口，模型调用前就能指出搭配冲突"""
    if not foods:
        raise ValueError("请至少选择一种食材")
    for label in avoid:
        if label not in AVOID_PATTERNS:
            raise ValueError("忌口选项无法识别")
    spice = ""
    for flavor in flavors:
        if flavor not in RULES["flavors"]:
            raise ValueError("口味不合适")
        if "辣" in flavor:
            if spice:
                raise ValueError("请选择一种辣度")
            spice = flavor
    if "蒜香" in flavors and "大蒜" in avoid:
        raise ValueError("蒜香和大蒜忌口冲突")
    for name in foods:
        if not re.fullmatch(RULES["namePattern"], name) or not name.strip("·") or INVALID_FOOD.search(name):
            raise ValueError("请检查食材名称")
        if spice == "不辣" and re.search(RULES["hotFood"], name):
            raise ValueError("选择了不辣，请去掉辣味食材")
        for label in avoid:
            if AVOID_PATTERNS[label].search(name):
                raise ValueError("选中的食材与忌口冲突")


def validate_creation(body):
    """只读取做菜所需的字段，每次生成一个菜系的做法"""
    if not isinstance(body, dict):
        raise ValueError("需要菜谱参数")
    foods = check_list(body.get("ingredients"), RULES["maxFoods"])
    flavors = check_list(body.get("flavors", []), RULES["maxFlavors"])
    avoid = check_list(body.get("avoid", []), len(AVOID_PATTERNS))
    cuisine = body.get("cuisine", "")
    idea = body.get("idea", "")
    if cuisine != "":
        cuisine = check_text(cuisine, RULES["maxName"])
        if cuisine not in RULES["cuisines"]:
            raise ValueError("请检查菜系")
    if idea != "":
        idea = check_text(idea, RULES["maxIdea"])
    correction = body.get("correction", "")
    if correction != "":
        correction = check_text(correction, MAX_CORRECTION)
    check_foods(foods, flavors, avoid)
    selection = {
        "ingredients": foods,
        "cuisine": cuisine,
        "style": RULES["styles"].get(cuisine, ""),
        "flavors": flavors,
        "idea": idea,
        "avoid": avoid
    }
    if correction:
        selection["correction"] = correction
    return selection


def object_schema(fields):
    """所有字段都要填写，模型只能返回菜谱需要的字段"""
    return {
        "type": "object", "properties": fields,
        "required": list(fields), "additionalProperties": False
    }


def recipe_schema():
    """本机模型只允许输出指定的两人份教程或一条拒绝原因"""
    text = {"type": "string"}
    step = object_schema({
        "title": text,
        "heat": {"enum": RULES["heats"]},
        "motion": {"enum": list(RULES["motions"])},
        "action": text,
        "timerSeconds": {"enum": RULES["timerChoices"]}
    })
    dish = object_schema({
        "formatVersion": {"const": RULES["tutorialVersion"]},
        "servings": {"const": RULES["baseServings"]},
        "name": text,
        "minutes": {"type": "integer"},
        "steps": {
            "type": "array", "items": step,
            "minItems": RULES["minSteps"], "maxItems": RULES["maxSteps"]
        }
    })
    return {"oneOf": [dish, object_schema({"error": text})]}


def tutorial_instruction(foods):
    """和手机端使用同一份火候、动作清单和完整示例"""
    heats = "、".join(RULES["heats"])
    motions = "、".join(RULES["motions"])
    template = RULES["example"]
    if len(foods) == 1:
        template = RULES["singleExample"]
    example = json.dumps(template, ensure_ascii=False, separators=(",", ":"))
    return "\n".join([RULES["instruction"], "可选火候：" + heats, "可选动作：" + motions, "格式示例：" + example])


def generate_recipe(selection):
    """根据通过校验的选料生成一份两人份菜谱，返回模型输出的 JSON 对象"""
    # 小模型容易照搬示例中的原料，在用户要求之后再次列出允许使用的主料
    request = json.dumps(selection, ensure_ascii=False)
    request = request + "\n主料只有" + "、".join(selection["ingredients"]) + "，不得添加其他主料。"
    if "correction" in selection:
        request = request + "\n上一份未通过校验，请按 correction 指出的问题重写。"
        request = request + "备料时逐项标出" + "、".join(selection["ingredients"]) + "各自的克数。"
        request = request + "正文里不写时间，所有时长只填在 timerSeconds 里。"
    messages = [
        {"role": "system", "content": tutorial_instruction(selection["ingredients"])},
        {"role": "user", "content": request}
    ]
    payload = {
        "model": "dishpoise", "messages": messages, "max_tokens": RULES["maxTokens"],
        "response_format": {"type": "json_object", "schema": recipe_schema()},
        "temperature": MODEL_TEMPERATURE, "stream": False
    }
    result = MODEL_SERVICE.complete(payload)
    if not isinstance(result, dict):
        raise ValueError("菜谱格式有误")
    return result
