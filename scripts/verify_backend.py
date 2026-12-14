"""在临时端口检查预览服务，不连接真实模型或账号"""

import json
import os
from threading import Thread
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

import dev_server
import sync_prices
from backend import catalog_api, recipe_creation, recipe_search
from backend.public_data import API_CONTRACT, PAGE_RULES, REQUEST_RULES, SEARCH_RULES

# 连接临时服务的最长等待时间，包括首次读取菜谱库的时间
TIMEOUT_SECONDS = 12


def check_response(url, expected, body=None, content_type="application/json"):
    """按正常客户端的方式请求接口，同时核对状态码和 JSON 响应"""
    payload = None
    if isinstance(body, bytes):
        payload = body
    elif body is not None:
        payload = json.dumps(body).encode("utf-8")
    request = Request(url, data=payload, headers={"Content-Type": content_type})
    try:
        response = urlopen(request, timeout=TIMEOUT_SECONDS)
    except HTTPError as error:
        response = error
    with response:
        assert response.status == expected, (url, response.status, expected)
        result = json.load(response)
        if expected >= 400:
            assert result.get("error")
        return result


def check_shared_settings():
    """确认前端请求上限能被后端接受，并核对公开接口文档中的路径"""
    endpoints = API_CONTRACT["endpoints"]
    assert endpoints["list_recipes"]["path"] == catalog_api.CATALOG_PATH
    assert endpoints["daily_market_prices"]["path"] == catalog_api.MARKET_PATH
    assert endpoints["resolve_recipe_ai"]["path"] == recipe_search.AI_SEARCH_PATH
    assert 0 < PAGE_RULES["defaultSize"] <= PAGE_RULES["maxSize"]
    assert 0 < PAGE_RULES["firstPage"] <= PAGE_RULES["maxPage"]
    for entry in ("editor", "meal"):
        assert 0 < SEARCH_RULES[entry]["candidates"] <= recipe_search.MAX_CANDIDATES
    assert SEARCH_RULES["editor"]["inputChars"] * 2 <= recipe_search.MAX_QUERY_LENGTH


def verify_catalog(root):
    """核对真实菜谱、最大页码、越界页和空结果"""
    health = check_response(root + catalog_api.HEALTH_PATH, 200)
    assert health["status"] == "ok"
    url = root + catalog_api.CATALOG_PATH
    assert check_response(url + "?page_size=1", 200)["total"] > 0
    check_response(url + "/tomato_egg", 200)
    dishes = catalog_api.read_recipe_catalog()
    for dish in dishes:
        assert dish.get("sourceType") != "historical"
    assert len(dishes) == 451
    names = set()
    for dish in dishes:
        names.add(dish["name"].strip().casefold())
    assert len(names) == len(dishes), "内置菜名重复，请按实际做法加版本名"
    for old_name in ("蒜苗回锅肉", "^蒜苗回锅肉$"):
        result = check_response(url + "?" + urlencode({"q": old_name}), 200)
        assert result["total"] == 1
        assert result["items"][0]["name"] == "回锅肉【蒜苗版】"
    check_response(url + "/daily_missing", 404)
    check_response(url + "/missing_recipe", 404)
    prices = check_response(root + catalog_api.MARKET_PATH, 200)
    assert prices["items"] == prices["reports"]["sjz"]["items"]
    for report in prices["reports"].values():
        assert report["unit"] == "CNY/500g"
        assert report["url"].startswith("https://")
        assert report["items"]
    last = check_response(url + "?page=" + str(catalog_api.MAX_PAGE), 200)
    assert last["items"] == []
    for query in ["page=0", "page=-1", "page_size=999999", "q=a&q=b", "page=1.5"]:
        check_response(url + "?" + query, 400)


def example_recipe(selection):
    """代替推理服务，确保无效请求在到达模型前就被拒绝"""
    assert selection["ingredients"] == ["土豆"]
    if selection["idea"] == "模型忙":
        raise BlockingIOError()
    if selection["idea"] == "超时":
        raise TimeoutError()
    return recipe_creation.RULES["singleExample"]


def verify_generation(root):
    """检查空选、别名忌口、输入上限、模型忙和无效数字"""
    url = root + recipe_creation.CREATE_PATH
    rules = recipe_creation.RULES
    valid = {"ingredients": ["土豆"], "idea": "好" * rules["maxIdea"]}
    result = check_response(url, 200, valid)
    assert result == rules["singleExample"]
    invalid = [
        {"ingredients": []}, {"ingredients": ["   "]}, {"ingredients": ["·"]},
        {"ingredients": ["土豆"] * (rules["maxFoods"] + 1)},
        {"ingredients": ["西红柿"], "avoid": ["番茄"]},
        {"ingredients": ["洗洁精"]}, {"ingredients": [None]},
        {"cuisine": "未知"}, {"idea": valid["idea"] + "长"},
        {"flavors": ["蒜香"], "avoid": ["大蒜"]},
        {"flavors": ["微辣", "不辣"]}, {"flavors": ["未知"]}, {"avoid": ["未知"]}
    ]
    for change in invalid:
        body = valid.copy()
        body.update(change)
        check_response(url, 400, body)
    check_response(url, 400, b'{"ingredients":["egg"],"idea":NaN}')
    check_response(url, 400, b"[" * 1500 + b"]" * 1500)
    check_response(url, 400, b" " * (REQUEST_RULES["maxBodyBytes"] + 1))
    check_response(url, 415, valid, "text/plain")
    for idea, expected in [("模型忙", 429), ("超时", 504)]:
        check_response(url, expected, {"ingredients": ["土豆"], "idea": idea})


def verify_search(root):
    """候选必须有唯一编号，未配置在线搜索时明确返回不可用"""
    url = root + recipe_search.AI_SEARCH_PATH
    dish = {"id": "tomato_egg", "name": "番茄炒蛋"}
    query = {"custom_name": "番茄炒蛋", "custom_materials": [], "candidates": [dish]}
    check_response(url, 503, query)
    query["candidates"] = [dish, dish]
    check_response(url, 400, query)
    query["candidates"] = [dish]
    query["custom_materials"] = [" "]
    check_response(url, 400, query)


def verify_price_units():
    """用不同包装核对换算，并检查缺重包装和异常值不能写入价目表"""
    assert sync_prices.price_per_jin("5.75", "元/400克") == 7.19
    assert sync_prices.price_per_jin("9.50", "元/公斤") == 4.75
    assert sync_prices.price_per_jin("2.66", "元/斤") == 2.66
    assert "元/5升" not in sync_prices.WEIGHTS
    assert "元/袋" not in sync_prices.WEIGHTS
    for value in ["NaN", "Infinity", "0", "-1", "0.001"]:
        try:
            sync_prices.price_per_jin(value, "元/斤")
        except ValueError:
            continue
        raise AssertionError("异常单价被接受：" + value)


def verify_backend():
    """测试进程单独启动临时服务，结束后释放监听端口"""
    os.environ.pop("DEEPSEEK_API_KEY", None)
    recipe_creation.generate_recipe = example_recipe
    address = (dev_server.SERVER_HOST, 0)
    with dev_server.MultiThreadPreviewServer(address, dev_server.NoCacheRequestHandler) as server:
        worker = Thread(target=server.serve_forever)
        worker.start()
        root = "http://" + dev_server.SERVER_HOST + ":" + str(server.server_port)
        try:
            verify_catalog(root)
            verify_generation(root)
            verify_search(root)
        finally:
            server.shutdown()
            worker.join()
    print("BACKEND_TESTS_PASSED")


if __name__ == "__main__":
    check_shared_settings()
    verify_price_units()
    verify_backend()
