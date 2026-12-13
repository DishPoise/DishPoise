"""校验自创菜输入，约束本机模型输出可换算的两人份菜谱"""

import json
from pathlib import Path

from backend.local_model import MODEL_SERVICE

ROOT = Path(__file__).resolve().parents[1]
RULE_FILE = ROOT / "frontend" / "data" / "creation_rules.js"
RULE_TEXT = RULE_FILE.read_text(encoding="utf-8")
RULES = json.loads(RULE_TEXT.split(" = ", 1)[1].strip().rstrip(";"))
CREATE_PATH = RULES["path"]
MAX_AVOID = 12
MAX_CORRECTION = 100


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


def validate_creation(body):
    """只读取做菜所需的字段，每次生成一个菜系的做法"""
    if not isinstance(body, dict):
        raise ValueError("需要菜谱参数")
    foods = check_list(body.get("ingredients"), RULES["maxFoods"])
    flavors = check_list(body.get("flavors", []), RULES["maxFlavors"])
    avoid = check_list(body.get("avoid", []), MAX_AVOID)
    cuisine = body.get("cuisine", "")
    idea = body.get("idea", "")
    if cuisine != "":
        cuisine = check_text(cuisine, RULES["maxName"])
    if idea != "":
        idea = check_text(idea, RULES["maxIdea"])
    correction = body.get("correction", "")
    if correction != "":
        correction = check_text(correction, MAX_CORRECTION)
    if not foods or not (cuisine or flavors or idea):
        raise ValueError("请选择食材和菜系，或写下口味要求")
    if set(foods).intersection(avoid):
        raise ValueError("选中的食材与忌口冲突")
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


def tutorial_instruction():
    """和手机端使用同一份火候、动作清单和完整示例"""
    heats = "、".join(RULES["heats"])
    motions = "、".join(RULES["motions"])
    example = json.dumps(RULES["example"], ensure_ascii=False, separators=(",", ":"))
    return "\n".join([RULES["instruction"], "可选火候：" + heats, "可选动作：" + motions, "格式示例：" + example])


def generate_recipe(selection):
    """生成一份新配方，原有的相似菜谱查找接口仍只选择现有编号"""
    request = json.dumps(selection, ensure_ascii=False)
    if "correction" in selection:
        request = request + "\n上一份未通过校验，请按 correction 指出的问题重写。"
        request = request + "备料时逐项标出" + "、".join(selection["ingredients"]) + "各自的克数。"
        request = request + "正文里不写时间，所有时长只填在 timerSeconds 里。"
    messages = [
        {"role": "system", "content": tutorial_instruction()},
        {"role": "user", "content": request}
    ]
    payload = {
        "model": "dishpoise", "messages": messages, "max_tokens": RULES["maxTokens"],
        "response_format": {"type": "json_object", "schema": recipe_schema()},
        "temperature": 0.55, "stream": False
    }
    result = MODEL_SERVICE.complete(payload)
    if not isinstance(result, dict):
        raise ValueError("菜谱格式有误")
    return result
