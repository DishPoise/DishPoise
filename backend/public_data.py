"""从应用的离线数据读取配置和菜谱，不执行 JavaScript"""

import json
from pathlib import Path

# 网页和安装包使用同一份公开数据，服务端配置和凭据不放在这里
DATA_FOLDER = Path(__file__).resolve().parents[1] / "frontend" / "data"
REQUEST_FILE = "request_rules.js"
CONTRACT_FILE = Path(__file__).with_name("api_contract.json")
API_CONTRACT = json.loads(CONTRACT_FILE.read_text(encoding="utf-8"))


def read_data_value(filename, variable_name):
    """定位指定变量，只解析等号后的 JSON，允许一个文件声明多份数据"""
    source = (DATA_FOLDER / filename).read_text(encoding="utf-8")
    declaration = "var " + variable_name + " = "
    start = source.index(declaration) + len(declaration)
    decoder = json.JSONDecoder()
    value, end = decoder.raw_decode(source, start)
    if not source[end:].lstrip().startswith(";"):
        raise ValueError(filename + " 的 " + variable_name + " 必须是完整的 JSON 值")
    return value


# 模块首次载入时读取，后续请求复用同一组规则
REQUEST_RULES = read_data_value(REQUEST_FILE, "REQUEST_RULES")
PAGE_RULES = read_data_value(REQUEST_FILE, "PAGE_RULES")
CATALOG_RULES = read_data_value(REQUEST_FILE, "CATALOG_RULES")
SEARCH_RULES = read_data_value(REQUEST_FILE, "SEARCH_RULES")
