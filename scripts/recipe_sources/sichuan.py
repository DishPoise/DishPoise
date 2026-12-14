"""读取川菜复原版的 LaTeX 标题、配料和制作步骤"""

from .steps import MAIN_FOOD_COUNT, heat_label, timer_seconds

# 以下命令分别标记菜名、食材和新的一步
TEX_SLASH = chr(92)
TEX_STEP_PREFIX = TEX_SLASH + "step"
TEX_INGREDIENT_PREFIX = TEX_SLASH + "ingredient{"
TEX_RECIPE_PREFIX = TEX_SLASH + "begin{recipe"

# 标题从左到右选第一个匹配的动作
ACTION_WORDS = ("洗净", "切", "腌", "煮", "蒸", "炒", "焖", "烧", "炸", "拌", "出锅", "装盘")


def read_name(raw_text):
    """跳过标题前的可选说明，读取花括号里的菜名"""
    recipe_start = raw_text.find(TEX_RECIPE_PREFIX)
    if recipe_start < 0:
        return None
    name_start = recipe_start + len(TEX_RECIPE_PREFIX)
    if raw_text[name_start:name_start + 1] == "[":
        option_end = raw_text.find("]", name_start)
        if option_end >= 0:
            name_start = option_end + 1
    name_start = raw_text.find("{", name_start) + 1
    name_end = raw_text.find("}", name_start)
    if name_end < 0:
        return None
    return raw_text[name_start:name_end].strip()


def read_ingredients(raw_text):
    """把食材命令的两个参数分别记作名称和原始用量"""
    ingredients = []
    for line in raw_text.splitlines():
        stripped_line = line.strip()
        if not stripped_line.startswith(TEX_INGREDIENT_PREFIX):
            continue
        amount_start = stripped_line.find("}{", len(TEX_INGREDIENT_PREFIX))
        ingredient_end = stripped_line.find("}", len(TEX_INGREDIENT_PREFIX))
        amount_end = stripped_line.find("}", amount_start + 2)
        if amount_start < 0 or ingredient_end < 0 or amount_end < 0:
            continue
        food_name = stripped_line[len(TEX_INGREDIENT_PREFIX):ingredient_end].strip()
        amount_text = stripped_line[amount_start + 2:amount_end].strip()
        ingredients.append({
            "name": food_name,
            "amountText": amount_text,
            "isMain": len(ingredients) < MAIN_FOOD_COUNT
        })

    return ingredients


def read_actions(raw_text):
    """保留跨行的操作说明，到特色说明或菜谱末尾为止"""
    original_steps = []
    current_step = ""
    in_preparation = False
    for line in raw_text.splitlines():
        stripped_line = line.strip()
        if stripped_line.startswith(TEX_SLASH + "preparation"):
            in_preparation = True
            continue
        if stripped_line.startswith(TEX_SLASH + "features") or stripped_line.startswith(TEX_SLASH + "end{recipe"):
            if current_step:
                original_steps.append(current_step.strip())
                current_step = ""
            break
        if in_preparation and not stripped_line.startswith(TEX_STEP_PREFIX) and stripped_line:
            if current_step:
                current_step = current_step + " " + stripped_line
            else:
                current_step = stripped_line
            continue
        if stripped_line.startswith(TEX_STEP_PREFIX):
            if current_step:
                original_steps.append(current_step.strip())
            current_step = stripped_line[len(TEX_STEP_PREFIX):].strip()
        elif current_step:
            current_step = current_step + " " + line.strip()
    if current_step:
        original_steps.append(current_step.strip())
    return original_steps


def structure_steps(actions):
    """给每一步保留原文并补上标题、火候和可识别的定时"""
    steps = []
    for number, action in enumerate(actions, start=1):
        title = "步骤 " + str(number)
        for marker in ACTION_WORDS:
            if marker in action:
                title = marker + "处理"
                break
        steps.append({
            "title": title,
            "action": action,
            "phase": "复原川菜做法",
            "heat": heat_label(action),
            "timerSeconds": timer_seconds(action, False)
        })
    return steps
