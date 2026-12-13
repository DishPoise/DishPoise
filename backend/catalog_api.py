"""提供内置菜谱、双层扩展菜谱、参考做法与示例菜价的只读接口"""

import json
import re
from pathlib import Path
from time import monotonic
from urllib.parse import parse_qs, unquote, urlsplit

import regex

MODULE_PATH = Path(__file__).resolve()
PROJECT_FOLDER = MODULE_PATH.parents[1]
DATA_FOLDER = PROJECT_FOLDER / "frontend" / "data"
CATALOG_PATH = "/api/v1/recipes"
MARKET_PATH = "/api/v1/market/today"
HEALTH_PATH = "/api/v1/health"
# 列表从第一页开始。页码和每页条数分别设上限，过大的请求在读取菜谱前就能发现
DEFAULT_PAGE = 1
DEFAULT_PAGE_SIZE = 10
MAX_PAGE_SIZE = 50
MAX_PAGE = 10000
# 搜索长度按字符计，正则查询共用一次时间限制，单位为秒
MAX_SEARCH_LENGTH = 80
MAX_QUERY_FIELDS = 12
REGEX_SEARCH_SECONDS = 0.1
REGEX_SEARCH_SYMBOLS = ".^$*+?()[]{}|\\"

CATALOG_CACHE = {"signature": "", "recipes": []}


# 前端离线启动时直接加载这些数据，后端读取同一份 JSON 内容并带文件修改时间缓存
def read_data_value(filename, variable_name):
    """读取 data 目录中指定 JS 变量声明后面的 JSON 值"""
    file_path = DATA_FOLDER / filename
    source = file_path.read_text(encoding="utf-8")
    declaration = "var " + variable_name + " = "
    declaration_start = source.index(declaration)
    value_start = declaration_start + len(declaration)
    decoder = json.JSONDecoder()
    decoded = decoder.raw_decode(source, value_start)
    return decoded[0]


def build_catalog_signature():
    """汇总数据文件修改时间签名，用于判断是否需要重新解析菜谱文件"""
    filenames = [
        "recipes.js",
        "recipe_curated_library.js",
        "recipe_search_pool.js",
        "recipe_historical_archive.json"
    ]
    parts = []
    for name in filenames:
        file_path = DATA_FOLDER / name
        if file_path.is_file():
            mtime = str(file_path.stat().st_mtime_ns)
            parts.append(name + ":" + mtime)
    return "|".join(parts)


def read_recipe_catalog():
    """读取招牌菜谱、AI 扩展库、第一层精选库、第二层检索池与古籍档案"""
    signature = build_catalog_signature()
    if CATALOG_CACHE["signature"] == signature and CATALOG_CACHE["recipes"]:
        return CATALOG_CACHE["recipes"]

    recipes = read_data_value("recipes.js", "RECIPES_DATA")
    extra_recipes = read_data_value("recipes.js", "AI_EXTENDED_RECIPE_KB")
    for extra in extra_recipes:
        extra["id"] = extra["guideKey"]
        recipes.append(extra)

    if (DATA_FOLDER / "recipe_curated_library.js").is_file():
        curated = read_data_value("recipe_curated_library.js", "RECIPE_CURATED_LIBRARY")
        recipes.extend(curated)

    if (DATA_FOLDER / "recipe_search_pool.js").is_file():
        search_pool = read_data_value("recipe_search_pool.js", "RECIPE_SEARCH_POOL")
        recipes.extend(search_pool)

    historical_path = DATA_FOLDER / "recipe_historical_archive.json"
    if historical_path.is_file():
        historical = json.loads(historical_path.read_text(encoding="utf-8"))
        recipes.extend(historical)

    CATALOG_CACHE["signature"] = signature
    CATALOG_CACHE["recipes"] = recipes
    return recipes


def read_positive_integer(query, key, default, limit):
    """从查询参数中读取指定范围内的正整数"""
    values = query.get(key)
    if values is None:
        return default
    if len(values) != 1 or re.fullmatch(r"[0-9]{1,5}", values[0]) is None:
        raise ValueError("分页参数有误")
    number = int(values[0])
    if number < 1 or number > limit:
        raise ValueError("分页参数超出范围")
    return number


def matches_ingredient(recipe, ingredient_id):
    """判断菜谱是否含指定编号或忌口大类的食材，编号为空时不筛选"""
    if not ingredient_id:
        return True
    for ingredient in recipe.get("ingredients", []):
        if ingredient_id == ingredient.get("id"):
            return True
        if ingredient_id == ingredient.get("avoidGroup"):
            return True
    return False


def matches_keyword(recipe, keyword):
    """用普通关键词查找菜名和食材名称"""
    recipe_name = recipe["name"].casefold()
    if keyword in recipe_name:
        return True
    for ingredient in recipe.get("ingredients", []):
        ingredient_name = ingredient["name"].casefold()
        if keyword in ingredient_name:
            return True
    return False


def uses_regex(search_text, regex_values):
    """有显式参数时按参数查询，否则根据输入中的正则符号判断"""
    if regex_values is None:
        for character in search_text:
            if character in REGEX_SEARCH_SYMBOLS:
                return True
        return False
    if len(regex_values) != 1:
        raise ValueError("regex 参数只能是 true 或 false")
    setting = regex_values[0]
    if setting not in ("true", "false"):
        raise ValueError("regex 参数只能是 true 或 false")
    return setting == "true"


def compile_search_pattern(search_text):
    """编译正则表达式，空输入返回空值以便列出菜谱"""
    if not search_text:
        return None
    if len(search_text) > MAX_SEARCH_LENGTH:
        raise ValueError("正则表达式过长")
    try:
        return regex.compile(search_text, regex.IGNORECASE)
    except (regex.error, OverflowError) as error:
        raise ValueError("正则表达式格式有误") from error


def matches_pattern(recipe, pattern, deadline):
    """逐项匹配菜名、食材和风味，所有字段共用本次请求的时间限制"""
    fields = [recipe["name"]]
    fields.extend(recipe.get("flavorTags", []))
    for ingredient in recipe.get("ingredients", []):
        fields.append(ingredient["name"])

    for field in fields:
        remaining_seconds = deadline - monotonic()
        if remaining_seconds <= 0:
            raise ValueError("正则匹配超时，请简化表达式")
        try:
            match = pattern.search(field, timeout=remaining_seconds)
        except TimeoutError as error:
            raise ValueError("正则匹配超时，请简化表达式") from error
        if match is not None:
            return True
    return False


def list_recipes(raw_query):
    """用菜名、食材和分页条件筛选内置菜谱，返回列表和总数"""
    query = parse_qs(raw_query, keep_blank_values=True, max_num_fields=MAX_QUERY_FIELDS)
    page = read_positive_integer(query, "page", DEFAULT_PAGE, MAX_PAGE)
    page_size = read_positive_integer(query, "page_size", DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE)
    keywords = query.get("q", [""])
    ingredients = query.get("ingredient_id", [""])
    if len(keywords) != 1 or len(ingredients) != 1:
        raise ValueError("筛选参数只能填写一次")
    search_text = keywords[0]
    keyword = search_text.strip()
    ingredient_id = ingredients[0].strip()
    if len(keyword) > MAX_SEARCH_LENGTH or len(ingredient_id) > MAX_SEARCH_LENGTH:
        raise ValueError("筛选参数过长")

    regex_values = query.get("regex")
    pattern = None
    if uses_regex(search_text, regex_values):
        pattern = compile_search_pattern(search_text)
    plain_keyword = keyword.casefold()
    recipes = read_recipe_catalog()
    items = []
    deadline = monotonic() + REGEX_SEARCH_SECONDS
    for recipe in recipes:
        if not matches_ingredient(recipe, ingredient_id):
            continue
        if pattern is None:
            matched = matches_keyword(recipe, plain_keyword)
        else:
            matched = matches_pattern(recipe, pattern, deadline)
        if not matched:
            continue
        items.append({
            "id": recipe["id"],
            "name": recipe["name"],
            "image": recipe.get("image", ""),
            "cookMinutes": recipe.get("cookMinutes"),
            "difficulty": recipe.get("difficulty"),
            "flavorTags": recipe.get("flavorTags", []),
            "sourceName": recipe.get("sourceName", ""),
            "videoId": recipe.get("videoId", "")
        })
    start = (page - 1) * page_size
    end = start + page_size
    return {"items": items[start:end], "page": page, "page_size": page_size, "total": len(items)}


def build_dynamic_guide(recipe):
    """为带参考视频、步骤图或原文来源的公开菜谱构造统一参考指引"""
    has_video = bool(recipe.get("videoId"))
    has_photos = bool(recipe.get("photos"))
    has_source = bool(recipe.get("sourceUrl"))
    if not has_video and not has_photos and not has_source:
        return None
    guide = {
        "recipeName": recipe["name"],
        "sourceName": recipe.get("sourceName", "公开来源")
    }
    if has_video:
        guide["videoId"] = recipe["videoId"]
    if has_photos:
        guide["images"] = recipe["photos"]
    if has_source and not has_video:
        guide["imageSource"] = recipe["sourceUrl"]
    return guide


def get_recipe_detail(recipe_id):
    """按编号返回完整菜谱、基准人数和参考做法，找不到时返回空值"""
    for recipe in read_recipe_catalog():
        if recipe["id"] == recipe_id:
            guides = read_data_value("recipe_guides.js", "RECIPE_GUIDES")
            guide_key = recipe.get("guideKey", recipe_id)
            servings = read_data_value("recipes.js", "BASE_SERVINGS_DEFAULT")
            guide = guides.get(guide_key)
            if guide is None:
                guide = build_dynamic_guide(recipe)
            return {"recipe": recipe, "base_servings": servings, "guide": guide}
    return None


def get_market_snapshot():
    """返回带有日期和原始链接的石家庄零售周报"""
    date = read_data_value("market_prices.js", "MARKET_PRICES_DATE")
    items = read_data_value("market_prices.js", "MARKET_PRICES_LIST")
    link = read_data_value("market_prices.js", "MARKET_SOURCE_URL")
    return {"date": date, "source": "sjz", "url": link, "unit": "CNY/500g", "items": items}


def handle_catalog_get(request_target, ai_ready):
    """按网址分发读取请求，返回 HTTP 状态码和 JSON 数据"""
    try:
        url = urlsplit(request_target)
    except ValueError:
        return [400, {"error": "接口地址有误"}]
    if url.path == HEALTH_PATH:
        return [200, {"status": "ok", "ai_configured": ai_ready}]
    if url.path == MARKET_PATH:
        return [200, get_market_snapshot()]
    if url.path == CATALOG_PATH:
        try:
            return [200, list_recipes(url.query)]
        except ValueError as error:
            return [400, {"error": str(error)}]

    detail_prefix = CATALOG_PATH + "/"
    if url.path.startswith(detail_prefix):
        recipe_id = unquote(url.path[len(detail_prefix):])
        detail = get_recipe_detail(recipe_id)
        if detail is not None:
            return [200, detail]
        return [404, {"error": "未找到该菜谱"}]
    return [404, {"error": "接口不存在"}]
