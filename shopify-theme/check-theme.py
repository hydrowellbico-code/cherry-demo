"""Static checks for the CHERRY Shopify theme (cherry-clone/shopify-theme).

Usage:  python shopify-theme/check-theme.py [theme_dir] [--quiet]
        (theme_dir defaults to the folder containing this script)

Checks
  * every *.json file parses (templates, config, locales, section groups) and has no comments
  * every Liquid file has balanced block tags ({% if %}…{% endif %}, {% for %}, {% form %}, {% schema %}, …),
    no unterminated {% / {{, and its {% schema %} JSON parses
  * schema rules: setting/block labels <= 70 chars, unique setting ids, `url` defaults only /collections or
    /collections/all, select/radio defaults among options, range default inside min/max and on a step
  * files in sections/ snippets/ templates/ layout/ are <= 256 KB
  * {% render 'x' %} / {% section 'x' %} targets exist, section types in templates / groups exist
  * templates / section groups only set settings and use block types declared by the section schema,
    block_order / order reference existing keys, no Liquid ({{ / {%) left in JSON files
  * config/settings_data.json only sets ids declared in config/settings_schema.json
Exit status 1 when an error is found.
"""

from __future__ import annotations

import json
import os
import re
import sys

LIMIT = 256 * 1024
BLOCK_TAGS = {
    "if", "unless", "case", "for", "tablerow", "capture", "form", "paginate", "comment", "raw",
    "schema", "javascript", "stylesheet", "style", "doc",
}
INTERMEDIATE = {"else": {"if", "unless", "case", "for"}, "elsif": {"if", "unless"}, "when": {"case"}}
TAG_RE = re.compile(r"{%-?\s*(\w+)(.*?)-?%}", re.S)
RENDER_RE = re.compile(r"{%-?\s*(?:render|include)\s+'([^']+)'")
SECTION_RE = re.compile(r"{%-?\s*section\s+'([^']+)'")
LIQUID_TAG_RE = re.compile(r"{%-?\s*liquid\b(.*?)-?%}", re.S)


def strip_raw(text: str) -> str:
    """Blank out {% raw %}…{% endraw %} and {% comment %}…{% endcomment %} bodies (keep the tags)."""
    for tag in ("raw", "comment"):
        text = re.sub(
            r"({%-?\s*" + tag + r"\s*-?%})(.*?)({%-?\s*end" + tag + r"\s*-?%})",
            lambda m: m.group(1) + re.sub(r"[^\n]", " ", m.group(2)) + m.group(3),
            text,
            flags=re.S,
        )
    return text


def liquid_tag_lines(body: str):
    """Tags written inside {% liquid %} (one per line)."""
    for line in body.splitlines():
        line = line.strip()
        if not line:
            continue
        name = line.split()[0]
        yield name, line[len(name):]


def check_balance(path: str, text: str, errors: list[str]) -> None:
    text = strip_raw(text)
    if text.count("{%") != len(re.findall(r"{%.*?%}", text, re.S)):
        errors.append(f"{path}: unterminated {{% tag")
    if len(re.findall(r"{{", text)) != len(re.findall(r"{{.*?}}", text, re.S)):
        errors.append(f"{path}: unterminated {{{{ output")
    stack: list[tuple[str, int]] = []

    def handle(name: str, line_no: int) -> None:
        if name in BLOCK_TAGS:
            stack.append((name, line_no))
        elif name.startswith("end") and name[3:] in BLOCK_TAGS:
            opener = name[3:]
            if not stack:
                errors.append(f"{path}:{line_no}: '{name}' without opener")
            elif stack[-1][0] != opener:
                errors.append(f"{path}:{line_no}: '{name}' closes '{stack[-1][0]}' opened at line {stack[-1][1]}")
                stack.pop()
            else:
                stack.pop()
        elif name in INTERMEDIATE:
            if not stack or stack[-1][0] not in INTERMEDIATE[name]:
                errors.append(f"{path}:{line_no}: '{name}' outside of {sorted(INTERMEDIATE[name])}")

    for match in TAG_RE.finditer(text):
        name = match.group(1)
        line_no = text.count("\n", 0, match.start()) + 1
        if name == "liquid":
            for inner, _ in liquid_tag_lines(match.group(2)):
                handle(inner, line_no)
            continue
        handle(name, line_no)
    for name, line_no in stack:
        errors.append(f"{path}:{line_no}: '{name}' is never closed")


def check_settings(where: str, settings: list, errors: list[str]) -> None:
    seen: set[str] = set()
    for setting in settings or []:
        sid = setting.get("id")
        stype = setting.get("type")
        label = setting.get("label") or setting.get("content") or ""
        if stype not in ("header", "paragraph"):
            if not sid:
                errors.append(f"{where}: setting without id ({stype})")
            elif sid in seen:
                errors.append(f"{where}: duplicate setting id '{sid}'")
            seen.add(sid or "")
        if isinstance(setting.get("label"), str) and len(setting["label"]) > 70:
            errors.append(f"{where}: label > 70 chars for '{sid}'")
        if stype == "header" and len(label) > 70:
            errors.append(f"{where}: header content > 70 chars")
        if stype == "url" and "default" in setting and setting["default"] not in ("/collections", "/collections/all"):
            errors.append(f"{where}: url default '{setting['default']}' for '{sid}' (only /collections or /collections/all)")
        if stype in ("select", "radio"):
            values = [o.get("value") for o in setting.get("options", [])]
            if "default" in setting and setting["default"] not in values:
                errors.append(f"{where}: default '{setting['default']}' not in options for '{sid}'")
            for option in setting.get("options", []):
                if len(option.get("label", "")) > 70:
                    errors.append(f"{where}: option label > 70 chars for '{sid}'")
        if stype == "range":
            lo, hi, step = setting.get("min"), setting.get("max"), setting.get("step", 1)
            default = setting.get("default")
            if default is None or lo is None or hi is None:
                errors.append(f"{where}: range '{sid}' needs min, max and default")
            else:
                if not lo <= default <= hi:
                    errors.append(f"{where}: range default out of bounds for '{sid}'")
                if abs(((default - lo) / step) - round((default - lo) / step)) > 1e-6:
                    errors.append(f"{where}: range default not on a step for '{sid}'")
                if (hi - lo) / step > 101:
                    errors.append(f"{where}: range '{sid}' has more than 101 steps")
        if stype in ("text", "textarea", "richtext", "inline_richtext", "html", "liquid") and setting.get("default") == "":
            errors.append(f"{where}: empty string default for '{sid}' (omit it instead)")


def check_schema(path: str, text: str, errors: list[str]) -> dict | None:
    match = re.search(r"{%-?\s*schema\s*-?%}(.*?){%-?\s*endschema\s*-?%}", text, re.S)
    if not match:
        return None
    try:
        schema = json.loads(match.group(1))
    except json.JSONDecodeError as exc:
        errors.append(f"{path}: schema JSON error: {exc}")
        return None
    if len(schema.get("name", "")) > 25:
        errors.append(f"{path}: schema name > 25 chars")
    check_settings(f"{path} (section)", schema.get("settings", []), errors)
    block_types: set[str] = set()
    for block in schema.get("blocks", []):
        btype = block.get("type")
        if btype in block_types:
            errors.append(f"{path}: duplicate block type '{btype}'")
        block_types.add(btype)
        if btype != "@app" and len(block.get("name", "")) > 25:
            errors.append(f"{path}: block name > 25 chars ('{block.get('name')}')")
        check_settings(f"{path} (block {btype})", block.get("settings", []), errors)
    for preset in schema.get("presets", []):
        for block in preset.get("blocks", []) if isinstance(preset.get("blocks"), list) else []:
            if block.get("type") not in block_types and "@theme" not in block_types:
                errors.append(f"{path}: preset uses unknown block type '{block.get('type')}'")
    return schema


def main() -> int:
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    quiet = "--quiet" in sys.argv
    root = os.path.abspath(args[0] if args else os.path.dirname(os.path.abspath(__file__)))
    errors: list[str] = []
    warnings: list[str] = []
    counts = {"json": 0, "liquid": 0}

    snippets = {f[:-7] for f in os.listdir(os.path.join(root, "snippets"))} if os.path.isdir(os.path.join(root, "snippets")) else set()
    sections = {f[:-7] for f in os.listdir(os.path.join(root, "sections")) if f.endswith(".liquid")} if os.path.isdir(os.path.join(root, "sections")) else set()

    # section schemas, used to validate the settings / blocks referenced by templates and section groups
    section_schemas: dict[str, dict] = {}
    for name in sections:
        with open(os.path.join(root, "sections", name + ".liquid"), encoding="utf-8") as fh:
            match = re.search(r"{%-?\s*schema\s*-?%}(.*?){%-?\s*endschema\s*-?%}", fh.read(), re.S)
        if match:
            try:
                section_schemas[name] = json.loads(match.group(1))
            except json.JSONDecodeError:
                pass
    locale_path = os.path.join(root, "locales", "en.default.json")
    locale_en = None
    if os.path.exists(locale_path):
        with open(locale_path, encoding="utf-8") as fh:
            locale_en = json.load(fh)

    def locale_has(data: dict, key: str) -> bool:
        node = data
        for part in key.split("."):
            if not isinstance(node, dict) or part not in node:
                return False
            node = node[part]
        return True

    global_setting_ids: set[str] = set()
    schema_path = os.path.join(root, "config", "settings_schema.json")
    if os.path.exists(schema_path):
        with open(schema_path, encoding="utf-8") as fh:
            for group in json.load(fh):
                for setting in group.get("settings", []):
                    if setting.get("id"):
                        global_setting_ids.add(setting["id"])

    for dirpath, _, files in os.walk(root):
        rel_dir = os.path.relpath(dirpath, root).replace("\\", "/")
        top = rel_dir.split("/")[0]
        for name in files:
            path = os.path.join(dirpath, name)
            rel = os.path.relpath(path, root).replace("\\", "/")
            size = os.path.getsize(path)
            if top in ("sections", "snippets", "templates", "layout") and size > LIMIT:
                errors.append(f"{rel}: {size} bytes > 256 KB")
            if top == "assets" and size > 20 * 1024 * 1024:
                errors.append(f"{rel}: asset > 20 MB")
            if name.endswith(".json") and top in ("config", "locales", "templates", "sections"):
                counts["json"] += 1
                with open(path, encoding="utf-8") as fh:
                    raw = fh.read()
                # files exported from Shopify start with an "auto-generated" /* ... */ comment
                raw = re.sub(r"^\s*/\*[\s\S]*?\*/", "", raw)
                try:
                    data = json.loads(raw)
                except json.JSONDecodeError as exc:
                    errors.append(f"{rel}: JSON error: {exc}")
                    continue
                if raw.lstrip().startswith("/*"):
                    errors.append(f"{rel}: JSON file starts with a comment")
                if top != "locales" and re.search(r"{{|{%", raw):
                    errors.append(f"{rel}: Liquid ({{{{ or {{%) left inside a JSON file")
                if top in ("templates", "sections") and isinstance(data, dict) and "sections" in data:
                    for key, section in data["sections"].items():
                        stype = section.get("type", "")
                        if not stype.startswith("apps") and stype not in sections and not stype.startswith("shopify://"):
                            errors.append(f"{rel}: section '{key}' uses missing type '{stype}'")
                            continue
                        schema = section_schemas.get(stype)
                        if schema is None:
                            continue
                        ids = {s.get("id") for s in schema.get("settings", []) if s.get("id")}
                        for sid, value in (section.get("settings") or {}).items():
                            if sid not in ids:
                                errors.append(f"{rel}: section '{key}' ({stype}) sets unknown setting '{sid}'")
                            if value == "" :
                                warnings.append(f"{rel}: section '{key}' setting '{sid}' is an empty string")
                        block_defs = {b.get("type"): b for b in schema.get("blocks", [])}
                        for bkey, block in (section.get("blocks") or {}).items():
                            btype = block.get("type", "")
                            if btype.startswith("shopify://apps"):
                                if "@app" not in block_defs:
                                    errors.append(f"{rel}: app block '{bkey}' in '{key}' but {stype} has no @app block")
                                continue
                            if btype not in block_defs:
                                errors.append(f"{rel}: section '{key}' ({stype}) uses unknown block type '{btype}'")
                                continue
                            bids = {s.get("id") for s in block_defs[btype].get("settings", []) if s.get("id")}
                            for sid in (block.get("settings") or {}):
                                if sid not in bids:
                                    errors.append(f"{rel}: block '{bkey}' ({stype}/{btype}) sets unknown setting '{sid}'")
                        for bkey in section.get("block_order", []):
                            if bkey not in (section.get("blocks") or {}):
                                errors.append(f"{rel}: section '{key}' block_order lists unknown block '{bkey}'")
                    for key in data.get("order", []):
                        if key not in data["sections"]:
                            errors.append(f"{rel}: order lists unknown section '{key}'")
                if rel == "config/settings_data.json" and isinstance(data, dict):
                    current = data.get("current", {})
                    if isinstance(current, dict):
                        for sid in current:
                            if sid not in global_setting_ids and sid not in ("sections", "content_for_index", "blocks"):
                                errors.append(f"{rel}: unknown theme setting '{sid}'")
                if rel == "config/settings_schema.json":
                    for group in data:
                        check_settings(f"{rel} ({group.get('name')})", group.get("settings", []), errors)
            elif name.endswith(".liquid"):
                counts["liquid"] += 1
                with open(path, encoding="utf-8") as fh:
                    text = fh.read()
                check_balance(rel, text, errors)
                stripped = strip_raw(text)
                if "{{%" in stripped:
                    errors.append(f"{rel}: '{{{{%' found (a CSS brace glued to a Liquid tag is parsed as an output tag)")
                for tag in re.finditer(r"{%-?\s*render\s+'[^']+'(.*?)-?%}", stripped, re.S):
                    if "|" in tag.group(1):
                        errors.append(f"{rel}: filter used inside render arguments: {tag.group(0)[:80]}")
                for key in re.findall(r"'([a-z_]+(?:\.[a-z_0-9]+)+)'\s*\|\s*t\b", stripped):
                    if locale_en is not None and not locale_has(locale_en, key):
                        errors.append(f"{rel}: missing translation key '{key}' in locales/en.default.json")
                for asset in re.findall(r"'([\w.\-]+)'\s*\|\s*asset_url", stripped):
                    if not os.path.exists(os.path.join(root, "assets", asset)) and not os.path.exists(os.path.join(root, "assets", asset + ".liquid")):
                        errors.append(f"{rel}: asset_url references missing asset '{asset}'")
                if top == "sections":
                    schema = check_schema(rel, text, errors)
                    if schema:
                        body = re.split(r"{%-?\s*schema\s*-?%}", stripped)[0]
                        sids = {s.get("id") for s in schema.get("settings", [])}
                        bids = {s.get("id") for b in schema.get("blocks", []) for s in b.get("settings", [])}
                        for sid in sorted(set(re.findall(r"(?<![\w.])section\.settings\.(\w+)", body))):
                            if sid not in sids:
                                errors.append(f"{rel}: section.settings.{sid} is not declared in the schema")
                        for sid in sorted(set(re.findall(r"(?<![\w.])block\.settings\.(\w+)", body))):
                            if sid not in bids:
                                errors.append(f"{rel}: block.settings.{sid} is not declared by any block")
                for sid in sorted(set(re.findall(r"(?<![\w.])settings\.(\w+)", stripped))):
                    if global_setting_ids and sid not in global_setting_ids:
                        errors.append(f"{rel}: settings.{sid} is not declared in config/settings_schema.json")
                for target in RENDER_RE.findall(text):
                    if target not in snippets:
                        errors.append(f"{rel}: renders missing snippet '{target}'")
                for target in SECTION_RE.findall(text):
                    if target not in sections:
                        errors.append(f"{rel}: includes missing section '{target}'")
                if top == "snippets" and "{% schema" in text:
                    warnings.append(f"{rel}: schema inside a snippet is ignored")

    if not quiet or errors:
        print(f"Checked {counts['liquid']} Liquid and {counts['json']} JSON files in {root}")
    for warning in warnings:
        print("WARN ", warning)
    for error in errors:
        print("ERROR", error)
    if not errors:
        print("OK - no errors")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
