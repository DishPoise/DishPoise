"""读取食用手册明确写出的份数和用量"""

import re

from .steps import RANGE_PATTERN

# 只换算质量单位。容量先保留原单位，由食材表提供对应的密度
MASS_UNITS = ("g", "克", "kg", "千克")
VOLUME_UNITS = ("ml", "毫升")
SERVING_PATTERN = re.compile(r"(?:每份|一份)?[^0-9]*?([1-9])\s*(?:人食用|个人食用|个人吃|人份)")


def read_servings(evidence):
    """原文出现人数范围时，留给人工判断每份该用多少"""
    for item in evidence:
        text = str(item.get("text") or "")
        if RANGE_PATTERN.search(text):
            return None
        match = SERVING_PATTERN.search(text)
        if match:
            return int(match.group(1))
    return None


def read_amount(formula):
    """识别固定用量或单份用量乘人数，返回数值、单位和是否按人计算"""
    if not isinstance(formula, dict):
        return None
    per_person = formula.get("op") == "multiply"
    if per_person:
        factors = formula.get("args")
        if not isinstance(factors, list) or len(factors) != 2:
            return None
        if not isinstance(factors[1], dict) or factors[1].get("op") != "servings":
            return None
        formula = factors[0]
    if not isinstance(formula, dict) or formula.get("op") != "literal":
        return None
    lower = formula.get("lower")
    if lower is None or formula.get("upper") is not None:
        return None
    unit = str(formula.get("unit") or "").lower()
    if unit not in MASS_UNITS and unit not in VOLUME_UNITS:
        return None
    amount = float(lower)
    if unit in ("kg", "千克"):
        amount = amount * 1000
    if unit in MASS_UNITS:
        unit = "g"
    return [amount, unit, per_person]


def read_quantities(entry):
    """汇总一份配方，单份公式优先于正文中提到的用餐人数"""
    if not entry:
        return [None, False, {}]
    servings = read_servings(entry.get("servingEvidence", []))
    amounts = {}
    for item in entry.get("quantities", []):
        name = str(item.get("name") or "").strip()
        if not name:
            continue
        parsed = read_amount(item.get("formula"))
        if parsed:
            amounts[name] = parsed
            if parsed[2]:
                servings = 1
    verified = servings is not None and bool(amounts)
    return [servings, verified, amounts]
