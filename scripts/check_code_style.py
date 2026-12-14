"""用标准库检查项目自研源码，浏览器依赖和自动生成的副本不参与检查"""

import ast
from collections import Counter
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
# 只从源码入口扫描，避免把依赖、个人配置、构建目录和独立集群研究代码带进来
SOURCE_FOLDERS = (
    "frontend/data", "frontend/scripts", "scripts", "backend",
    "android/app/src/main/java", "android/app/src/test/java",
    "android/app/src/androidTest/java", "supabase/functions"
)
GENERATED_FILES = {"supabase/functions/create-recipe/tutorial.js"}
SCRIPT_EXTENSIONS = (".js", ".mjs", ".ts")
OTHER_EXTENSIONS = (".java", ".py", ".ps1")

# Python 使用语法树识别跨行写法。错误消息直接告诉读者可以换成哪种写法
PYTHON_RULES = {
    ast.ListComp: "把列表推导式改为普通循环",
    ast.SetComp: "把集合推导式改为普通循环",
    ast.DictComp: "把字典推导式改为普通循环",
    ast.GeneratorExp: "把生成器表达式改为普通循环",
    ast.Lambda: "给函数起一个明确的名字",
    ast.NamedExpr: "先给变量赋值，再写判断",
    ast.IfExp: "用 if 和 else 分开写",
    ast.AugAssign: "把复合赋值改为普通赋值",
    ast.Starred: "逐项传入参数或添加元素"
}
PYTHON_FUNCTIONS = (ast.FunctionDef, ast.AsyncFunctionDef)
# 脚本检查只看去掉引号和注释的代码，避免把网址、样式名和插画内容误认成运算符
COMMON_RULES = [
    ("自增或自减", re.compile(r"\+\+|--")),
    ("复合赋值", re.compile(r"\+=|-=|\*=|/=|%=|\|=|&=|\^=")),
    ("三目运算符", re.compile(r"\?\s*[^:?]+:"))
]
SCRIPT_RULES = COMMON_RULES + [
    ("箭头函数", re.compile(r"=>")),
    ("匿名函数", re.compile(r"\bfunction\s*\(")),
    ("空值合并", re.compile(r"\?\?")),
    ("展开运算符", re.compile(r"\.\.\.")),
    ("解构赋值", re.compile(r"\b(?:var|const|let)\s*[\[{]"))
]
JAVA_RULES = COMMON_RULES + [
    ("匿名回调", re.compile(r"->|\bnew\s+\w+(?:<[^>]*>)?\s*\([^)]*\)\s*\{"))
]
SCRIPT_DECLARATION = re.compile(r"^(?:export\s+)?(?:async\s+)?(?:function|class)\s+[\w$]+")
JAVA_DECLARATION = re.compile(
    r"^(?:(?:public|private|protected|static|final|abstract|synchronized)\s+)+"
    r"(?:class\s+\w+|interface\s+\w+|[\w<>, \[\].]+\s*\()"
)
CHINESE = re.compile(r"[\u4e00-\u9fff]")


def source_files():
    """收集指定目录的自研源文件，让本机和持续集成使用同一份清单"""
    paths = []
    for folder in SOURCE_FOLDERS:
        for path in (ROOT / folder).rglob("*"):
            if not path.is_file() or path.suffix not in SCRIPT_EXTENSIONS + OTHER_EXTENSIONS:
                continue
            if path.relative_to(ROOT).as_posix() not in GENERATED_FILES:
                paths.append(path)
    return sorted(paths)


def valid_note(note):
    """函数说明可分多行，结尾不加句号"""
    return bool(note and CHINESE.search(note) and not note.rstrip().endswith("。"))


def check_python(source):
    """逐个检查类、方法和表达式，返回行号与需要修改的地方"""
    issues = []
    try:
        tree = ast.parse(source)
    except SyntaxError as error:
        return [(error.lineno, error.msg)]
    for node in ast.walk(tree):
        rule = PYTHON_RULES.get(type(node))
        if rule:
            issues.append((node.lineno, rule))
        if isinstance(node, PYTHON_FUNCTIONS) or isinstance(node, ast.ClassDef):
            if not valid_note(ast.get_docstring(node)):
                issues.append((node.lineno, "请写中文说明，末尾不加句号"))
            if node.decorator_list:
                issues.append((node.lineno, "用普通函数代替装饰器"))
        if isinstance(node, PYTHON_FUNCTIONS) and (node.args.vararg or node.args.kwarg):
            issues.append((node.lineno, "逐项声明参数"))
    return issues


def code_only(line, comment):
    """跳过单行字符串和转义字符，遇到行尾注释就停下"""
    result = []
    quote = ""
    index = 0
    while index < len(line):
        char = line[index]
        if quote:
            if char == "\\":
                index = index + 2
                continue
            if char == quote:
                quote = ""
        elif line.startswith(comment, index):
            break
        elif char in ("'", '"', chr(96)):
            quote = char
        else:
            result.append(char)
        index = index + 1
    return "".join(result)


def check_script(source, extension):
    """检查脚本、Java 和 PowerShell 的常见写法，Java 注解可以位于说明和方法之间"""
    rules = SCRIPT_RULES
    declaration = SCRIPT_DECLARATION
    comment = "//"
    if extension == ".java":
        rules = JAVA_RULES
        declaration = JAVA_DECLARATION
    elif extension == ".ps1":
        rules = COMMON_RULES
        comment = "#"

    issues = []
    note = ""
    in_block = False
    annotation_depth = 0
    for number, line in enumerate(source.splitlines(), start=1):
        text = line.strip()
        if in_block or text.startswith("/*"):
            if not in_block:
                note = ""
            note = note + text
            in_block = "*/" not in text
            continue
        if text.startswith(comment):
            note = text
            continue
        if extension == ".java" and (annotation_depth > 0 or text.startswith("@")):
            # 一条权限注解里可能嵌套多个子注解，按括号层数找到最后一行
            arguments = code_only(text, comment)
            annotation_depth = annotation_depth + arguments.count("(") - arguments.count(")")
            continue
        if declaration.match(text) and not valid_note(note.removesuffix("*/")):
            issues.append((number, "请在函数或类前写中文说明，末尾不加句号"))
        note = ""
        cleaned = code_only(text, comment)
        for label, pattern in rules:
            if pattern.search(cleaned):
                issues.append((number, label))
    return issues


def main():
    """显示文件名和行号。有问题就返回非零退出码，便于提交前和持续集成检查"""
    counts = Counter()
    failures = 0
    for path in source_files():
        counts[path.suffix] = counts[path.suffix] + 1
        source = path.read_text(encoding="utf-8-sig")
        if path.suffix == ".py":
            issues = check_python(source)
        else:
            issues = check_script(source, path.suffix)
        for number, message in issues:
            print(f"{path.relative_to(ROOT)}:{number} {message}")
        failures = failures + len(issues)
    print("按扩展名统计", dict(counts))
    print("共检查", sum(counts.values()), "个文件，发现", failures, "处问题")
    if failures:
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
