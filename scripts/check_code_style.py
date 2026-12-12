"""项目代码风格自动检查脚本
检查 frontend 目录下所有 JavaScript 文件，确认不含匿名函数、语法糖、三目运算符、自增自减与复合赋值
"""

import os
import re
import sys

TARGET_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "frontend")

FORBIDDEN_PATTERNS = [
    ("箭头函数", re.compile(r"=>")),
    ("匿名函数", re.compile(r"function\s*\(")),
    ("空值合并运算符", re.compile(r"\?\?")),
    ("展开运算符", re.compile(r"\.\.\.")),
    ("自增或自减运算符", re.compile(r"(\+\+|--)")),
    ("复合赋值运算符", re.compile(r"(\+=|-=|\*=|/=)")),
    ("三目运算符", re.compile(r"\?\s*[^:?]+:")),
]


def strip_line_comments_and_strings(raw_line):
    """去掉单行里的引号字符串与行内注释，避免把 SVG 文本或 URL 误报为运算符"""
    result_chars = []
    in_single = False
    in_double = False
    index = 0
    length = len(raw_line)

    while index < length:
        ch = raw_line[index]
        if in_single:
            if ch == "\\" and index + 1 < length:
                index = index + 2
                continue
            if ch == "'":
                in_single = False
            index = index + 1
            continue

        if in_double:
            if ch == "\\" and index + 1 < length:
                index = index + 2
                continue
            if ch == '"':
                in_double = False
            index = index + 1
            continue

        if ch == "/" and index + 1 < length and raw_line[index + 1] == "/":
            break
        if ch == "'":
            in_single = True
            index = index + 1
            continue
        if ch == '"':
            in_double = True
            index = index + 1
            continue

        result_chars.append(ch)
        index = index + 1

    return "".join(result_chars)


def check_js_file(file_path):
    """逐行扫描单个 JS 文件并返回违规记录列表"""
    issues = []
    with open(file_path, "r", encoding="utf-8") as handle:
        lines = handle.readlines()

    in_block_comment = False
    line_number = 0
    for raw_line in lines:
        line_number = line_number + 1
        stripped = raw_line.strip()

        if in_block_comment:
            if "*/" in stripped:
                in_block_comment = False
            continue

        if stripped.startswith("/*"):
            if "*/" not in stripped:
                in_block_comment = True
            continue

        cleaned = strip_line_comments_and_strings(raw_line)
        pattern_index = 0
        while pattern_index < len(FORBIDDEN_PATTERNS):
            rule_name = FORBIDDEN_PATTERNS[pattern_index][0]
            rule_regex = FORBIDDEN_PATTERNS[pattern_index][1]
            if rule_regex.search(cleaned):
                issues.append((file_path, line_number, rule_name, stripped))
            pattern_index = pattern_index + 1

    return issues


def collect_js_files(root_dir):
    """递归收集目录下所有自研 JavaScript 文件路径（跳过第三方压缩库 libs 目录）"""
    js_files = []
    for current_dir, dirnames, filenames in os.walk(root_dir):
        if "libs" in dirnames:
            dirnames.remove("libs")
        name_index = 0
        while name_index < len(filenames):
            filename = filenames[name_index]
            if filename.endswith(".js"):
                full_path = os.path.join(current_dir, filename)
                js_files.append(full_path)
            name_index = name_index + 1
    return js_files


def main():
    """执行全项目前端 JS 代码风格巡检"""
    js_files = collect_js_files(TARGET_DIR)
    all_issues = []

    file_index = 0
    while file_index < len(js_files):
        file_issues = check_js_file(js_files[file_index])
        issue_index = 0
        while issue_index < len(file_issues):
            all_issues.append(file_issues[issue_index])
            issue_index = issue_index + 1
        file_index = file_index + 1

    if len(all_issues) == 0:
        print("OK: checked " + str(len(js_files)) + " JS files, 0 style violations found.")
        return 0

    print("FAILED: found " + str(len(all_issues)) + " style violation(s):")
    idx = 0
    while idx < len(all_issues):
        record = all_issues[idx]
        print("  " + record[0] + ":" + str(record[1]) + " [" + record[2] + "] " + record[3])
        idx = idx + 1
    return 1


if __name__ == "__main__":
    sys.exit(main())
