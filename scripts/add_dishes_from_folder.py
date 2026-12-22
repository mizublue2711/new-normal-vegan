#!/usr/bin/env python3
"""
Closed-loop reusable dish importer & cover manager for new-normal-vegan.

Usage examples:
  # Import all subfolders in a season directory and auto-sync counts:
  npm run dishes:add -- --dir "public/images/spring list" --season spring

  # Import a single dish folder with an explicit hero/cover photo:
  npm run dishes:add -- --dir "public/images/spring list" --season spring \\
    --only "Phở Việt Nam" --cover 17942030513551455.jpg --metadata data/spring-import-meta.json

  # Promote a different existing angle as the primary cover of an existing dish:
  python3 scripts/add_dishes_from_folder.py --set-cover-id 123 --cover-file 18025163449855025
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import re
import sys
import unicodedata
from pathlib import Path
from typing import Any

try:
    from PIL import Image, ImageOps
except ImportError as exc:
    raise SystemExit("Pillow is required: pip install pillow") from exc

VALID_SEASONS = {"spring", "summer", "autumn", "winter"}
VALID_CATEGORIES = {"bowls", "noodles", "platters", "sweets"}
VALID_PLATING = {"overhead", "low_angle"}
IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp"}
ANGLE_TYPES = ["overhead", "angle_45", "macro", "angle_45", "macro", "overhead"]

SEASON_DEFAULT_DATES = {
    "spring": "2026-04-15",
    "summer": "2026-07-15",
    "autumn": "2026-10-15",
    "winter": "2026-12-15",
}


def norm_key(text: str) -> str:
    """Unicode-normalized, trimmed, lowercased key (handles macOS NFD & trailing spaces)."""
    return unicodedata.normalize("NFC", text).strip().lower()


def slugify(text: str) -> str:
    norm = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode("ascii")
    norm = norm.lower().strip()
    norm = re.sub(r"[^a-z0-9]+", "-", norm)
    return norm.strip("-") or "dish"


def title_case(folder_name: str) -> str:
    words = re.split(r"[\s_-]+", folder_name.strip())
    minor = {"with", "and", "of", "in", "on", "to", "for", "a", "an", "the"}
    out = []
    for idx, word in enumerate(words):
        if not word:
            continue
        lw = word.lower()
        if idx > 0 and lw in minor:
            out.append(lw)
        else:
            out.append(lw.capitalize())
    return " ".join(out)


def infer_category(slug: str) -> str:
    if any(k in slug for k in ("noodle", "spaghetti", "udon", "soba", "pho", "ramen", "vermicelli", "pasta", "bun")):
        return "noodles"
    if any(k in slug for k in ("cake", "sweet", "tart", "pudding", "dessert", "matcha")):
        return "sweets"
    if any(k in slug for k in ("platter", "trio", "banquet", "board", "toast", "tartine")):
        return "platters"
    return "bowls"


def convert_to_webp(src: Path, dst: Path, max_width: int, quality: int) -> tuple[int, int, int]:
    dst.parent.mkdir(parents=True, exist_ok=True)
    with Image.open(src) as img:
        img = ImageOps.exif_transpose(img)
        if img.mode not in ("RGB", "RGBA"):
            img = img.convert("RGB")
        w, h = img.size
        longest = max(w, h)
        if longest > max_width:
            scale = max_width / float(longest)
            new_size = (max(1, round(w * scale)), max(1, round(h * scale)))
            img = img.resize(new_size, Image.Resampling.LANCZOS)
        img.save(dst, format="WEBP", quality=quality, method=6)
        return img.size[0], img.size[1], dst.stat().st_size


def build_default_dish(
    folder_name: str,
    slug: str,
    dish_id: str,
    order_index: int,
    season: str,
    captured_date: str,
    angles: list[dict[str, Any]],
    override: dict[str, Any] | None = None,
) -> dict[str, Any]:
    ov = override or {}
    readable = title_case(folder_name)
    category = ov.get("category") or infer_category(slug)
    if category not in VALID_CATEGORIES:
        category = "bowls"

    plating = ov.get("platingType") or "overhead"
    if plating not in VALID_PLATING:
        plating = "overhead"

    title = ov.get("title") or {
        "en": readable,
        "vi": readable,
        "ko": readable,
    }
    italic_keyword = ov.get("italicKeyword")
    telemetry = ov.get("telemetry") or {
        "kcal": 320,
        "prepMinutes": 15,
        "cookMinutes": 15,
        "tempCelsius": 22 if category in ("bowls", "platters") else 78,
        "tags": [season, category, "botanical", "plant-based"],
    }
    culinary_note = ov.get("culinaryNote") or {
        "en": f"Seasonal {season} plant-based study highlighting {readable.lower()} plated in quiet natural shadow.",
        "vi": f"Món thuần chay theo mùa {season} tôn vinh {readable.lower()} trên nền tối tĩnh lặng.",
        "ko": f"고요한 어둠 위에 담아낸 제철 {season} 식물성 연구, {readable}.",
    }
    ingredients = ov.get("ingredients") or [
        {
            "name": title,
            "baseQty": 1,
            "unit": "portion",
        }
    ]
    steps = ov.get("steps") or [
        {
            "en": f"Prepare and wash all fresh seasonal ingredients for {readable}.",
            "vi": f"Sơ chế và rửa sạch các nguyên liệu tươi theo mùa cho món {readable}.",
            "ko": f"{readable}에 들어갈 제철 재료를 손질하고 씻어 준비합니다.",
        },
        {
            "en": "Compose gently on matte dark stoneware and serve immediately.",
            "vi": "Bày nhẹ nhàng lên gốm tối mờ và thưởng thức ngay.",
            "ko": "무광 흑유 그릇에 단정히 담아 바로 냅니다.",
        },
    ]

    record: dict[str, Any] = {
        "id": dish_id,
        "slug": slug,
        "orderIndex": order_index,
        "capturedDate": ov.get("capturedDate") or captured_date,
        "season": season,
        "category": category,
        "platingType": plating,
        "title": title,
        "telemetry": telemetry,
        "angles": angles,
        "culinaryNote": culinary_note,
        "ingredients": ingredients,
        "steps": steps,
    }
    if italic_keyword:
        record["italicKeyword"] = italic_keyword
    return record


def validate_record(record: dict[str, Any]) -> None:
    required = [
        "id",
        "slug",
        "orderIndex",
        "capturedDate",
        "category",
        "title",
        "telemetry",
        "angles",
        "ingredients",
        "steps",
    ]
    for key in required:
        if key not in record:
            raise ValueError(f"Missing required field '{key}' on dish {record.get('id')}")
    if not re.fullmatch(r"[0-9]{3,4}", record["id"]):
        raise ValueError(f"Invalid id format: {record['id']}")
    if record.get("season") not in VALID_SEASONS:
        raise ValueError(f"Invalid season: {record.get('season')}")
    if record["category"] not in VALID_CATEGORIES:
        raise ValueError(f"Invalid category: {record['category']}")
    for loc in ("en", "vi", "ko"):
        if not record["title"].get(loc):
            raise ValueError(f"Missing title.{loc} on dish {record['id']}")
    if not (1 <= len(record["angles"]) <= 10):
        raise ValueError(f"Dish {record['id']} must have 1..10 angles")


def sync_project_counts(dishes: list[dict[str, Any]]) -> None:
    """Syncs total dish & photo counts into STATE.json, tokens, and UI_COPY."""
    total_dishes = len(dishes)
    total_photos = sum(len(d.get("angles", [])) for d in dishes)

    by_cat: dict[str, int] = {"bowls": 0, "noodles": 0, "platters": 0, "sweets": 0}
    photos_by_cat: dict[str, int] = {"bowls": 0, "noodles": 0, "platters": 0, "sweets": 0}
    for d in dishes:
        cat = d.get("category", "bowls")
        if cat in by_cat:
            by_cat[cat] += 1
            photos_by_cat[cat] += len(d.get("angles", []))

    # 1. theme/botanical-noir.tokens.ts
    tokens_path = Path("theme/botanical-noir.tokens.ts")
    if tokens_path.is_file():
        txt = tokens_path.read_text(encoding="utf-8")
        new_txt = re.sub(r"(corridorTotal:\s*)\d+", rf"\g<1>{total_dishes}", txt)
        if new_txt != txt:
            tokens_path.write_text(new_txt, encoding="utf-8")
            print(f"  [SYNC] Updated corridorTotal -> {total_dishes} in {tokens_path}")

    # 2. data/ui-copy.ts
    copy_path = Path("data/ui-copy.ts")
    if copy_path.is_file():
        txt = copy_path.read_text(encoding="utf-8")
        new_txt = re.sub(r"(ARCHIVE PRELUDE // )\d+( STUDIES AHEAD)", rf"\g<1>{total_dishes}\g<2>", txt)
        new_txt = re.sub(r"(opens into )\d+( plant-based studies)", rf"\g<1>{total_dishes}\g<2>", new_txt)
        new_txt = re.sub(r"(ARCHIVE INDEX // )\d+( PLANT-BASED STUDIES)", rf"\g<1>{total_dishes}\g<2>", new_txt)
        new_txt = re.sub(r"(KHÚC DẠO ĐẦU // )\d+( NGHIÊN CỨU PHÍA TRƯỚC)", rf"\g<1>{total_dishes}\g<2>", new_txt)
        new_txt = re.sub(r"(hành lang )\d+( nghiên cứu ẩm thực thực vật)", rf"\g<1>{total_dishes}\g<2>", new_txt)
        new_txt = re.sub(r"(MỤC LỤC // )\d+( NGHIÊN CỨU THỰC VẬT)", rf"\g<1>{total_dishes}\g<2>", new_txt)
        new_txt = re.sub(r"(아카이브 프렐류드 // )\d+(개 연구 대기 중)", rf"\g<1>{total_dishes}\g<2>", new_txt)
        new_txt = re.sub(r"(김이 )\d+(개 식물성 미식 아카이브로)", rf"\g<1>{total_dishes}\g<2>", new_txt)
        new_txt = re.sub(r"(아카이브 인덱스 // )\d+(개 식물성 연구)", rf"\g<1>{total_dishes}\g<2>", new_txt)
        if new_txt != txt:
            copy_path.write_text(new_txt, encoding="utf-8")
            print(f"  [SYNC] Updated archive totals -> {total_dishes} in {copy_path}")

    # 3. STATE.json
    state_path = Path("STATE.json")
    if state_path.is_file():
        state = json.loads(state_path.read_text(encoding="utf-8"))
        media = state.setdefault("media_and_r2", {})
        media["dishes_count"] = total_dishes
        media["dishes_photos_count"] = total_photos
        media["dishes_by_category"] = by_cat
        media["photos_by_category"] = photos_by_cat
        state_path.write_text(json.dumps(state, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"  [SYNC] Updated STATE.json ({total_dishes} dishes / {total_photos} photos)")


def set_cover_on_existing_dish(
    dishes_path: Path, dish_id: str, cover_file: str, dry_run: bool
) -> int:
    dishes: list[dict[str, Any]] = json.loads(dishes_path.read_text(encoding="utf-8"))
    target = next((d for d in dishes if d.get("id") == dish_id), None)
    if not target:
        print(f"ERROR: dish id '{dish_id}' not found in {dishes_path}", file=sys.stderr)
        return 1

    angles: list[dict[str, Any]] = target.get("angles", [])
    needle = cover_file.strip().lower()
    idx = next(
        (
            i
            for i, a in enumerate(angles)
            if needle in str(a.get("fileCode", "")).lower()
            or needle in str(a.get("posterUrl", "")).lower()
        ),
        -1,
    )
    if idx == -1:
        print(
            f"ERROR: cover '{cover_file}' not found on dish #{dish_id} angles: "
            f"{[a.get('posterUrl') for a in angles]}",
            file=sys.stderr,
        )
        return 1

    chosen = angles.pop(idx)
    chosen["type"] = "overhead"
    reordered = [chosen] + angles
    for new_idx, angle in enumerate(reordered, start=1):
        angle["angleIndex"] = new_idx
    target["angles"] = reordered

    print(
        f"Promoted '{chosen.get('posterUrl')}' (fileCode={chosen.get('fileCode')}) "
        f"to angleIndex=1 on dish #{dish_id} '{target['title']['en']}'."
    )
    if not dry_run:
        dishes_path.write_text(json.dumps(dishes, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return 0


def find_metadata_override(metadata_map: dict[str, dict[str, Any]], folder_name: str, slug: str) -> dict[str, Any] | None:
    if folder_name in metadata_map:
        return metadata_map[folder_name]
    if slug in metadata_map:
        return metadata_map[slug]
    target_norm = norm_key(folder_name)
    for k, v in metadata_map.items():
        if norm_key(k) == target_norm:
            return v
    return None


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Convert dish photo folders to WebP, merge schema-valid entries into data/dishes.json, and optionally sync counts."
    )
    parser.add_argument("--dir", default=None, help="Input directory containing one subfolder per dish")
    parser.add_argument("--season", default=None, choices=sorted(VALID_SEASONS), help="Explicit season tag")
    parser.add_argument("--only", action="append", default=None, help="Only import matching subfolder name(s) (NFC/trim safe)")
    parser.add_argument("--cover", default=None, help="Filename (or stem) to promote as angle_01.webp cover photo")
    parser.add_argument("--metadata", default=None, help="Optional JSON file with localized metadata overrides")
    parser.add_argument("--dishes-json", default="data/dishes.json", help="Path to dishes.json")
    parser.add_argument("--out-dir", default="public/images/dishes", help="Output root for optimized WebPs")
    parser.add_argument("--max-width", type=int, default=1440, help="Max edge size for converted WebPs")
    parser.add_argument("--quality", type=int, default=84, help="WebP encoding quality (1-100)")
    parser.add_argument("--date", default=None, help="capturedDate override (YYYY-MM-DD)")
    parser.add_argument("--sync-counts", action="store_true", help="Auto-update dish/photo totals in STATE.json, tokens, and ui-copy.ts")
    parser.add_argument("--set-cover-id", default=None, help="Existing dish ID whose cover angle should be promoted")
    parser.add_argument("--cover-file", default=None, help="Substring matching fileCode or posterUrl for --set-cover-id")
    parser.add_argument("--dry-run", action="store_true", help="Print planned changes without writing files")
    args = parser.parse_args()

    dishes_path = Path(args.dishes_json)

    # Utility mode: swap cover image on an existing dish
    if args.set_cover_id:
        if not args.cover_file:
            print("ERROR: --cover-file is required with --set-cover-id", file=sys.stderr)
            return 1
        return set_cover_on_existing_dish(dishes_path, args.set_cover_id, args.cover_file, args.dry_run)

    if not args.dir or not args.season:
        print("ERROR: --dir and --season are required (unless using --set-cover-id)", file=sys.stderr)
        return 1

    src_root = Path(args.dir)
    if not src_root.is_dir():
        print(f"ERROR: directory not found: {src_root}", file=sys.stderr)
        return 1

    out_root = Path(args.out_dir)

    metadata_map: dict[str, dict[str, Any]] = {}
    if args.metadata:
        meta_path = Path(args.metadata)
        if not meta_path.is_file():
            print(f"ERROR: metadata file not found: {meta_path}", file=sys.stderr)
            return 1
        metadata_map = json.loads(meta_path.read_text(encoding="utf-8"))

    dishes: list[dict[str, Any]] = json.loads(dishes_path.read_text(encoding="utf-8"))
    existing_slugs = {d["slug"] for d in dishes}
    max_id = max((int(d["id"]) for d in dishes if str(d["id"]).isdigit()), default=0)
    max_order = max((int(d["orderIndex"]) for d in dishes), default=0)

    captured_date = args.date or SEASON_DEFAULT_DATES.get(args.season, dt.date.today().isoformat())
    subfolders = sorted(
        p for p in src_root.iterdir() if p.is_dir() and not p.name.startswith(".")
    )

    if args.only:
        allowed = {norm_key(x) for x in args.only}
        subfolders = [p for p in subfolders if norm_key(p.name) in allowed or slugify(p.name) in allowed]

    if not subfolders:
        print(f"No matching dish subfolders found in {src_root}")
        return 0

    added: list[dict[str, Any]] = []
    skipped: list[str] = []

    for folder in subfolders:
        slug = slugify(folder.name)
        if slug in existing_slugs:
            skipped.append(f"{folder.name} (slug '{slug}' already exists)")
            continue

        images = sorted(
            p for p in folder.iterdir() if p.is_file() and p.suffix.lower() in IMAGE_EXTS
        )
        if not images:
            skipped.append(f"{folder.name} (no supported images found)")
            continue

        # Move explicit --cover photo to index 0 so it becomes angle_01.webp
        if args.cover:
            cover_needle = norm_key(args.cover)
            cover_idx = next(
                (
                    i
                    for i, img in enumerate(images)
                    if norm_key(img.name) == cover_needle
                    or norm_key(img.stem) == cover_needle
                    or cover_needle in norm_key(img.name)
                ),
                -1,
            )
            if cover_idx != -1:
                images.insert(0, images.pop(cover_idx))
                print(f"  [COVER] Promoted {images[0].name} to angle_01.webp")
            else:
                print(f"  [WARN] Cover '{args.cover}' not found in '{folder.name}', keeping alphabetical order.")

        # Respect schema maxItems: 10
        images = images[:10]
        max_id += 1
        max_order += 1
        dish_id = f"{max_id:03d}"

        override = find_metadata_override(metadata_map, folder.name, slug)
        angles: list[dict[str, Any]] = []
        total_kb = 0.0

        for idx, img_path in enumerate(images, start=1):
            webp_name = f"angle_{idx:02d}.webp"
            dst_path = out_root / slug / webp_name
            public_url = f"/images/dishes/{slug}/{webp_name}"
            if not args.dry_run:
                w, h, size_bytes = convert_to_webp(img_path, dst_path, args.max_width, args.quality)
                total_kb += size_bytes / 1024.0
                print(f"  [{dish_id}] {img_path.name} -> {public_url} ({w}x{h}, {size_bytes/1024:.1f} KB)")
            else:
                print(f"  [DRY] [{dish_id}] {img_path.name} -> {public_url}")

            angles.append(
                {
                    "angleIndex": idx,
                    "type": ANGLE_TYPES[(idx - 1) % len(ANGLE_TYPES)],
                    "posterUrl": public_url,
                    "fileCode": img_path.stem,
                }
            )

        record = build_default_dish(
            folder_name=folder.name,
            slug=slug,
            dish_id=dish_id,
            order_index=max_order,
            season=args.season,
            captured_date=captured_date,
            angles=angles,
            override=override,
        )
        validate_record(record)
        added.append(record)
        existing_slugs.add(slug)
        print(f"  -> Prepared #{dish_id} '{record['title']['en']}' ({args.season}, {len(angles)} angles, {total_kb:.1f} KB total)")

    if not args.dry_run and added:
        dishes.extend(added)
        dishes_path.write_text(
            json.dumps(dishes, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )
        print(f"\nMerged {len(added)} new dish(es) into {dishes_path} (total: {len(dishes)}).")
        if args.sync_counts:
            sync_project_counts(dishes)
    elif args.dry_run:
        print(f"\n[DRY RUN] Would add {len(added)} dish(es).")
    else:
        print("\nNo new dishes added.")

    if skipped:
        print("Skipped:")
        for item in skipped:
            print(f"  - {item}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
