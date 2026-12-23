#!/usr/bin/env python3
"""Reusable i18n completeness and italicKeyword validator for new-normal-vegan.

Reads the canonical `Locale` union directly from `types/editorial.ts` and verifies:
  1. Zero missing or empty locale keys across:
     - data/dishes.json
     - data/stories.sample.json
     - public/frames/*_callouts.json
  2. Zero leftover deprecated `ko` keys or Hangul characters.
  3. Every `italicKeyword[loc]` is an exact substring (case-insensitive) of its
     corresponding `title[loc]` across data/dishes.json and data/ui-copy.ts.

Usage:
    python3 scripts/check_i18n.py
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
HANGUL_RE = re.compile(r"[\uac00-\ud7af\u1100-\u11ff\u3130-\u318f]")
DEPRECATED_KEYS = {"ko"}


def read_locales_from_ts() -> list[str]:
    editorial_ts = ROOT / "types" / "editorial.ts"
    text = editorial_ts.read_text(encoding="utf-8")
    m = re.search(r"export\s+type\s+Locale\s*=\s*([^;]+);", text)
    if not m:
        raise RuntimeError(f"Could not parse Locale union from {editorial_ts}")
    locales = re.findall(r"['\"]([a-zA-Z0-9_-]+)['\"]", m.group(1))
    if not locales:
        raise RuntimeError(f"Empty Locale union in {editorial_ts}")
    return locales


def check_localized_obj(
    obj: Any,
    locales: list[str],
    ctx: str,
    errors: list[str],
) -> None:
    if not isinstance(obj, dict):
        errors.append(f"[TYPE] {ctx}: expected localized object, got {type(obj).__name__}")
        return
    for dep in DEPRECATED_KEYS:
        if dep in obj:
            errors.append(f"[DEPRECATED] {ctx}: contains deprecated locale key '{dep}'")
    for loc in locales:
        val = obj.get(loc)
        if not isinstance(val, str) or not val.strip():
            errors.append(f"[MISSING] {ctx}.{loc}: missing or empty string")
        elif HANGUL_RE.search(val):
            errors.append(f"[HANGUL] {ctx}.{loc}: contains leftover Hangul characters: {val!r}")


def check_italic_pair(
    title: str,
    keyword: str,
    ctx: str,
    errors: list[str],
) -> None:
    if not keyword or not keyword.strip():
        return
    if keyword.lower() not in title.lower():
        errors.append(f"[ITALIC] {ctx}: italicKeyword {keyword!r} is NOT a substring of title {title!r}")


def check_dishes(path: Path, locales: list[str], errors: list[str]) -> int:
    dishes: list[dict[str, Any]] = json.loads(path.read_text(encoding="utf-8"))
    for dish in dishes:
        did = dish.get("id", "?")
        base = f"{path.name}#{did}"
        check_localized_obj(dish.get("title"), locales, f"{base}.title", errors)
        if dish.get("italicKeyword") is not None:
            check_localized_obj(dish["italicKeyword"], locales, f"{base}.italicKeyword", errors)
            for loc in locales:
                check_italic_pair(
                    str(dish.get("title", {}).get(loc, "")),
                    str(dish.get("italicKeyword", {}).get(loc, "")),
                    f"{base}[{loc}]",
                    errors,
                )
        if dish.get("culinaryNote") is not None:
            check_localized_obj(dish["culinaryNote"], locales, f"{base}.culinaryNote", errors)
        for i, ing in enumerate(dish.get("ingredients", [])):
            check_localized_obj(ing.get("name"), locales, f"{base}.ingredients[{i}].name", errors)
        for i, step in enumerate(dish.get("steps", [])):
            check_localized_obj(step, locales, f"{base}.steps[{i}]", errors)
    return len(dishes)


def check_stories(path: Path, locales: list[str], errors: list[str]) -> int:
    stories: list[dict[str, Any]] = json.loads(path.read_text(encoding="utf-8"))
    for story in stories:
        sid = story.get("id", "?")
        base = f"{path.name}#{sid}"
        check_localized_obj(story.get("title"), locales, f"{base}.title", errors)
        blocks = story.get("blocks", {})
        for block_key in ("context", "ingredientFocus", "dailyPractice"):
            check_localized_obj(blocks.get(block_key), locales, f"{base}.blocks.{block_key}", errors)
        media = story.get("media", {})
        if media.get("alt") is not None:
            check_localized_obj(media["alt"], locales, f"{base}.media.alt", errors)
    return len(stories)


def check_callouts(path: Path, locales: list[str], errors: list[str]) -> int:
    data: dict[str, Any] = json.loads(path.read_text(encoding="utf-8"))
    ingredients = data.get("ingredients", [])
    for ing in ingredients:
        iid = ing.get("id", "?")
        check_localized_obj(ing.get("labels"), locales, f"{path.name}#{iid}.labels", errors)
    return len(ingredients)


def check_ui_copy_italics(path: Path, locales: list[str], errors: list[str]) -> int:
    text = path.read_text(encoding="utf-8")
    if HANGUL_RE.search(text):
        errors.append(f"[HANGUL] {path.name}: contains leftover Hangul characters")

    pairs_checked = 0
    # Split rough locale blocks by top-level "  en: {", "  vi: {", "  zh: {"
    for loc in locales:
        pat = rf"(?m)^  {re.escape(loc)}: \{{"
        m = re.search(pat, text)
        if not m:
            errors.append(f"[MISSING] {path.name}: missing top-level locale block '{loc}: {{'")
            continue
        start = m.start()
        next_m = re.search(r"(?m)^  [a-z]{2}: \{", text[m.end() :])
        end = m.end() + next_m.start() if next_m else len(text)
        block = text[start:end]

        for t_key, k_key in (
            ("heroHeadline", "heroHeadlineItalic"),
            ("platingTitle", "platingTitleItalic"),
            ("storiesChapterHeadline", "storiesChapterHeadlineItalic"),
            ("finaleTitle", "finaleTitleItalic"),
        ):
            tm = re.search(rf"{t_key}:\s*'([^']+)'", block)
            km = re.search(rf"{k_key}:\s*'([^']+)'", block)
            if not tm or not km:
                errors.append(f"[MISSING] {path.name}[{loc}]: missing {t_key} or {k_key}")
            else:
                check_italic_pair(tm.group(1), km.group(1), f"{path.name}[{loc}].{t_key}", errors)
                pairs_checked += 1

        seasons_block_m = re.search(r"(?s)\n    seasons:\s*\{(.*?)\n    \},", block)
        seasons_scope = seasons_block_m.group(1) if seasons_block_m else ""
        for season in ("summer", "autumn", "winter"):
            sm = re.search(rf"(?s)\b{season}:\s*\{{(.*?)\n      \}},", seasons_scope)
            if not sm:
                errors.append(f"[MISSING] {path.name}[{loc}].seasons.{season}")
                continue
            sblock = sm.group(1)
            tm = re.search(r"title:\s*'([^']+)'", sblock)
            km = re.search(r"italicKeyword:\s*'([^']+)'", sblock)
            if not tm or not km:
                errors.append(f"[MISSING] {path.name}[{loc}].seasons.{season}: missing title or italicKeyword")
            else:
                check_italic_pair(tm.group(1), km.group(1), f"{path.name}[{loc}].seasons.{season}", errors)
                pairs_checked += 1

    return pairs_checked


def main() -> int:
    locales = read_locales_from_ts()
    print(f"Checking i18n completeness for locales: {locales}")
    errors: list[str] = []

    dish_count = check_dishes(ROOT / "data" / "dishes.json", locales, errors)
    story_count = check_stories(ROOT / "data" / "stories.sample.json", locales, errors)

    callout_files = sorted((ROOT / "public" / "frames").glob("*_callouts.json"))
    callout_count = 0
    for cf in callout_files:
        callout_count += check_callouts(cf, locales, errors)

    ui_pairs = check_ui_copy_italics(ROOT / "data" / "ui-copy.ts", locales, errors)

    missing_or_dep = sum(1 for e in errors if e.startswith(("[MISSING]", "[DEPRECATED]", "[TYPE]", "[HANGUL]")))
    italic_mismatches = sum(1 for e in errors if e.startswith("[ITALIC]"))

    print(
        f"Checked: {dish_count} dishes, {story_count} stories, "
        f"{callout_count} callout labels ({len(callout_files)} files), "
        f"{ui_pairs} UI_COPY italic pairs."
    )
    print(f"Missing/invalid keys: {missing_or_dep}")
    print(f"italicKeyword mismatches: {italic_mismatches}")

    if errors:
        print("\nErrors:")
        for err in errors[:50]:
            print(f"  - {err}")
        if len(errors) > 50:
            print(f"  ... and {len(errors) - 50} more.")
        return 1

    print("PASS: 0 missing keys, 0 italicKeyword mismatches, 0 Hangul leftovers.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
