#!/usr/bin/env python3
"""Optimize Winter assets, clean disconnected sparkle watermark, and build winter_manifest.json.

Strictly read-only with respect to Spring/Summer/Autumn manifests and source PNGs.
"""

from __future__ import annotations

import json
from collections import deque
from pathlib import Path
from typing import Dict, List, Tuple

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
WINTER_TABLE_SRC = ROOT / "public" / "images" / "winter table"
WINTER_TABLE_OUT = ROOT / "public" / "images" / "winter-table"
MULLED_WINE_REF = ROOT / "public" / "images" / "mulled-wine.png"
FRAMES_DIR = ROOT / "public" / "frames"
OUTPUT_MANIFEST = FRAMES_DIR / "winter_manifest.json"
QA_DIR = ROOT / "assets" / "out" / "qa_sheets"

TABLE_TARGET_SIZE = (1920, 1080)  # Exact 16:9 preserving all normalized (u, v) coordinates
MAX_WEBP_BYTES = 300 * 1024

LAYER_MAP = [
    ("0-winter_empty_table.png", "0-empty-table.webp"),
    ("1-coarse-woven linen cloth.png", "1-linen-cloth.webp"),
    ("2-red-wine-bottle.png", "2-red-wine-bottle.webp"),
    ("3-fruit.png", "3-fruit.webp"),
    ("4-spices.png", "4-spices.webp"),
    ("5-wine glass.png", "5-wine-glass.webp"),
]

SEQUENCE_NAMES = (
    "wine_pouring_pot",
    "ingredients_dropping_wine",
    "cooking_pot_turntable",
)


def list_webp_frames(seq_dir: Path) -> List[Path]:
    return sorted(p for p in seq_dir.iterdir() if p.is_file() and p.suffix.lower() == ".webp")


def optimize_winter_table() -> List[Dict]:
    """Convert all 6 winter table PNG layers to 1920x1080 RGBA WebP (< 300 KB each)."""
    WINTER_TABLE_OUT.mkdir(parents=True, exist_ok=True)
    results: List[Dict] = []

    for src_name, dst_name in LAYER_MAP:
        src_path = WINTER_TABLE_SRC / src_name
        dst_path = WINTER_TABLE_OUT / dst_name
        if not src_path.is_file():
            raise FileNotFoundError(f"Missing source layer: {src_path}")

        im = Image.open(src_path).convert("RGBA")
        if im.size != TABLE_TARGET_SIZE:
            im = im.resize(TABLE_TARGET_SIZE, Image.Resampling.LANCZOS)

        # Adaptive quality search to stay strictly under 300 KB while preserving crisp edges.
        chosen_q = 82
        for q in (88, 84, 80, 76, 72, 68, 62, 56, 50):
            im.save(dst_path, "WEBP", quality=q, method=6, alpha_quality=90)
            chosen_q = q
            if dst_path.stat().st_size <= MAX_WEBP_BYTES:
                break

        size_bytes = dst_path.stat().st_size
        results.append({
            "source": src_name,
            "output": f"/images/winter-table/{dst_name}",
            "size_kb": round(size_bytes / 1024, 1),
            "quality": chosen_q,
            "width": TABLE_TARGET_SIZE[0],
            "height": TABLE_TARGET_SIZE[1],
        })

    return results


def clean_disconnected_sparkle(seq_name: str) -> int:
    """Remove disconnected 4-point sparkle watermark islands in the bottom-right ROI.

    Only touches small disconnected alpha components strictly inside/overlapping the
    lower-right watermark zone (x >= 740, y >= 1300, area < 5000 px) that are NOT
    connected to the pot body.
    """
    seq_dir = FRAMES_DIR / seq_name
    files = list_webp_frames(seq_dir)
    cleaned_count = 0

    for p in files:
        im = Image.open(p).convert("RGBA")
        arr = np.array(im)
        a = arr[:, :, 3]
        h, w = a.shape

        # Fast check: ROI x in [740..w], y in [1300..h]
        roi_x0, roi_y0 = 740, 1300
        roi = a[roi_y0:h, roi_x0:w]
        if (roi > 10).sum() == 0:
            continue

        # Run BFS connected components on binary mask (alpha > 8) over a slightly larger window
        # so we can tell with 100% certainty whether an island connects to the main pot.
        win_x0, win_y0 = 600, 1150
        mask = (a[win_y0:h, win_x0:w] > 8)
        mh, mw = mask.shape
        visited = np.zeros((mh, mw), dtype=bool)
        removed_any = False

        for y in range(roi_y0 - win_y0, mh):
            for x in range(roi_x0 - win_x0, mw):
                if not mask[y, x] or visited[y, x]:
                    continue
                # BFS
                q = deque([(y, x)])
                visited[y, x] = True
                pixels = [(y, x)]
                touches_window_edge = False
                min_x, max_x = x, x
                min_y, max_y = y, y

                while q:
                    cy, cx = q.popleft()
                    if cy == 0 or cx == 0:
                        touches_window_edge = True
                    if cx < min_x:
                        min_x = cx
                    if cx > max_x:
                        max_x = cx
                    if cy < min_y:
                        min_y = cy
                    if cy > max_y:
                        max_y = cy
                    for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                        ny, nx = cy + dy, cx + dx
                        if 0 <= ny < mh and 0 <= nx < mw and mask[ny, nx] and not visited[ny, nx]:
                            visited[ny, nx] = True
                            q.append((ny, nx))

                area = len(pixels)
                gx0 = win_x0 + min_x
                gy0 = win_y0 + min_y
                # Remove only disconnected small islands in bottom-right sparkle zone
                if (not touches_window_edge) and area < 5000 and gx0 >= 735 and gy0 >= 1310:
                    for py, px in pixels:
                        gy, gx = win_y0 + py, win_x0 + px
                        arr[gy, gx, 3] = 0
                        # Zero slightly dilated anti-aliased fringe (alpha <= 8)
                        for dy in range(-2, 3):
                            for dx in range(-2, 3):
                                ny, nx = gy + dy, gx + dx
                                if 0 <= ny < h and 0 <= nx < w and arr[ny, nx, 3] <= 12:
                                    arr[ny, nx, 3] = 0
                    removed_any = True

        if removed_any:
            Image.fromarray(arr, mode="RGBA").save(p, "WEBP", quality=88, method=6, alpha_quality=95)
            cleaned_count += 1

    return cleaned_count


def measure_pot_frame(path: Path, alpha_thresh: int = 180) -> Dict[str, float]:
    """Measure pot base (u_bot, u_mid, v_bot), solid body width ratio, and top crown v."""
    arr = np.array(Image.open(path).convert("RGBA"))
    h, w, _ = arr.shape
    a = arr[:, :, 3]

    row_counts = (a > alpha_thresh).sum(axis=1)
    valid_rows = np.where((row_counts >= 50) & (np.arange(h) < int(h * 0.985)))[0]
    bot_y = int(valid_rows[-1]) if valid_rows.size else int(h * 0.85)

    xs_bot = np.where(a[max(0, bot_y - 4) : bot_y + 1, :] > alpha_thresh)[1]
    u_bot = float(xs_bot.mean() / w) if xs_bot.size else 0.5
    v_bot = float(bot_y / h)

    # Solid pot body width in lower ~200px (excludes handles higher up / floating ingredients)
    body_band = a[max(0, bot_y - 180) : max(1, bot_y - 25), :]
    col_counts = (body_band > alpha_thresh).sum(axis=0)
    valid_cols = np.where(col_counts >= 20)[0]
    if valid_cols.size:
        x_min, x_max = int(valid_cols[0]), int(valid_cols[-1])
        body_w_ratio = float((x_max - x_min) / w)
        u_mid = float(((x_min + x_max) * 0.5) / w)
    else:
        body_w_ratio = 0.45
        u_mid = 0.5

    # Full width near rim/handles (for handle awareness)
    top_rows = np.where((a[4 : int(h * 0.85), :] > 50).sum(axis=1) >= 12)[0]
    top_v = float((int(top_rows[0]) + 4) / h) if top_rows.size else 0.0

    # Measure pot rim top v (approximate top of solid metal vessel, ignoring steam)
    solid_rows = np.where((a > 200).sum(axis=1) >= int(w * 0.30))[0]
    rim_v = float(solid_rows[0] / h) if solid_rows.size else 0.55

    return {
        "u_bot": round(u_bot, 4),
        "u_mid": round(u_mid, 4),
        "v_bot": round(v_bot, 4),
        "body_w_ratio": round(body_w_ratio, 4),
        "top_v": round(top_v, 4),
        "rim_v": round(rim_v, 4),
    }


def measure_linen_target() -> Dict[str, float]:
    """Compare stacked 6 layers against mulled-wine.png to locate exact pot footprint."""
    ref = np.array(Image.open(MULLED_WINE_REF).convert("RGBA")).astype(np.float32)
    h, w, _ = ref.shape

    comp = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    for src_name, _ in LAYER_MAP:
        layer = Image.open(WINTER_TABLE_SRC / src_name).convert("RGBA")
        comp = Image.alpha_composite(comp, layer)
    comp_arr = np.array(comp).astype(np.float32)

    diff = np.abs(ref[:, :, :3] - comp_arr[:, :, :3]).mean(axis=2)
    # Pot area window based on visual inspection of mulled-wine.png
    yy, xx = np.indices((h, w))
    pot_roi = (
        (diff > 28)
        & (yy > int(h * 0.31))
        & (yy < int(h * 0.635))
        & (xx > int(w * 0.33))
        & (xx < int(w * 0.59))
    )
    # Lower cylindrical body (excludes handles sticking out left/right and steam above)
    body_roi = pot_roi & (yy > int(h * 0.45)) & (yy < int(h * 0.625))
    # Count rows with strong pot signature
    row_counts = pot_roi.sum(axis=1)
    valid_rows = np.where(row_counts >= 140)[0]
    bot_y = int(valid_rows[-1]) if valid_rows.size else int(h * 0.618)

    bys, bxs = np.where(body_roi)
    col_counts = body_roi.sum(axis=0)
    valid_cols = np.where(col_counts >= 40)[0]
    x_min = int(valid_cols[0])
    x_max = int(valid_cols[-1])

    # Also measure 1-linen-cloth bbox
    cloth = np.array(Image.open(WINTER_TABLE_SRC / "1-coarse-woven linen cloth.png").convert("RGBA"))[:, :, 3]
    cys, cxs = np.where(cloth > 30)

    return {
        "pot_u_min": round(x_min / w, 4),
        "pot_u_max": round(x_max / w, 4),
        "pot_u_center": round(((x_min + x_max) * 0.5) / w, 4),
        "pot_v_bottom": round(bot_y / h, 4),
        "pot_body_width_ratio": round((x_max - x_min) / w, 4),
        "cloth_u_min": round(int(cxs.min()) / w, 4),
        "cloth_u_max": round(int(cxs.max()) / w, 4),
        "cloth_v_min": round(int(cys.min()) / h, 4),
        "cloth_v_max": round(int(cys.max()) / h, 4),
    }


def save_qa_composite(out_path: Path) -> None:
    """Save side-by-side comparison of stacked optimized WebPs vs mulled-wine.png."""
    QA_DIR.mkdir(parents=True, exist_ok=True)
    comp = Image.new("RGBA", TABLE_TARGET_SIZE, (4, 10, 7, 255))
    for _, dst_name in LAYER_MAP:
        layer = Image.open(WINTER_TABLE_OUT / dst_name).convert("RGBA")
        comp = Image.alpha_composite(comp, layer)
    draw = ImageDraw.Draw(comp)
    target = measure_linen_target()
    w, h = TABLE_TARGET_SIZE
    cx = int(target["pot_u_center"] * w)
    by = int(target["pot_v_bottom"] * h)
    half_w = int(target["pot_body_width_ratio"] * w * 0.5)
    draw.line([(cx - half_w, by), (cx + half_w, by)], fill=(104, 163, 87, 255), width=4)
    draw.ellipse([(cx - 8, by - 8), (cx + 8, by + 8)], fill=(255, 220, 80, 255))
    comp.convert("RGB").save(out_path, quality=88)


def main() -> None:
    print("=== 1. Optimizing winter-table PNG -> 1920x1080 RGBA WebP ===")
    table_info = optimize_winter_table()
    for item in table_info:
        print(f"  {item['output']}: {item['size_kb']} KB (q={item['quality']})")

    print("\n=== 2. Cleaning disconnected bottom-right sparkle watermark ===")
    for seq in ("cooking_pot_turntable", "wine_pouring_pot"):
        count = clean_disconnected_sparkle(seq)
        print(f"  {seq}: cleaned {count} frames")

    print("\n=== 3. Building winter_manifest.json & measuring calibration ===")
    sequences: Dict[str, Dict] = {}
    total_bytes = 0
    calibration: Dict[str, Dict] = {}

    for name in SEQUENCE_NAMES:
        seq_dir = FRAMES_DIR / name
        files = list_webp_frames(seq_dir)
        if not files:
            raise RuntimeError(f"No .webp frames found in {seq_dir}")
        with Image.open(files[0]) as im:
            width, height = im.size
        seq_bytes = sum(p.stat().st_size for p in files)
        total_bytes += seq_bytes

        sequences[name] = {
            "source_dir": f"/frames/{name}",
            "width": width,
            "height": height,
            "frame_count": len(files),
            "total_bytes": seq_bytes,
            "total_size_mb": round(seq_bytes / (1024 * 1024), 2),
            "frames": [p.name for p in files],
        }

        measurements = [measure_pot_frame(f) for f in files]
        calibration[name] = {
            "first": measurements[0],
            "q1": measurements[len(measurements) // 4],
            "mid": measurements[len(measurements) // 2],
            "q3": measurements[(3 * len(measurements)) // 4],
            "last": measurements[-1],
            "median_body_w_ratio": round(float(np.median([m["body_w_ratio"] for m in measurements])), 4),
            "min_top_v": round(min(m["top_v"] for m in measurements), 4),
        }

    manifest = {
        "version": 1,
        "season": "winter",
        "total_frames": sum(s["frame_count"] for s in sequences.values()),
        "total_bytes": total_bytes,
        "total_size_mb": round(total_bytes / (1024 * 1024), 2),
        "table_layers": [item["output"] for item in table_info],
        "sequences": sequences,
    }
    OUTPUT_MANIFEST.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    save_qa_composite(QA_DIR / "qa_winter_table_target.png")

    linen_target = measure_linen_target()
    print(f"\nWrote {OUTPUT_MANIFEST} ({manifest['total_frames']} frames, {manifest['total_size_mb']} MB)")
    print("\nLinen cloth target (from mulled-wine.png vs 6-layer stack):")
    print(f"  {json.dumps(linen_target)}")
    print("\nSequence calibration summary:")
    for name, c in calibration.items():
        print(f"  {name}:")
        print(f"    first={c['first']}")
        print(f"    mid  ={c['mid']}")
        print(f"    last ={c['last']}")
        print(f"    median_body_w_ratio={c['median_body_w_ratio']}, min_top_v={c['min_top_v']}")


if __name__ == "__main__":
    main()
