"""按城市更新公开零售价，网络中断时保留该城市上一次完整的监测表"""

import html
import json
import re
import subprocess
from datetime import date, timedelta
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path
from urllib.parse import urljoin

from market_sources import CITIES, FOODS, REPORT_NAMES, SOURCES, YANTAI_REPORT

TARGET = Path(__file__).resolve().parents[1] / "frontend/data/market_prices.js"
DECLARATION = "var MARKET_REPORTS = "
TIMEOUT_SECONDS = 18
MIN_ROWS = {"sjz": 21, "suzhou": 60, "yantai": 30}
GRAMS_PER_JIN = 500
WEIGHTS = {"元/斤": 500, "元/500克": 500, "元/400克": 400, "元/公斤": 1000}
MAX_PRICE = 1000
DATE_PATTERNS = {
    "sjz": r"生活必需品零售价格周监测表（(\d{4})\.(\d+)\.(\d+)）",
    "suzhou": r"苏州市部分农贸市场零售均价\((\d{4})年(\d+)月(\d+)日\)",
    "yantai": r"采价时间：(\d{4})年(\d+)月(\d+)日"
}


def read_page(url):
    """读取政府网站公开的监测表，失败时交给上层保留旧数据"""
    command = [
        "curl", "--fail", "--silent", "--show-error", "--max-time", str(TIMEOUT_SECONDS),
        "--retry", "1", "--retry-all-errors", "--user-agent", "Mozilla/5.0", url
    ]
    content = subprocess.check_output(command)
    return content.decode("utf-8")


def report_date(source, text):
    """用标题里的采价日期区分报表，避免把网页修改日期当作报价日期"""
    match = re.search(DATE_PATTERNS[source], text)
    if not match:
        raise ValueError("没有找到采价日期")
    return date(int(match[1]), int(match[2]), int(match[3]))


def report_links(source):
    """只收录指定栏目内的零售价报告，苏州还要找到七天前的同一张表"""
    folder = SOURCES[source]
    index = "index.html"
    if source == "suzhou":
        index = "nav_list.shtml"
    page = read_page(folder + index)
    links = {}
    for link, title in re.findall(r'<a\s+href="([^"]+)"[^>]*>([^<]+)</a>', page):
        address = urljoin(folder, link)
        if address.startswith(folder) and re.search(DATE_PATTERNS[source], title):
            links[report_date(source, title)] = address
    if not links:
        raise ValueError("没有找到零售价报告")
    return links


def table_rows(content):
    """去掉表格里的排版标签和空格，保留原始列的位置"""
    for row in re.findall(r"<tr\b[^>]*>(.*?)</tr>", content, re.I | re.S):
        cells = []
        for cell in re.findall(r"<td\b[^>]*>(.*?)</td>", row, re.I | re.S):
            clean = html.unescape(re.sub(r"<[^>]*>", "", cell))
            cells.append("".join(clean.split()))
        yield cells


def read_quote(source, cells):
    """根据各地表头读取品名、计量单位、均价和周涨幅，跳过无法折算的包装"""
    if source == "suzhou":
        if len(cells) == 3 and cells[0].isdigit():
            return cells[1], "元/500克", cells[2], None
        return None
    if len(cells) < 6:
        return None
    name = cells[0]
    if source == "sjz":
        if name == "鲜牛肉" and cells[2] == "腱子肉":
            name = "牛腱子"
        return name, cells[1], cells[3], cells[5]
    if name == "鲜猪肉":
        name = cells[1]
    if name == "面粉" and cells[1] != "特一粉":
        return None
    return name, cells[2], cells[3], cells[4]


def rounded(value):
    """以十进制四舍五入，统一保留两位小数"""
    return float(value.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def price_per_jin(value, unit):
    """先按原价和包装克重换算，保留到分后再检查结果"""
    price = Decimal(value) * GRAMS_PER_JIN / WEIGHTS[unit]
    if not price.is_finite() or not 0 < price < MAX_PRICE:
        raise ValueError("单价超出范围")
    result = rounded(price)
    if not 0 < result < MAX_PRICE:
        raise ValueError("单价换算后超出范围")
    return result


def parse_prices(source, content):
    """逐行换算为元每斤。缺少整列、单价越界或同品重复都不覆盖上期"""
    rows = list(table_rows(content))
    has_unit = False
    for row in rows:
        if "单位：元/500g" in "".join(row):
            has_unit = True
    if source == "suzhou" and not has_unit:
        raise ValueError("苏州报表单位已改变")
    prices = {}
    for cells in rows:
        quote = read_quote(source, cells)
        if not quote:
            continue
        name, unit, value, change = quote
        key = REPORT_NAMES.get(name)
        if not key or unit not in WEIGHTS:
            continue
        if key in prices:
            raise ValueError("重复的单价：" + name)
        price = price_per_jin(value, unit)
        delta = None
        if change is not None:
            if not re.fullmatch(r"[+-]?\d+(\.\d+)?%", change):
                raise ValueError("无法核对周涨幅：" + name)
            delta = rounded(Decimal(change[:-1]))
            if delta < -100:
                raise ValueError("周跌幅超过百分之百")
        prices[key] = {
            "id": key, "name": FOODS[key][0], "category": FOODS[key][1],
            "pricePerJin": price, "changePercent": delta, "originalName": name
        }
    if len(prices) < MIN_ROWS[source]:
        raise ValueError("识别的品种太少")
    return prices


def load_report(source):
    """核对正文日期，苏州的周涨幅按同城同品上周同期均价计算"""
    previous = None
    if source == "yantai":
        url = YANTAI_REPORT
        content = read_page(url)
        day = report_date(source, content)
    else:
        links = report_links(source)
        day = max(links)
        url = links[day]
        content = read_page(url)
        if report_date(source, content) != day:
            raise ValueError("标题日期与目录不符")
        if source == "suzhou":
            previous = links.get(day - timedelta(days=7))
    prices = parse_prices(source, content)
    if previous:
        old_page = read_page(previous)
        if report_date(source, old_page) != day - timedelta(days=7):
            raise ValueError("上周同期日期不符")
        old = parse_prices(source, old_page)
        for key, row in prices.items():
            if key in old:
                before = Decimal(str(old[key]["pricePerJin"]))
                now = Decimal(str(row["pricePerJin"]))
                row["changePercent"] = rounded((now - before) * 100 / before)
    items = []
    for key in FOODS:
        if key in prices:
            items.append(prices[key])
    return {
        "source": source, "city": CITIES[source], "date": day.isoformat(),
        "url": url, "previousUrl": previous, "unit": "CNY/500g", "items": items
    }


def sync_prices():
    """各城市独立更新，校验通过后一次性替换手机和后端共用的文件"""
    reports = {}
    if TARGET.exists():
        content = TARGET.read_text(encoding="utf-8")
        if DECLARATION in content:
            reports = json.loads(content.split(DECLARATION)[1].rstrip(";\n"))
    for source in SOURCES:
        try:
            report = load_report(source)
            if source in reports:
                old_ids = set()
                for row in reports[source]["items"]:
                    old_ids.add(row["id"])
                for row in report["items"]:
                    old_ids.discard(row["id"])
                if old_ids:
                    raise ValueError("本期缺少已收录的品种")
            if source not in reports or report["date"] >= reports[source]["date"]:
                reports[source] = report
        except (OSError, ValueError, ArithmeticError, subprocess.CalledProcessError) as error:
            if source not in reports:
                raise
            print(CITIES[source], "保留旧报价", error)
        print(CITIES[source], reports[source]["date"], len(reports[source]["items"]))
    output = "/* 各市零售价按元每 500 克记录，由 scripts/sync_prices.py 生成 */\n"
    output = output + DECLARATION + json.dumps(reports, ensure_ascii=False, indent=2) + ";\n"
    temporary = TARGET.with_suffix(".tmp")
    temporary.write_bytes(output.encode("utf-8"))
    temporary.replace(TARGET)


if __name__ == "__main__":
    sync_prices()
