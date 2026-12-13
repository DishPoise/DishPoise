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
    if not foods or not (cuisine or flavors or idea):
        raise ValueError("请选择食材和菜系，或写下口味要求")
    if set(foods).intersection(avoid):
        raise ValueError("选中的食材与忌口冲突")
    return {
        "ingredients": foods,
        "cuisine": cuisine,
        "style": RULES["styles"].get(cuisine, ""),
        "flavors": flavors,
        "idea": idea,
        "avoid": avoid
    }


def object_schema(fields):
    """所有字段都要填写，模型只能返回菜谱需要的字段"""
    return {
        "type": "object", "properties": fields,
        "required": list(fields), "additionalProperties": False
    }


def recipe_schema():
    """固定每步的标题、火候与带克数的正文，用量和计时从同一段正文提取"""
    text = {"type": "string"}
    step = object_schema({"title": text, "heat": text, "action": text})
    dish = object_schema({
        "name": text, "minutes": {"type": "integer"},
        "steps": {"type": "array", "items": step, "minItems": 3, "maxItems": RULES["maxSteps"]}
    })
    return {"oneOf": [dish, object_schema({"error": text})]}


def generate_recipe(selection):
    """生成一份新配方，原有的相似菜谱查找接口仍只选择现有编号"""
    messages = [
        {"role": "system", "content": RULES["instruction"]},
        {"role": "user", "content": json.dumps(selection, ensure_ascii=False)}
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
