"""把固定版本的 HowToCook 压缩包转换成手机可离线读取的菜谱和配图"""

import hashlib
import io
import json
import posixpath
import re
import sys
import urllib.request
from pathlib import Path
from tempfile import gettempdir
from urllib.parse import quote, unquote
from zipfile import ZipFile

from PIL import Image, ImageOps, UnidentifiedImageError

COMMIT = "58c1b9af7900a9489c340bca39ef94a9a62314b1"
ARCHIVE_URL = "https://codeload.github.com/Anduin2017/HowToCook/zip/" + COMMIT
SOURCE_URL = "https://github.com/Anduin2017/HowToCook/blob/" + COMMIT + "/"
PROJECT_DIR = Path(__file__).resolve().parent.parent
FRONTEND_DIR = PROJECT_DIR / "frontend"
PHOTO_DIR = "assets/images/howtocook"
TEMP_DIR = Path(gettempdir())
SOURCE_ARCHIVE_PATH = TEMP_DIR / "zaowei-howtocook-58c1b9af7900a9489c340bca39ef94a9a62314b1.zip"
PARSED_CACHE_PATH = TEMP_DIR / "zaowei-howtocook-parsed.json"
LICENSE_CACHE_PATH = TEMP_DIR / "zaowei-howtocook-license.txt"
PHOTO_SIZE = 760
PHOTO_QUALITY = 76
CATEGORIES = {
    "aquatic": "水产", "breakfast": "早餐", "condiment": "调味",
    "dessert": "甜点", "drink": "饮品", "meat_dish": "荤菜",
    "semi-finished": "半成品", "soup": "汤羹", "staple": "主食", "vegetable_dish": "素菜"
}
IMAGE_PATTERN = re.compile(r"!\[([^\]]*)\]\(([^)]+)\)")
NUMBERED_STEP = re.compile(r"^\d+[.、)]\s*(.+)$")
BULLET = re.compile(r"^\s*[-*+]\s+(.+)$")
FIRE_PATTERN = re.compile(r"中大火|中小火|大火|中火|小火|微波炉高火")
TIME_PATTERN = re.compile(r"(\d+(?:\.\d+)?)\s*(小时|分钟|秒钟|秒|min\b|s\b)", re.I)
TIME_RANGE = re.compile(r"\d\s*(?:[-–—~～至到]|或)\s*\d")
TOTAL_TIME_PATTERN = re.compile(r"(?:全程|预计|预估|大约|约需|总共)(?:制作|烹饪|用时|需要|耗时|为|约|大)?\s*(\d+(?:\.\d+)?)\s*(小时|分钟)")
VARIANT_PATTERN = re.compile(r"简易版|进阶版|稍加复杂|复杂版本|简化版本|第二种做法|第一种做法")
INGREDIENT_IDS = {
    "番茄": "tomato", "西红柿": "tomato", "鸡蛋": "egg", "西兰花": "broccoli",
    "西蓝花": "broccoli", "虾仁": "shrimp", "鲈鱼": "sea_bass", "青椒": "green_pepper",
    "里脊": "pork_loin", "蒜": "garlic", "猪肉": "pork_loin", "鱼": "sea_bass",
    "虾": "shrimp", "排骨": "pork_loin", "五花肉": "pork_loin"
}
FLAVOR_LABELS = ["酸甜", "香辣", "咸鲜", "清淡", "下饭", "快手", "低卡", "脆嫩"]


def stable_key(text):
    """根据来源路径生成稳定的文件名和菜谱编号"""
    encoded = text.encode("utf-8")
    digest = hashlib.sha256(encoded)
    return digest.hexdigest()[:16]


def clean_text(text):
    """移除 Markdown 图片和链接标记，保留可读的原文"""
    text = IMAGE_PATTERN.sub("", text)
    text = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", text)
    text = text.replace("**", "")
    text = text.replace(chr(96), "")
    text = text.strip()
    return text


def split_sections(text):
    """按二级标题分离介绍、食材、用量和操作，保留小标题"""
    sections = {"介绍": []}
    current_section = "介绍"
    for line in text.splitlines():
        if line.startswith("## "):
            current_section = line[3:].strip()
            sections[current_section] = []
            continue
        sections[current_section].append(line)
    return sections


def ensure_archive(archive_path):
    """缺少固定版本压缩包时从开源仓库下载并缓存到临时目录"""
    if archive_path.is_file():
        return
    request = urllib.request.Request(ARCHIVE_URL, headers={"User-Agent": "ZaoWeiRecipeBuilder/1.0"})
    with urllib.request.urlopen(request, timeout=60) as response:
        archive_bytes = response.read()
    archive_path.write_bytes(archive_bytes)


def save_photo(archive, member, reference, photos):
    """转存 ZIP 中的相对图片，生成压缩后的离线路径"""
    reference = reference.strip()
    reference = reference.strip("<>")
    reference = unquote(reference)
    if ":" in reference or reference.startswith("/"):
        return ""
    parent = posixpath.dirname(member)
    source = posixpath.normpath(posixpath.join(parent, reference))
    if source in photos:
        return photos[source]
    archive_root = member.split("/")[0]
    if not source.startswith(archive_root + "/dishes/"):
        return ""
    relative_path = PHOTO_DIR + "/" + stable_key(source) + ".webp"
    output_file = FRONTEND_DIR / relative_path
    if output_file.is_file():
        photos[source] = relative_path
        return relative_path
    try:
        image_bytes = archive.read(source)
        with Image.open(io.BytesIO(image_bytes)) as original:
            image = ImageOps.exif_transpose(original)
            image.thumbnail((PHOTO_SIZE, PHOTO_SIZE))
            photo = image.convert("RGB")
            photo.save(output_file, "WEBP", quality=PHOTO_QUALITY)
    except (KeyError, UnidentifiedImageError, OSError, Image.DecompressionBombError):
        return ""
    photos[source] = relative_path
    return relative_path


def read_photos(lines, archive, member, photos):
    """返回当前段落内能离线使用的图片和说明"""
    result = []
    for line in lines:
        for match in IMAGE_PATTERN.finditer(line):
            url = save_photo(archive, member, match.group(2), photos)
            if url:
                result.append({"url": url, "caption": match.group(1)})
    return result


def read_ingredients(lines):
    """提取原料和工具，给能识别的食材沿用已有编号"""
    ingredients = []
    names = set()
    group = ""
    for line in lines:
        stripped = line.strip()
        if stripped.startswith("### "):
            group = clean_text(stripped[4:])
            continue
        match = BULLET.match(line)
        if not match:
            continue
        name = clean_text(match.group(1))
        if not name or name in names:
            continue
        names.add(name)
        ingredient_id = "source_" + stable_key(name)
        for label, known_id in INGREDIENT_IDS.items():
            if label in name:
                ingredient_id = known_id
                break
        item = {"id": ingredient_id, "name": name, "checkKey": stable_key(name)}
        if group:
            item["group"] = group
        ingredients.append(item)
    return ingredients


def step_timer(action):
    """只为单一且明确的时长创建计时，范围和多段时长保留在正文"""
    if TIME_RANGE.search(action):
        return 0
    matches = TIME_PATTERN.findall(action)
    if len(matches) != 1:
        return 0
    duration = matches[0]
    value = duration[0]
    unit = duration[1]
    seconds = float(value)
    if unit == "小时":
        seconds = seconds * 3600
    if unit == "分钟" or unit.lower() == "min":
        seconds = seconds * 60
    if seconds > 86400:
        return 0
    return round(seconds)


def estimate_recipe_minutes(text, steps):
    """读取原文明确写出的总时长，未写总时长时保留为空"""
    found = TOTAL_TIME_PATTERN.search(text)
    if found:
        value = float(found.group(1))
        unit = found.group(2)
        if unit == "小时":
            value = value * 60
        return round(value)
    timed_seconds = 0
    for step in steps:
        timed_seconds = timed_seconds + step["timerSeconds"]
    if timed_seconds == 0:
        return None
    return round(timed_seconds / 60)


def read_taste_tags(title, category, text):
    """从原文提到的真实风味和类别整理少量搜索标签"""
    tags = []
    for label in FLAVOR_LABELS:
        if label in title or label in text:
            tags.append(label)
    if category == "素菜" or category == "水产":
        if "清淡" not in tags:
            tags.append(category)
    return tags


def make_step(action, phase):
    """从原步骤提取首句完整标题，不再截断省略号，并保留完整动作、段落和火候"""
    parts = re.split(r"[，。；：、！?？\n]", action, maxsplit=1)
    title = parts[0].strip()
    if not title:
        title = "制作步骤"
    heat_match = FIRE_PATTERN.search(action)
    heat = ""
    if heat_match:
        heat = heat_match.group()
    return {"title": title, "action": action, "phase": phase, "heat": heat, "timerSeconds": 0, "images": []}


def read_steps(lines, archive, member, photos):
    """保留原操作顺序，把小标题和随步骤出现的照片放入记录"""
    steps = []
    phase = ""
    for line in lines:
        stripped = line.strip()
        if stripped.startswith("### ") or stripped.startswith("#### "):
            phase = clean_text(stripped.lstrip("# "))
            continue
        pictures = read_photos([line], archive, member, photos)
        marker = NUMBERED_STEP.match(stripped)
        bullet = BULLET.match(stripped)
        action = stripped
        starts_step = False
        if marker:
            action = marker.group(1)
            starts_step = True
        elif bullet:
            action = bullet.group(1)
            starts_step = line == line.lstrip()
        action = clean_text(action)
        if action and (starts_step or not steps or steps[-1]["phase"] != phase):
            steps.append(make_step(action, phase))
        elif action and steps:
            steps[-1]["action"] = steps[-1]["action"] + "\n" + action
        if pictures and steps:
            steps[-1]["images"].extend(pictures)

    for step in steps:
        step["timerSeconds"] = step_timer(step["action"])
    return steps


def read_recipe(archive, member, path, photos):
    """把单篇原文转换成含有来源、备料、步骤和参考用量的菜谱"""
    title_path = Path(path)
    raw_text = archive.read(member).decode("utf-8-sig")
    sections = split_sections(raw_text)
    intro = sections["介绍"]
    title = title_path.stem
    for line in intro:
        if line.startswith("# "):
            title = clean_text(line[2:])
            title = title.removesuffix("的做法")
            break
    ingredients = read_ingredients(sections.get("必备原料和工具", []))
    steps = read_steps(sections.get("操作", []), archive, member, photos)
    if not ingredients or not steps:
        return None

    category_key = path.split("/")[1]
    category = CATEGORIES[category_key]
    photo_list = read_photos(intro, archive, member, photos)
    image = ""
    if photo_list:
        image = photo_list[0]["url"]
    amount_lines = []
    for line in sections.get("计算", []):
        cleaned = clean_text(line)
        if cleaned:
            amount_lines.append(cleaned)
    notes = []
    for line in sections.get("附加内容", []):
        cleaned = clean_text(line)
        if cleaned and not cleaned.startswith("如果您遵循"):
            notes.append(cleaned)
    extra_photos = read_photos(sections.get("附加内容", []), archive, member, photos)
    photo_list.extend(extra_photos)

    intro_text = "\n".join(intro)
    stars = re.search(r"预估烹饪难度[：:]\s*(★+)", intro_text)
    difficulty = None
    difficulty_label = ""
    if stars:
        star_count = len(stars.group(1))
        difficulty = min(3, (star_count + 1) // 2)
        difficulty_label = "难度 " + str(star_count) + "/5"
    recipe_text = "\n".join(intro) + "\n" + "\n".join(amount_lines)
    source_category = "home_cooking"
    if category == "早餐" or category == "主食":
        source_category = "staple"
    if category == "甜点":
        source_category = "dessert"
    recipe = {
        "id": "howtocook_" + stable_key(path), "name": title, "image": image,
        "category": category, "categoryGroup": source_category, "sourceType": "community",
        "sourceName": "HowToCook", "licenseId": "unlicense", "cookable": True,
        "flavorTags": read_taste_tags(title, category, recipe_text), "difficulty": difficulty,
        "difficultyLabel": difficulty_label, "cookMinutes": None,
        "sourceUrl": SOURCE_URL + quote(path), "amountLines": amount_lines,
        "notes": notes, "ingredients": ingredients, "steps": steps, "photos": photo_list
    }
    recipe["cookMinutes"] = estimate_recipe_minutes(recipe_text, steps)

    phases = []
    for step in steps:
        if step["phase"] and phases.count(step["phase"]) == 0:
            phases.append(step["phase"])
    if len(phases) > 1 and VARIANT_PATTERN.search(recipe_text):
        variants = []
        for phase in phases:
            variant_steps = []
            for step in steps:
                if step["phase"] == phase:
                    variant_steps.append(step)
            variants.append({"id": stable_key(path + phase), "name": phase, "steps": variant_steps})
        recipe["variants"] = variants
    return recipe


def import_catalog(archive_path):
    """遍历菜谱文档，将中间解析结果写入系统临时缓存目录"""
    ensure_archive(archive_path)
    photo_folder = FRONTEND_DIR / PHOTO_DIR
    photo_folder.mkdir(parents=True, exist_ok=True)
    recipes = []
    photos = {}
    with ZipFile(archive_path) as archive:
        members = archive.namelist()
        for member in sorted(members):
            parts = member.split("/", 3)
            if len(parts) != 4 or parts[1] != "dishes" or parts[2] not in CATEGORIES:
                continue
            if not member.endswith(".md"):
                continue
            recipe = read_recipe(archive, member, member.split("/", 1)[1], photos)
            if recipe is not None:
                recipes.append(recipe)
        root = members[0].split("/")[0]
        license_text = archive.read(root + "/LICENSE")
    data = json.dumps(recipes, ensure_ascii=False, separators=(",", ":"))
    PARSED_CACHE_PATH.write_text(data, encoding="utf-8")
    LICENSE_CACHE_PATH.write_bytes(license_text)
    print("Cached HowToCook recipes:", len(recipes), "Photos:", len(photos))
    return recipes


def main():
    """从固定版本离线压缩包重新生成 HowToCook 清单和图片"""
    import_catalog(SOURCE_ARCHIVE_PATH)


if __name__ == "__main__":
    main()
