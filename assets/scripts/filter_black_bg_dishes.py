#!/usr/bin/env python3
"""
Black-Background Photo Curation Script for new-normal-vegan.

Inspects every dish angle photo in data/dishes.json (prefers local files in
_r2_staging/ if present, otherwise downloads from posterUrl with bounded
concurrency and caches in /tmp/nnv_black_bg_cache).

Classifies each photo as `black_bg_clean` vs `wood_or_dim_bg` using:
  1. Corner & outer-border luminance (Rec. 709 Y)
  2. Warm wood hue / chroma bias (R-B, chroma, warm-brown pixel fraction)
  3. Corner texture / edge energy (Sobel gradient magnitude)
  4. Subject-to-background contrast

Outputs:
  - data/black_bg_audit.json (detailed audit & category counts)
  - assets/out/qa_sheets/qa_black_bg_filter.png (visual QA contact sheet)
  - Overwrites data/dishes.json in place ONLY when --apply is passed
    (safe default supports iterative threshold tuning before overwriting).

Note: Does NOT delete anything on Cloudflare R2.
"""

from __future__ import annotations

import argparse
import concurrent.futures
import hashlib
import io
import json
import math
import os
import sys
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image, ImageDraw, ImageFont

REPO_ROOT = Path(__file__).resolve().parents[2]
DISHES_PATH = REPO_ROOT / "data" / "dishes.json"
AUDIT_PATH = REPO_ROOT / "data" / "black_bg_audit.json"
QA_SHEET_PATH = REPO_ROOT / "assets" / "out" / "qa_sheets" / "qa_black_bg_filter.png"
STAGING_DIR = REPO_ROOT / "_r2_staging"
CACHE_DIR = Path("/tmp/nnv_black_bg_cache")

# Tunable classification thresholds (0-255 luminance/chroma space)
DEFAULT_THRESHOLDS = {
    "max_corner_luma_median": 26.0,
    "max_corner_luma_p75": 42.0,
    "min_corner_dark_frac": 0.72,       # fraction of corner pixels with Y < 40
    "max_border_luma_median": 40.0,
    "max_corner_chroma_mean": 22.0,
    "max_corner_warm_frac": 0.14,       # warm wood/brown pixel fraction in corners
    "max_border_warm_frac": 0.22,
    "max_corner_edge_mean": 34.0,       # Sobel magnitude (wood grain / table texture)
    "min_contrast_delta": 35.0,         # center p90 luma - corner median luma
}


def load_source_dishes(input_path: Path) -> list[dict[str, Any]]:
    with input_path.open("r", encoding="utf-8") as f:
        return json.load(f)


def resolve_local_staging_path(poster_url: str) -> Path | None:
    if not STAGING_DIR.exists():
        return None
    parsed = urllib.parse.urlparse(poster_url)
    rel = parsed.path.lstrip("/")
    candidate = STAGING_DIR / rel
    if candidate.is_file():
        return candidate
    return None


def cache_path_for_url(poster_url: str) -> Path:
    digest = hashlib.sha1(poster_url.encode("utf-8")).hexdigest()[:16]
    ext = Path(urllib.parse.urlparse(poster_url).path).suffix or ".webp"
    return CACHE_DIR / f"{digest}{ext}"


def fetch_image(poster_url: str, timeout: float = 20.0) -> tuple[bytes | None, str]:
    local = resolve_local_staging_path(poster_url)
    if local is not None:
        return local.read_bytes(), f"local:{local}"

    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    cpath = cache_path_for_url(poster_url)
    if cpath.is_file() and cpath.stat().st_size > 0:
        return cpath.read_bytes(), "cache"

    req = urllib.request.Request(
        poster_url,
        headers={
            "User-Agent": "nnv-black-bg-auditor/1.0 (+local-qa)",
            "Accept": "image/webp,image/*,*/*;q=0.8",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            data = resp.read()
        if data:
            cpath.write_bytes(data)
            return data, "remote"
        return None, "empty"
    except Exception as exc:  # noqa: BLE001
        return None, f"error:{exc}"


def sobel_magnitude(gray: np.ndarray) -> np.ndarray:
    gx = (
        -1.0 * gray[:-2, :-2] + 1.0 * gray[:-2, 2:]
        - 2.0 * gray[1:-1, :-2] + 2.0 * gray[1:-1, 2:]
        - 1.0 * gray[2:, :-2] + 1.0 * gray[2:, 2:]
    )
    gy = (
        -1.0 * gray[:-2, :-2] - 2.0 * gray[:-2, 1:-1] - 1.0 * gray[:-2, 2:]
        + 1.0 * gray[2:, :-2] + 2.0 * gray[2:, 1:-1] + 1.0 * gray[2:, 2:]
    )
    return np.hypot(gx, gy)


def analyze_image(img_bytes: bytes, thresholds: dict[str, float]) -> dict[str, Any]:
    with Image.open(io.BytesIO(img_bytes)) as raw:
        rgb_img = raw.convert("RGB")
        orig_w, orig_h = rgb_img.size
        sample = rgb_img.resize((256, 256), Image.Resampling.BILINEAR)

    arr = np.asarray(sample, dtype=np.float32)
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    luma = 0.2126 * r + 0.7152 * g + 0.0722 * b
    chroma = np.max(arr, axis=2) - np.min(arr, axis=2)

    # Warm wood/table pixel mask: moderately bright or clearly warm orange-brown
    warm_mask = (
        (r > g + 4.0)
        & (g >= b - 2.0)
        & ((r - b) > 16.0)
        & (luma > 24.0)
    )

    h, w = luma.shape
    ch = max(1, int(h * 0.14))
    cw = max(1, int(w * 0.14))

    corner_slices = [
        (slice(0, ch), slice(0, cw)),
        (slice(0, ch), slice(w - cw, w)),
        (slice(h - ch, h), slice(0, cw)),
        (slice(h - ch, h), slice(w - cw, w)),
    ]

    corner_luma = np.concatenate([luma[rs, cs].ravel() for rs, cs in corner_slices])
    corner_chroma = np.concatenate([chroma[rs, cs].ravel() for rs, cs in corner_slices])
    corner_warm = np.concatenate([warm_mask[rs, cs].ravel() for rs, cs in corner_slices])

    # Outer 10% border ring
    bh = max(1, int(h * 0.10))
    bw = max(1, int(w * 0.10))
    border_mask = np.zeros((h, w), dtype=bool)
    border_mask[:bh, :] = True
    border_mask[h - bh :, :] = True
    border_mask[:, :bw] = True
    border_mask[:, w - bw :] = True

    border_luma = luma[border_mask]
    border_warm = warm_mask[border_mask]

    # Sobel edge energy in corners (padded 1px inward)
    edges = sobel_magnitude(luma)
    eh, ew = edges.shape
    ech = max(1, int(eh * 0.14))
    ecw = max(1, int(ew * 0.14))
    corner_edges = np.concatenate([
        edges[:ech, :ecw].ravel(),
        edges[:ech, ew - ecw :].ravel(),
        edges[eh - ech :, :ecw].ravel(),
        edges[eh - ech :, ew - ecw :].ravel(),
    ])

    # Center 50% subject region
    y0, y1 = int(h * 0.25), int(h * 0.75)
    x0, x1 = int(w * 0.25), int(w * 0.75)
    center_luma = luma[y0:y1, x0:x1]

    metrics = {
        "orig_w": orig_w,
        "orig_h": orig_h,
        "corner_luma_median": round(float(np.median(corner_luma)), 2),
        "corner_luma_p75": round(float(np.percentile(corner_luma, 75)), 2),
        "corner_dark_frac": round(float(np.mean(corner_luma < 40.0)), 4),
        "border_luma_median": round(float(np.median(border_luma)), 2),
        "corner_chroma_mean": round(float(np.mean(corner_chroma)), 2),
        "corner_warm_frac": round(float(np.mean(corner_warm)), 4),
        "border_warm_frac": round(float(np.mean(border_warm)), 4),
        "corner_edge_mean": round(float(np.mean(corner_edges)), 2),
        "center_luma_p90": round(float(np.percentile(center_luma, 90)), 2),
    }
    metrics["contrast_delta"] = round(
        metrics["center_luma_p90"] - metrics["corner_luma_median"], 2
    )

    reasons: list[str] = []
    if metrics["corner_luma_median"] > thresholds["max_corner_luma_median"]:
        reasons.append(f"corner_luma_median>{thresholds['max_corner_luma_median']:.0f}")
    if metrics["corner_luma_p75"] > thresholds["max_corner_luma_p75"]:
        reasons.append(f"corner_luma_p75>{thresholds['max_corner_luma_p75']:.0f}")
    if metrics["corner_dark_frac"] < thresholds["min_corner_dark_frac"]:
        reasons.append(f"corner_dark_frac<{thresholds['min_corner_dark_frac']:.2f}")
    if metrics["border_luma_median"] > thresholds["max_border_luma_median"]:
        reasons.append(f"border_luma_median>{thresholds['max_border_luma_median']:.0f}")
    if metrics["corner_chroma_mean"] > thresholds["max_corner_chroma_mean"]:
        reasons.append(f"corner_chroma_mean>{thresholds['max_corner_chroma_mean']:.0f}")
    if metrics["corner_warm_frac"] > thresholds["max_corner_warm_frac"]:
        reasons.append(f"corner_warm_frac>{thresholds['max_corner_warm_frac']:.2f}")
    if metrics["border_warm_frac"] > thresholds["max_border_warm_frac"]:
        reasons.append(f"border_warm_frac>{thresholds['max_border_warm_frac']:.2f}")
    if metrics["corner_edge_mean"] > thresholds["max_corner_edge_mean"]:
        reasons.append(f"corner_edge_mean>{thresholds['max_corner_edge_mean']:.0f}")
    if metrics["contrast_delta"] < thresholds["min_contrast_delta"]:
        reasons.append(f"contrast_delta<{thresholds['min_contrast_delta']:.0f}")

    # Cleanliness score (higher = cleaner dark studio black background)
    score = (
        (60.0 - metrics["corner_luma_median"]) * 1.4
        + (metrics["corner_dark_frac"] - 0.5) * 40.0
        - metrics["corner_warm_frac"] * 120.0
        - metrics["corner_chroma_mean"] * 1.2
        - metrics["corner_edge_mean"] * 0.8
    )

    label = "black_bg_clean" if len(reasons) == 0 else "wood_or_dim_bg"
    return {
        "label": label,
        "score": round(float(score), 2),
        "reasons": reasons,
        "metrics": metrics,
    }


def make_qa_contact_sheet(
    angle_records: list[dict[str, Any]],
    out_path: Path,
    cols: int = 6,
    rows_per_group: int = 4,
) -> None:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    kept = [r for r in angle_records if r["label"] == "black_bg_clean" and r.get("cache_bytes")]
    excluded = [r for r in angle_records if r["label"] == "wood_or_dim_bg" and r.get("cache_bytes")]

    # Sort kept so we show a spread: cleanest + borderline kept
    kept_sorted = sorted(kept, key=lambda r: r["score"], reverse=True)
    n_show = cols * rows_per_group
    if len(kept_sorted) > n_show:
        half = n_show // 2
        kept_pick = kept_sorted[:half] + kept_sorted[-half:]
    else:
        kept_pick = kept_sorted

    # Sort excluded so dish #001 appears first if excluded, plus borderline excluded + clear wood/dim
    excl_sorted = sorted(excluded, key=lambda r: r["score"], reverse=True)
    pinned_001 = [r for r in excl_sorted if r["dishId"] == "001"]
    rest_excl = [r for r in excl_sorted if r["dishId"] != "001"]
    if len(rest_excl) > n_show - len(pinned_001):
        budget = n_show - len(pinned_001)
        half = budget // 2
        excl_pick = pinned_001 + rest_excl[:half] + rest_excl[-(budget - half) :]
    else:
        excl_pick = pinned_001 + rest_excl

    thumb_w, thumb_h = 200, 150
    pad = 12
    label_h = 38
    section_h = 44
    header_h = 68

    cell_w = thumb_w + pad
    cell_h = thumb_h + label_h + pad

    sheet_w = pad + cols * cell_w
    k_rows = max(1, math.ceil(len(kept_pick) / cols))
    e_rows = max(1, math.ceil(len(excl_pick) / cols))
    sheet_h = header_h + section_h + k_rows * cell_h + section_h + e_rows * cell_h + pad

    canvas = Image.new("RGB", (sheet_w, sheet_h), (4, 10, 7))
    draw = ImageDraw.Draw(canvas)
    try:
        font = ImageFont.truetype("/System/Library/Fonts/Menlo.ttc", 11)
        font_title = ImageFont.truetype("/System/Library/Fonts/Menlo.ttc", 16)
    except Exception:  # noqa: BLE001
        font = ImageFont.load_default()
        font_title = font

    total_angles = len(angle_records)
    draw.text(
        (pad, 16),
        f"BLACK-BG PHOTO CURATION QA SHEET   |   TOTAL: {total_angles}   |   KEPT: {len(kept)}   |   EXCLUDED: {len(excluded)}",
        fill=(242, 239, 233),
        font=font_title,
    )
    draw.text(
        (pad, 40),
        "Top section shows cleanest + borderline KEPT (green). Bottom section shows #001 + borderline + clear EXCLUDED (red).",
        fill=(140, 150, 142),
        font=font,
    )

    def draw_group(title: str, items: list[dict[str, Any]], start_y: int, accent: tuple[int, int, int]) -> int:
        draw.rectangle([pad, start_y, sheet_w - pad, start_y + 28], fill=(14, 19, 16), outline=accent)
        draw.text((pad + 10, start_y + 8), title, fill=accent, font=font)
        y_base = start_y + section_h

        for idx, rec in enumerate(items):
            r_idx = idx // cols
            c_idx = idx % cols
            x = pad + c_idx * cell_w
            y = y_base + r_idx * cell_h

            try:
                with Image.open(io.BytesIO(rec["cache_bytes"])) as im:
                    im = im.convert("RGB")
                    im.thumbnail((thumb_w, thumb_h), Image.Resampling.BILINEAR)
                    bg = Image.new("RGB", (thumb_w, thumb_h), (8, 11, 9))
                    ox = (thumb_w - im.width) // 2
                    oy = (thumb_h - im.height) // 2
                    bg.paste(im, (ox, oy))
                    canvas.paste(bg, (x, y))
            except Exception:  # noqa: BLE001
                draw.rectangle([x, y, x + thumb_w, y + thumb_h], fill=(28, 36, 31))

            draw.rectangle([x, y, x + thumb_w, y + thumb_h], outline=accent, width=1)
            m = rec["metrics"]
            line1 = f"#{rec['dishId']} {rec.get('fileCode', '')} [{rec['category'][:3]}]"
            line2 = f"Y:{m['corner_luma_median']:.0f} D:{m['corner_dark_frac']:.2f} W:{m['corner_warm_frac']:.2f} E:{m['corner_edge_mean']:.0f}"
            draw.text((x + 2, y + thumb_h + 4), line1, fill=(242, 239, 233), font=font)
            draw.text((x + 2, y + thumb_h + 19), line2, fill=(140, 150, 142), font=font)

        return y_base + max(1, math.ceil(len(items) / cols)) * cell_h

    next_y = draw_group(
        f"KEPT: black_bg_clean  (showing {len(kept_pick)} of {len(kept)}: top half cleanest, bottom half borderline)",
        kept_pick,
        header_h,
        (104, 163, 87),
    )
    draw_group(
        f"EXCLUDED: wood_or_dim_bg  (showing {len(excl_pick)} of {len(excluded)}: #001 + borderline + clear non-black-bg)",
        excl_pick,
        next_y + 4,
        (214, 96, 84),
    )

    canvas.save(out_path, format="PNG", optimize=True)


def main() -> int:
    parser = argparse.ArgumentParser(description="Filter dishes.json to clean studio Black-BG photos.")
    parser.add_argument("--input", type=Path, default=DISHES_PATH, help="Source dishes.json path")
    parser.add_argument("--apply", action="store_true", help="Overwrite data/dishes.json in place with filtered result")
    parser.add_argument("--workers", type=int, default=12, help="Max concurrent R2 fetches")
    parser.add_argument("--max-corner-luma", type=float, default=DEFAULT_THRESHOLDS["max_corner_luma_median"])
    parser.add_argument("--max-corner-p75", type=float, default=DEFAULT_THRESHOLDS["max_corner_luma_p75"])
    parser.add_argument("--min-dark-frac", type=float, default=DEFAULT_THRESHOLDS["min_corner_dark_frac"])
    parser.add_argument("--max-border-luma", type=float, default=DEFAULT_THRESHOLDS["max_border_luma_median"])
    parser.add_argument("--max-chroma", type=float, default=DEFAULT_THRESHOLDS["max_corner_chroma_mean"])
    parser.add_argument("--max-corner-warm", type=float, default=DEFAULT_THRESHOLDS["max_corner_warm_frac"])
    parser.add_argument("--max-border-warm", type=float, default=DEFAULT_THRESHOLDS["max_border_warm_frac"])
    parser.add_argument("--max-edge", type=float, default=DEFAULT_THRESHOLDS["max_corner_edge_mean"])
    parser.add_argument("--min-contrast", type=float, default=DEFAULT_THRESHOLDS["min_contrast_delta"])
    args = parser.parse_args()

    thresholds = {
        "max_corner_luma_median": args.max_corner_luma,
        "max_corner_luma_p75": args.max_corner_p75,
        "min_corner_dark_frac": args.min_dark_frac,
        "max_border_luma_median": args.max_border_luma,
        "max_corner_chroma_mean": args.max_chroma,
        "max_corner_warm_frac": args.max_corner_warm,
        "max_border_warm_frac": args.max_border_warm,
        "max_corner_edge_mean": args.max_edge,
        "min_contrast_delta": args.min_contrast,
    }

    dishes = load_source_dishes(args.input)
    tasks: list[tuple[dict[str, Any], dict[str, Any]]] = []
    for dish in dishes:
        for angle in dish.get("angles", []):
            tasks.append((dish, angle))

    print(f"Inspecting {len(dishes)} dishes / {len(tasks)} angle images (workers={args.workers})...")

    def worker(item: tuple[dict[str, Any], dict[str, Any]]) -> dict[str, Any]:
        dish, angle = item
        url = angle.get("posterUrl", "")
        raw_bytes, source = fetch_image(url)
        if not raw_bytes:
            return {
                "dishId": dish["id"],
                "category": dish["category"],
                "angleIndex": angle.get("angleIndex"),
                "fileCode": angle.get("fileCode", ""),
                "posterUrl": url,
                "source": source,
                "label": "wood_or_dim_bg",
                "score": -999.0,
                "reasons": [f"fetch_failed:{source}"],
                "metrics": {
                    "corner_luma_median": 999,
                    "corner_dark_frac": 0,
                    "corner_warm_frac": 1,
                    "corner_edge_mean": 999,
                },
                "cache_bytes": None,
            }
        result = analyze_image(raw_bytes, thresholds)
        return {
            "dishId": dish["id"],
            "category": dish["category"],
            "angleIndex": angle.get("angleIndex"),
            "fileCode": angle.get("fileCode", ""),
            "posterUrl": url,
            "source": source,
            "label": result["label"],
            "score": result["score"],
            "reasons": result["reasons"],
            "metrics": result["metrics"],
            "cache_bytes": raw_bytes,
        }

    records: list[dict[str, Any]] = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=max(1, args.workers)) as pool:
        for rec in pool.map(worker, tasks):
            records.append(rec)

    # Map results back to dishes
    by_dish_url: dict[tuple[str, str], dict[str, Any]] = {
        (r["dishId"], r["posterUrl"]): r for r in records
    }

    filtered_dishes: list[dict[str, Any]] = []
    dish_audit: list[dict[str, Any]] = []

    cats_before = {"bowls": 0, "noodles": 0, "platters": 0, "sweets": 0}
    cats_after = {"bowls": 0, "noodles": 0, "platters": 0, "sweets": 0}
    photos_before_by_cat = {"bowls": 0, "noodles": 0, "platters": 0, "sweets": 0}
    photos_after_by_cat = {"bowls": 0, "noodles": 0, "platters": 0, "sweets": 0}

    for dish in dishes:
        cat = dish["category"]
        cats_before[cat] = cats_before.get(cat, 0) + 1
        photos_before_by_cat[cat] = photos_before_by_cat.get(cat, 0) + len(dish.get("angles", []))

        kept_angles: list[dict[str, Any]] = []
        angle_summaries: list[dict[str, Any]] = []

        for angle in dish.get("angles", []):
            rec = by_dish_url[(dish["id"], angle.get("posterUrl", ""))]
            angle_summaries.append({
                "angleIndex": rec["angleIndex"],
                "fileCode": rec["fileCode"],
                "posterUrl": rec["posterUrl"],
                "label": rec["label"],
                "score": rec["score"],
                "reasons": rec["reasons"],
                "metrics": rec["metrics"],
            })
            if rec["label"] == "black_bg_clean":
                kept_angles.append(dict(angle))

        kept_flag = len(kept_angles) > 0
        if kept_flag:
            cats_after[cat] = cats_after.get(cat, 0) + 1
            photos_after_by_cat[cat] = photos_after_by_cat.get(cat, 0) + len(kept_angles)
            new_dish = dict(dish)
            new_dish["orderIndex"] = len(filtered_dishes) + 1
            reindexed_angles = []
            for idx, ang in enumerate(kept_angles, start=1):
                ang_copy = dict(ang)
                ang_copy["angleIndex"] = idx
                reindexed_angles.append(ang_copy)
            new_dish["angles"] = reindexed_angles
            filtered_dishes.append(new_dish)

        dish_audit.append({
            "id": dish["id"],
            "slug": dish["slug"],
            "category": cat,
            "kept": kept_flag,
            "anglesBefore": len(dish.get("angles", [])),
            "anglesAfter": len(kept_angles),
            "angles": angle_summaries,
        })

    total_photos_before = sum(photos_before_by_cat.values())
    total_photos_after = sum(photos_after_by_cat.values())
    fetch_errors = sum(1 for r in records if any(x.startswith("fetch_failed:") for x in r["reasons"]))

    summary = {
        "thresholds": thresholds,
        "fetch_errors": fetch_errors,
        "before": {
            "dishes": len(dishes),
            "photos": total_photos_before,
            "dishes_by_category": cats_before,
            "photos_by_category": photos_before_by_cat,
        },
        "after": {
            "dishes": len(filtered_dishes),
            "photos": total_photos_after,
            "dishes_by_category": cats_after,
            "photos_by_category": photos_after_by_cat,
        },
        "excluded": {
            "dishes": len(dishes) - len(filtered_dishes),
            "photos": total_photos_before - total_photos_after,
        },
        "dish_001_status": next((d for d in dish_audit if d["id"] == "001"), None),
        "dish_014_status": next((d for d in dish_audit if d["id"] == "014"), None),
    }

    AUDIT_PATH.parent.mkdir(parents=True, exist_ok=True)
    with AUDIT_PATH.open("w", encoding="utf-8") as f:
        json.dump({"summary": summary, "dishes": dish_audit}, f, indent=2, ensure_ascii=False)

    make_qa_contact_sheet(records, QA_SHEET_PATH)

    if args.apply:
        with DISHES_PATH.open("w", encoding="utf-8") as f:
            json.dump(filtered_dishes, f, indent=2, ensure_ascii=False)
            f.write("\n")
        print(f"OVERWROTE {DISHES_PATH} with {len(filtered_dishes)} dishes / {total_photos_after} photos.")
    else:
        print("DRY RUN (no overwrite of data/dishes.json; pass --apply to overwrite).")

    print(json.dumps(summary, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
