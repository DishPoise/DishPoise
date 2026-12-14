"""川菜和下厨房原文都可能标注火候和时间，两处采用同一套识别规则"""

import re

# 分钟和秒数各有合理区间，出现时间范围时保留原文，不替用户选一个值
MAX_MINUTES = 180
MIN_SECONDS = 5
MAX_SECONDS = 300
RANGE_PATTERN = re.compile(r"\d\s*[-~～至到]\s*\d")
SINGLE_MINUTE_PATTERN = re.compile(r"(\d+)\s*分钟")
SECOND_PATTERN = re.compile(r"(\d+)\s*秒")
FIRE_PATTERN = re.compile(r"中大火|中小火|大火|中火|小火|微火")

# 原始资料没有标记主料时，沿用前两项作为候选主料
MAIN_FOOD_COUNT = 2


def timer_seconds(action, allow_seconds):
    """读取一条操作里的确定时长，旧版川菜来源只识别整分钟"""
    if RANGE_PATTERN.search(action):
        return 0
    minute = SINGLE_MINUTE_PATTERN.search(action)
    if minute:
        value = int(minute.group(1))
        if 1 <= value <= MAX_MINUTES:
            return value * 60
        return 0
    if allow_seconds:
        second = SECOND_PATTERN.search(action)
        if second:
            value = int(second.group(1))
            if MIN_SECONDS <= value <= MAX_SECONDS:
                return value
    return 0


def heat_label(action):
    """提取原文给出的火候，没写明的步骤留空等待校对"""
    match = FIRE_PATTERN.search(action)
    if match:
        return match.group()
    return ""


def ingredient_text(ingredients):
    """将每项用量接在名称之后，用于保留原方的食材清单"""
    parts = []
    for item in ingredients:
        text = item["name"]
        if item["amountText"]:
            text = text + " " + item["amountText"]
        parts.append(text)
    return "、".join(parts)
