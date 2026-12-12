"""下载石家庄发改委零售周报，生成手机离线可用的行情快照"""

import html
import json
import re
from pathlib import Path
from urllib.request import urlopen

DATA_FOLDER = Path(__file__).resolve().parents[1] / "frontend" / "data"
REPORT_FOLDER = "https://www.sjz.gov.cn/columns/794a9172-e807-4fa3-8cc5-b4d321544b31/"
TIMEOUT_SECONDS = 15
FOODS = {
    "鸡蛋": ("egg", "egg"),
    "西红柿": ("tomato", "veg"),
    "青椒": ("green_pepper", "veg"),
    "土豆": ("potato", "veg"),
    "黄瓜": ("cucumber", "veg"),
    "精瘦肉": ("pork_lean", "meat"),
    "鲜牛肉": ("beef", "meat"),
    "鲜羊肉": ("lamb", "meat"),
    "鸡肉": ("chicken", "meat"),
    "鲤鱼": ("carp", "meat"),
    "大白菜": ("napa_cabbage", "veg"),
    "洋白菜": ("cabbage", "veg"),
    "韭菜": ("chives", "veg"),
    "茄子": ("eggplant", "veg"),
    "芹菜": ("celery", "veg"),
    "菠菜": ("spinach", "veg"),
    "菜花": ("cauliflower", "veg"),
    "豆角": ("string_bean", "veg"),
    "西葫芦": ("zucchini", "veg"),
    "白萝卜": ("white_radish", "veg"),
    "冬瓜": ("winter_melon", "veg")
}


def read_page(url):
    """从公开监测栏目读取网页原文"""
    with urlopen(url, timeout=TIMEOUT_SECONDS) as response:
        content = response.read()
    return content.decode("utf-8")


def latest_report():
    """找到栏目中最新的生活必需品零售周报地址与日期"""
    content = read_page(REPORT_FOLDER + "index.html")
    links = re.findall(r'<a href="([^"]+)"[^>]*>([^<]+)</a>', content)
    reports = {}
    for address, title in links:
        if "生活必需品零售价格周监测表" not in title:
            continue
        if not address.startswith(REPORT_FOLDER):
            continue
        date = re.search(r"（(\d{4})\.(\d+)\.(\d+)）", title)
        if date:
            day = date.group(1) + "-" + date.group(2).zfill(2) + "-" + date.group(3).zfill(2)
            reports[day] = address
    if not reports:
        raise ValueError("没有找到周报，保留原有菜价")
    latest = max(reports)
    return latest, reports[latest]


def parse_prices(content):
    """只读每五百克报价，忽略按袋、按桶等无法直接比较的商品"""
    prices = {}
    for row in re.findall(r"<tr\b[^>]*>(.*?)</tr>", content, re.I | re.S):
        values = []
        for cell in re.findall(r"<td\b[^>]*>(.*?)</td>", row, re.I | re.S):
            clean = re.sub(r"<[^>]*>", "", cell)
            values.append(html.unescape(clean).strip())
        if len(values) != 6 or values[1] != "元/500克":
            continue
        name = values[0]
        if name not in FOODS:
            continue
        item_id, category = FOODS[name]
        price = float(values[3])
        if not 0 < price < 1000:
            raise ValueError("发现异常单价")
        prices[name] = {
            "id": item_id, "name": name, "category": category,
            "pricePerJin": price, "changePercent": float(values[5].rstrip("%")), "tag": "周环比"
        }
    result = []
    for name in FOODS:
        if name not in prices:
            raise ValueError("周报缺少" + name + "，保留原有菜价")
        result.append(prices[name])
    return result


def sync_prices():
    """校验完全部报价后再替换快照，个人价签保存在手机上"""
    day, address = latest_report()
    prices = parse_prices(read_page(address))
    output = "/* 石家庄市发改委零售周报，由 scripts/sync_prices.py 生成 */\n"
    output = output + "var MARKET_PRICES_DATE = " + json.dumps(day) + ";\n"
    output = output + "var MARKET_SOURCE_URL = " + json.dumps(address) + ";\n"
    content = json.dumps(prices, ensure_ascii=False, indent=2)
    output = output + "var MARKET_PRICES_LIST = " + content + ";\n"
    target = DATA_FOLDER / "market_prices.js"
    target.write_text(output, encoding="utf-8")
    print(day, len(prices), address)


if __name__ == "__main__":
    sync_prices()
