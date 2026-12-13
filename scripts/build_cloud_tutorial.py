"""从应用源码整理云端教程检查模块，避免两端各自维护一套校验规则"""

from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FUNCTION = ROOT / "supabase/functions/create-recipe"
SERVICES = [
    "recipe_service", "kitchen_service", "taste_engine", "editor_service",
    "recipe_studio", "heat_guide", "cooking_motion", "tutorial_schema", "creation_recipe"
]


def build_module():
    """与网页按相同顺序加载食材目录和纯业务函数，只导出云端所需的入口"""
    frontend = ROOT / "frontend"
    files = [frontend / "data/creation_rules.js", frontend / "data/ingredient_aliases.js"]
    for service in SERVICES:
        files.append(frontend / "scripts/services" / (service + ".js"))
    parts = []
    for path in files:
        parts.append(path.read_text(encoding="utf-8"))
    parts.append("export { CREATION_RULES, AVOID_INGREDIENT_OPTIONS, buildCreationDraft, creationAvoided };")
    return "\n".join(parts) + "\n"


if __name__ == "__main__":
    (FUNCTION / "tutorial.js").write_text(build_module(), encoding="utf-8")
