#!/usr/bin/env python3
"""Generate public/frames/summer_callouts.json for vegan_bowl_turntable (63 frames).

Matches the exact schema of public/frames/udon_callouts.json:
  { width, height, frameCount, sequence, format, ingredients, tracks }
where each track entry is [u, v, visibility] normalized to [0..1].
"""

from __future__ import annotations

import json
import math
from pathlib import Path
from typing import Dict, List, Tuple

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
TURNTABLE_DIR = ROOT / "public" / "frames" / "vegan_bowl_turntable"
OUTPUT_JSON = ROOT / "public" / "frames" / "summer_callouts.json"
QA_PATH = ROOT / "assets" / "out" / "qa_sheets" / "qa_summer_callouts_check.png"

INGREDIENTS = [
    {
        "id": "tortilla",
        "labels": {
            "en": "Crispy Tortilla",
            "vi": "Bánh tortilla giòn",
            "ko": "바삭한 토르티야",
        },
        "color": "#68A357",
    },
    {
        "id": "lime",
        "labels": {
            "en": "Fresh Lime Wedge",
            "vi": "Chanh tươi",
            "ko": "신선한 라임",
        },
        "color": "#68A357",
    },
    {
        "id": "mango",
        "labels": {
            "en": "Golden Mango",
            "vi": "Xoài vàng",
            "ko": "황금 망고",
        },
        "color": "#68A357",
    },
    {
        "id": "tomato",
        "labels": {
            "en": "Cherry Tomatoes",
            "vi": "Cà chua bi",
            "ko": "방울토마토",
        },
        "color": "#68A357",
    },
    {
        "id": "hummus",
        "labels": {
            "en": "Creamy Hummus",
            "vi": "Hummus mịn",
            "ko": "크리미 후무스",
        },
        "color": "#68A357",
    },
    {
        "id": "kale",
        "labels": {
            "en": "Purple & Green Kale",
            "vi": "Cải xoăn tím & xanh",
            "ko": "보라·초록 케일",
        },
        "color": "#68A357",
    },
]


def measure_band_anchor(
    arr: np.ndarray,
    v_min: float,
    v_max: float,
    side: str,
    default_u: float,
    default_v: float,
) -> Tuple[float, float, float]:
    """Find weighted centroid / edge anchor inside a normalized vertical band."""
    h, w, _ = arr.shape
    y0 = max(0, int(v_min * h))
    y1 = min(h, int(v_max * h))
    band = arr[y0:y1, :, :]
    mask = band[:, :, 3] > 160
    ys, xs = np.where(mask)
    if xs.size < 40:
        return (default_u, default_v, 0.35)

    us = xs / w
    vs = (ys + y0) / h

    if side == "right":
        sel = us >= np.quantile(us, 0.72)
    elif side == "left":
        sel = us <= np.quantile(us, 0.28)
    else:
        sel = np.ones_like(us, dtype=bool)

    if sel.sum() < 20:
        sel = np.ones_like(us, dtype=bool)

    u_anchor = float(np.median(us[sel]))
    v_anchor = float(np.median(vs[sel]))
    vis = min(1.0, max(0.55, float(xs.size) / (w * (y1 - y0) * 0.28)))
    return (round(u_anchor, 4), round(v_anchor, 4), round(vis, 3))


def smooth_track(raw: List[Tuple[float, float, float]], alpha: float = 0.28) -> List[List[float]]:
    """Bidirectional exponential smoothing for silky-steady anchor motion."""
    if not raw:
        return []
    fwd = [list(raw[0])]
    for i in range(1, len(raw)):
        prev = fwd[-1]
        cur = raw[i]
        fwd.append([
            prev[0] + alpha * (cur[0] - prev[0]),
            prev[1] + alpha * (cur[1] - prev[1]),
            prev[2] + alpha * (cur[2] - prev[2]),
        ])
    bwd = [list(fwd[-1])]
    for i in range(len(fwd) - 2, -1, -1):
        prev = bwd[-1]
        cur = fwd[i]
        bwd.append([
            prev[0] + alpha * (cur[0] - prev[0]),
            prev[1] + alpha * (cur[1] - prev[1]),
            prev[2] + alpha * (cur[2] - prev[2]),
        ])
    bwd.reverse()
    return [[round(p[0], 4), round(p[1], 4), round(p[2], 3)] for p in bwd]


def main() -> None:
    files = sorted(TURNTABLE_DIR.glob("*.webp"))
    if not files:
        raise FileNotFoundError(f"No WebP frames in {TURNTABLE_DIR}")

    with Image.open(files[0]) as im0:
        width, height = im0.size

    frame_count = len(files)
    raw_tracks: Dict[str, List[Tuple[float, float, float]]] = {ing["id"]: [] for ing in INGREDIENTS}

    # Vertical drift in vegan_bowl_turntable: f01 -> f63 shifts upward by -0.072 in v.
    for i, f in enumerate(files):
        arr = np.array(Image.open(f).convert("RGBA"))
        drift = -0.072 * (i / max(1, frame_count - 1))
        t = i / max(1, frame_count - 1)
        # Alternate subtle front-facing visibility weights smoothly during 360° orbit
        raw_tracks["tortilla"].append(
            measure_band_anchor(arr, 0.06 + drift, 0.21 + drift, "right", 0.68, 0.14 + drift)
        )
        lime_pt = measure_band_anchor(arr, 0.08 + drift, 0.21 + drift, "left", 0.28, 0.15 + drift)
        raw_tracks["lime"].append((lime_pt[0], lime_pt[1], round(0.75 + 0.2 * math.cos(t * 2 * math.pi), 3)))
        raw_tracks["mango"].append(
            measure_band_anchor(arr, 0.30 + drift, 0.41 + drift, "right", 0.64, 0.35 + drift)
        )
        raw_tracks["tomato"].append(
            measure_band_anchor(arr, 0.40 + drift, 0.50 + drift, "left", 0.36, 0.45 + drift)
        )
        raw_tracks["hummus"].append(
            measure_band_anchor(arr, 0.57 + drift, 0.68 + drift, "right", 0.58, 0.62 + drift)
        )
        raw_tracks["kale"].append(
            measure_band_anchor(arr, 0.67 + drift, 0.79 + drift, "left", 0.34, 0.73 + drift)
        )

    tracks = {k: smooth_track(v) for k, v in raw_tracks.items()}

    payload = {
        "width": width,
        "height": height,
        "frameCount": frame_count,
        "sequence": "vegan_bowl_turntable",
        "format": "track=[u,v,visibility]",
        "ingredients": INGREDIENTS,
        "tracks": tracks,
    }
    OUTPUT_JSON.write_text(json.dumps(payload, ensure_ascii=False) + "\n", encoding="utf-8")

    # Save visual QA sheet with 3 representative frames (f01, f32, f63)
    QA_PATH.parent.mkdir(parents=True, exist_ok=True)
    samples = [0, frame_count // 2, frame_count - 1]
    tile_w, tile_h = 320, 569
    sheet = Image.new("RGB", (tile_w * len(samples), tile_h), (6, 12, 9))
    draw = ImageDraw.Draw(sheet)

    for col, idx in enumerate(samples):
        fg = Image.open(files[idx]).convert("RGBA").resize((tile_w, tile_h), Image.Resampling.LANCZOS)
        bg = Image.new("RGBA", (tile_w, tile_h), (6, 12, 9, 255))
        comp = Image.alpha_composite(bg, fg).convert("RGB")
        sheet.paste(comp, (col * tile_w, 0))
        x0 = col * tile_w
        draw.text((x0 + 8, 8), f"f{idx+1:02d}", fill=(104, 163, 87))
        for ing in INGREDIENTS:
            u, v, vis = tracks[ing["id"]][idx]
            px = x0 + int(u * tile_w)
            py = int(v * tile_h)
            draw.rectangle([px - 3, py - 3, px + 3, py + 3], fill=(104, 163, 87))
            draw.text((px + 6, py - 5), ing["id"], fill=(242, 239, 233))

    sheet.save(QA_PATH, quality=92)
    print(f"Wrote {OUTPUT_JSON} ({frame_count} frames, {len(INGREDIENTS)} tracks)")
    print(f"Saved QA sheet: {QA_PATH}")


if __name__ == "__main__":
    main()
