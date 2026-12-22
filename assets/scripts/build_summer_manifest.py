#!/usr/bin/env python3
"""Build public/frames/summer_manifest.json and measure exact Pillow calibration anchors.

Strictly read-only with respect to public/frames/frames_manifest.json.
Scans:
  - public/frames/mossy_rock_island/
  - public/frames/vegan_bowl_turntable/
  - public/frames/ingredients_dropping/
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Dict, List, Tuple

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
FRAMES_DIR = ROOT / "public" / "frames"
OUTPUT_MANIFEST = FRAMES_DIR / "summer_manifest.json"
QA_DIR = ROOT / "assets" / "out" / "qa_sheets"

SEQUENCE_NAMES = (
    "mossy_rock_island",
    "vegan_bowl_turntable",
    "ingredients_dropping",
)


def list_webp_frames(seq_dir: Path) -> List[Path]:
    return sorted(p for p in seq_dir.iterdir() if p.is_file() and p.suffix.lower() == ".webp")


def measure_clean_bowl_frame(path: Path, alpha_thresh: int = 180) -> Dict[str, float]:
    """Measure bottom-center (u, v), bowl width ratio, and highest visible ingredient v."""
    arr = np.array(Image.open(path).convert("RGBA"))
    h, w, _ = arr.shape
    a = arr[:, :, 3]

    # Ignore 2px border noise at top/bottom.
    row_counts = (a > alpha_thresh).sum(axis=1)
    valid_rows = np.where((row_counts >= 50) & (np.arange(h) < int(h * 0.96)))[0]
    bot_y = int(valid_rows[-1]) if valid_rows.size else int(h * 0.9)

    xs_bot = np.where(a[max(0, bot_y - 4) : bot_y + 1, :] > alpha_thresh)[1]
    u_bot = float(xs_bot.mean() / w) if xs_bot.size else 0.5
    v_bot = float(bot_y / h)

    # Measure solid bowl body width across lower 260px above bottom (excludes stray leaves).
    band = a[max(0, bot_y - 260) : bot_y + 1, :]
    col_counts = (band > alpha_thresh).sum(axis=0)
    valid_cols = np.where(col_counts >= 25)[0]
    if valid_cols.size:
        x_min, x_max = int(valid_cols[0]), int(valid_cols[-1])
        bowl_w_ratio = float((x_max - x_min) / w)
        u_mid = float(((x_min + x_max) * 0.5) / w)
    else:
        bowl_w_ratio = 0.70
        u_mid = 0.5

    # Measure topmost visible ingredient (ignore 2px top border artifact).
    top_band = a[4 : int(h * 0.65), :]
    top_rows = np.where((top_band > 50).sum(axis=1) >= 12)[0]
    top_v = float((int(top_rows[0]) + 4) / h) if top_rows.size else 0.0

    return {
        "u_bot": round(u_bot, 4),
        "v_bot": round(v_bot, 4),
        "u_mid": round(u_mid, 4),
        "bowl_w_ratio": round(bowl_w_ratio, 4),
        "top_v": round(top_v, 4),
    }


def save_island_grid_qa(island_first: Path, out_path: Path) -> None:
    """Save a labeled UV grid overlay on mossy_rock_island/frame_0001.webp to visually verify arch center."""
    QA_DIR.mkdir(parents=True, exist_ok=True)
    fg = Image.open(island_first).convert("RGBA")
    w, h = fg.size
    bg = Image.new("RGBA", (w, h), (10, 18, 14, 255))
    comp = Image.alpha_composite(bg, fg)
    draw = ImageDraw.Draw(comp)

    for i in range(1, 20):
        u = i * 0.05
        x = int(u * w)
        color = (255, 220, 80, 180) if i % 2 == 0 else (120, 180, 140, 100)
        draw.line([(x, 0), (x, h)], fill=color, width=1)
        if i % 2 == 0:
            draw.text((x + 2, 16), f"{u:.1f}", fill=(255, 230, 100, 255))

    for i in range(1, 20):
        v = i * 0.05
        y = int(v * h)
        color = (255, 220, 80, 180) if i % 2 == 0 else (120, 180, 140, 100)
        draw.line([(0, y), (w, y)], fill=color, width=1)
        if i % 2 == 0:
            draw.text((12, y + 2), f"{v:.1f}", fill=(255, 230, 100, 255))

    # Draw candidate arch box for visual reference
    comp.convert("RGB").save(out_path, quality=92)


def build_manifest() -> Tuple[Dict, Dict]:
    sequences: Dict[str, Dict] = {}
    total_bytes = 0
    calibration: Dict[str, Dict] = {}

    for name in SEQUENCE_NAMES:
        seq_dir = FRAMES_DIR / name
        if not seq_dir.is_dir():
            raise FileNotFoundError(f"Missing frame directory: {seq_dir}")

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

        if name in ("vegan_bowl_turntable", "ingredients_dropping"):
            v_bots = []
            u_mids = []
            w_ratios = []
            top_vs = []
            for idx, f in enumerate(files):
                m = measure_clean_bowl_frame(f)
                v_bots.append(m["v_bot"])
                u_mids.append(m["u_mid"])
                w_ratios.append(m["bowl_w_ratio"])
                top_vs.append(m["top_v"])
            calibration[name] = {
                "first": measure_clean_bowl_frame(files[0]),
                "mid": measure_clean_bowl_frame(files[len(files) // 2]),
                "last": measure_clean_bowl_frame(files[-1]),
                "min_top_v": round(min(top_vs), 4),
                "median_bowl_w_ratio": round(float(np.median(w_ratios)), 4),
                "median_u_mid": round(float(np.median(u_mids)), 4),
                "v_bots": v_bots,
                "u_mids": u_mids,
            }

    manifest = {
        "version": 1,
        "season": "summer",
        "total_frames": sum(s["frame_count"] for s in sequences.values()),
        "total_bytes": total_bytes,
        "total_size_mb": round(total_bytes / (1024 * 1024), 2),
        "sequences": sequences,
    }

    OUTPUT_MANIFEST.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    save_island_grid_qa(
        FRAMES_DIR / "mossy_rock_island" / "frame_0001.webp",
        QA_DIR / "qa_summer_island_grid.png",
    )
    return manifest, calibration


if __name__ == "__main__":
    manifest, cal = build_manifest()
    print(f"Wrote {OUTPUT_MANIFEST} ({manifest['total_frames']} frames, {manifest['total_size_mb']} MB)")
    for seq_name, info in manifest["sequences"].items():
        print(f"  {seq_name}: {info['frame_count']} frames, {info['width']}x{info['height']}, {info['total_size_mb']} MB")
    print("\nCalibration summary:")
    for name, c in cal.items():
        print(f"  {name}:")
        print(f"    first={c['first']}")
        print(f"    mid  ={c['mid']}")
        print(f"    last ={c['last']}")
        print(f"    min_top_v={c['min_top_v']}, median_u_mid={c['median_u_mid']}, median_bowl_w_ratio={c['median_bowl_w_ratio']}")
        print(f"    v_bots[0..5]={c['v_bots'][:6]}")
        print(f"    v_bots[30..45]={c['v_bots'][30:46]}")
        print(f"    v_bots[-6:]={c['v_bots'][-6:]}")
