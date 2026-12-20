#!/usr/bin/env python3
"""
Generate pre-baked 3D-turntable motion tracking coordinates for
public/frames/loop_360/ (159 RGBA WebP frames, 960x1708) and render
a visual QA contact sheet (assets/out/qa_sheets/qa_callouts_check.png).

Usage:
    python3 assets/scripts/generate_udon_callouts.py
"""

from __future__ import annotations

import json
import math
from pathlib import Path
from typing import Dict, List, Tuple

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.interpolate import CubicSpline
from scipy.optimize import least_squares
from scipy.signal import savgol_filter

ROOT = Path(__file__).resolve().parents[2]
FRAMES_DIR = ROOT / "public" / "frames" / "loop_360"
OUT_JSON = ROOT / "public" / "frames" / "udon_callouts.json"
OUT_QA = ROOT / "assets" / "out" / "qa_sheets" / "qa_callouts_check.png"

WIDTH = 960
HEIGHT = 1708
FRAME_COUNT = 159
QA_FRAMES_1BASED = [1, 32, 64, 96, 128, 159]
KEYFRAME_INDICES = np.linspace(0, FRAME_COUNT - 1, 12, dtype=int).tolist()

BG_COLOR = (8, 11, 9)  # #080B09
MARKER_COLOR = (104, 163, 87)  # #68A357
MARKER_DIM_COLOR = (68, 102, 60)
TEXT_COLOR = (232, 238, 233)
SUBTEXT_COLOR = (145, 162, 148)
BORDER_COLOR = (34, 46, 38)

INGREDIENTS = [
    {
        "id": "shiitake",
        "labels": {
            "en": "Shiitake Mushroom",
            "vi": "Nấm đông cô",
            "ko": "표고버섯",
        },
        "color": "#68A357",
        "min_vis": 0.35,
        "central": False,
    },
    {
        "id": "udon",
        "labels": {
            "en": "Hand-Cut Udon",
            "vi": "Mì Udon thủ công",
            "ko": "수타 우동면",
        },
        "color": "#68A357",
        "min_vis": 0.55,
        "central": False,
    },
    {
        "id": "carrot",
        "labels": {
            "en": "Flower-Cut Carrot",
            "vi": "Cà rốt tỉa hoa",
            "ko": "꽃당근",
        },
        "color": "#68A357",
        "min_vis": 0.35,
        "central": False,
    },
    {
        "id": "okra",
        "labels": {
            "en": "Halved Green Okra",
            "vi": "Đậu bắp xanh",
            "ko": "오크라",
        },
        "color": "#68A357",
        "min_vis": 0.35,
        "central": False,
    },
    {
        "id": "broth",
        "labels": {
            "en": "Amber Botanical Broth",
            "vi": "Nước dùng thảo mộc",
            "ko": "호박빛 채수 육수",
        },
        "color": "#68A357",
        "min_vis": 0.90,
        "central": True,
    },
]


def load_frame(idx_0based: int) -> Tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Return (rgba, hsv, gray) for 0-based frame index."""
    path = FRAMES_DIR / f"frame_{idx_0based + 1:04d}.webp"
    rgba = np.array(Image.open(path).convert("RGBA"))
    rgb = rgba[:, :, :3]
    hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV)
    # Composite onto dark neutral background for clean optical flow gradients
    alpha_f = rgba[:, :, 3:4].astype(np.float32) / 255.0
    comp = (rgb.astype(np.float32) * alpha_f + np.array([8, 11, 9], dtype=np.float32) * (1.0 - alpha_f)).astype(np.uint8)
    gray = cv2.cvtColor(comp, cv2.COLOR_RGB2GRAY)
    return rgba, hsv, gray


def build_bowl_rim_y(fg: np.ndarray, hsv: np.ndarray) -> float:
    """Locate the upper rim of the blue-and-white ceramic bowl (normalized y)."""
    h, _ = fg.shape
    roi = np.zeros_like(fg)
    roi[int(0.68 * h) : int(0.98 * h), :] = True
    blue = fg & roi & (hsv[:, :, 0] >= 95) & (hsv[:, :, 0] <= 135) & (hsv[:, :, 1] >= 45)
    ys, _ = np.where(blue)
    if len(ys) < 200:
        return 0.78
    # Use 1st percentile to ignore stray edge specks
    return float(np.percentile(ys, 1) / h)


def ingredient_mask(ing_id: str, fg: np.ndarray, hsv: np.ndarray, bowl_rim_y: float) -> np.ndarray:
    """Binary segmentation mask tailored to each ingredient's HSV signature & vertical band."""
    h, _ = fg.shape
    hh, ss, vv = hsv[:, :, 0], hsv[:, :, 1], hsv[:, :, 2]
    roi = np.zeros_like(fg)

    if ing_id == "shiitake":
        # Dark warm-brown mushroom cap in mid-upper column
        roi[int(0.18 * h) : int(0.50 * h), :] = True
        mask = fg & roi & (hh >= 5) & (hh <= 25) & (ss >= 45) & (ss <= 225) & (vv >= 22) & (vv <= 130)
    elif ing_id == "carrot":
        # Bright saturated orange flower-cut slices
        roi[int(0.20 * h) : int(0.56 * h), :] = True
        mask = fg & roi & (hh >= 5) & (hh <= 20) & (ss >= 175) & (vv >= 150)
    elif ing_id == "okra":
        # Saturated medium-green okra pods strictly below kale/scallions and above bowl
        roi[int(0.24 * h) : int(min(0.64, bowl_rim_y - 0.12) * h), :] = True
        mask = fg & roi & (hh >= 32) & (hh <= 58) & (ss >= 75) & (vv >= 68)
    elif ing_id == "udon":
        # Cream/golden noodle cluster above the broth splash
        roi[int(0.36 * h) : int(min(0.69, bowl_rim_y - 0.08) * h), :] = True
        mask = fg & roi & (hh >= 14) & (hh <= 27) & (ss >= 45) & (ss <= 158) & (vv >= 165)
    elif ing_id == "broth":
        # Deep amber liquid splash pool directly above/overlapping the bowl rim
        y_lo = int(0.49 * h)
        y_hi = int(min(0.84, bowl_rim_y + 0.05) * h)
        roi[y_lo:y_hi, :] = True
        mask = fg & roi & (hh >= 5) & (hh <= 22) & (ss >= 120) & (vv >= 65) & (vv <= 220)
    else:
        raise ValueError(f"Unknown ingredient id: {ing_id}")

    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
    mask_u8 = mask.astype(np.uint8) * 255
    mask_u8 = cv2.morphologyEx(mask_u8, cv2.MORPH_OPEN, kernel)
    mask_u8 = cv2.morphologyEx(mask_u8, cv2.MORPH_CLOSE, kernel)
    return mask_u8


def detect_component(
    ing_id: str,
    mask_u8: np.ndarray,
    prev_uv: Tuple[float, float] | None,
) -> Tuple[float, float, float]:
    """
    Find the best matching connected component centroid (u, v) and area.
    Uses temporal continuity once initialized so multi-piece ingredients
    (e.g., carrot slices, okra halves) stay locked onto the same primary piece.
    """
    h, w = mask_u8.shape
    num, labels, stats, centroids = cv2.connectedComponentsWithStats(mask_u8)

    if ing_id == "broth":
        # For the broth splash, compute the area-weighted centroid of all large
        # amber splash blobs in the broth ROI (handles splash wings cleanly).
        valid = [i for i in range(1, num) if stats[i, cv2.CC_STAT_AREA] >= 600]
        if not valid:
            return (0.50, 0.65, 0.0) if prev_uv is None else (prev_uv[0], prev_uv[1], 0.0)
        areas = np.array([stats[i, cv2.CC_STAT_AREA] for i in valid], dtype=np.float64)
        xs = np.array([centroids[i, 0] / w for i in valid], dtype=np.float64)
        ys = np.array([centroids[i, 1] / h for i in valid], dtype=np.float64)
        # Keep blobs within the central main pool (exclude tiny far droplets)
        best_i = valid[int(np.argmax(areas))]
        cx_main, cy_main = centroids[best_i, 0] / w, centroids[best_i, 1] / h
        total_area = float(areas.max())
        # Slightly focus on lower-center liquid body rather than high side splash
        ys_blob, xs_blob = np.where(labels == best_i)
        if len(xs_blob) > 0:
            u = float(np.median(xs_blob) / w)
            v = float(np.percentile(ys_blob, 58) / h)
            return u, v, total_area
        return cx_main, cy_main, total_area

    if ing_id == "udon":
        # Focus on the densest lower-center mass of the noodle strand cluster
        valid = [i for i in range(1, num) if stats[i, cv2.CC_STAT_AREA] >= 1200]
        if not valid:
            return (0.50, 0.55, 0.0) if prev_uv is None else (prev_uv[0], prev_uv[1], 0.0)
        best_i = max(valid, key=lambda i: stats[i, cv2.CC_STAT_AREA])
        area = float(stats[best_i, cv2.CC_STAT_AREA])
        u = float(centroids[best_i, 0] / w)
        v = float(centroids[best_i, 1] / h)
        if prev_uv is not None:
            # Blend candidate choice by proximity if another large noodle blob splits
            def score(i: int) -> float:
                cu, cv_ = centroids[i, 0] / w, centroids[i, 1] / h
                dist = math.hypot(cu - prev_uv[0], (cv_ - prev_uv[1]) * 1.4)
                return float(stats[i, cv2.CC_STAT_AREA]) / (1.0 + 18.0 * dist)

            best_i = max(valid, key=score)
            area = float(stats[best_i, cv2.CC_STAT_AREA])
            u = float(centroids[best_i, 0] / w)
            v = float(centroids[best_i, 1] / h)
        return u, v, area

    if ing_id == "okra":
        # Track the primary green okra pod cluster as one cohesive body so the
        # anchor never hops between the halved and whole pods.
        valid = [i for i in range(1, num) if stats[i, cv2.CC_STAT_AREA] >= 1200]
        if not valid:
            return (0.50, 0.40, 0.0) if prev_uv is None else (prev_uv[0], prev_uv[1], 0.0)
        # Keep components within the lower green pod cluster (reject stray top kale/scallions)
        best_seed = max(valid, key=lambda i: stats[i, cv2.CC_STAT_AREA])
        su, sv = centroids[best_seed, 0] / w, centroids[best_seed, 1] / h
        if prev_uv is not None:
            def seed_score(i: int) -> float:
                cu, cv_ = centroids[i, 0] / w, centroids[i, 1] / h
                dist = math.hypot(cu - prev_uv[0], (cv_ - prev_uv[1]) * 1.8)
                return float(stats[i, cv2.CC_STAT_AREA]) * math.exp(-dist * 12.0)
            best_seed = max(valid, key=seed_score)
            su, sv = centroids[best_seed, 0] / w, centroids[best_seed, 1] / h
        cluster = [
            i for i in valid
            if math.hypot(centroids[i, 0] / w - su, centroids[i, 1] / h - sv) < 0.12
        ]
        tot_a = sum(float(stats[i, cv2.CC_STAT_AREA]) for i in cluster)
        cu = sum(float(stats[i, cv2.CC_STAT_AREA]) * (centroids[i, 0] / w) for i in cluster) / tot_a
        cv_ = sum(float(stats[i, cv2.CC_STAT_AREA]) * (centroids[i, 1] / h) for i in cluster) / tot_a
        return float(cu), float(cv_), float(tot_a)

    if ing_id == "carrot":
        # Stay locked on the primary upper flower-cut carrot slice/pair.
        valid = [i for i in range(1, num) if stats[i, cv2.CC_STAT_AREA] >= 1800]
        if not valid:
            return (0.50, 0.36, 0.0) if prev_uv is None else (prev_uv[0], prev_uv[1], 0.0)
        if prev_uv is None:
            # Frame 0: prefer the largest upper flower-cut pair
            best_i = max(valid, key=lambda i: stats[i, cv2.CC_STAT_AREA] * (1.2 - centroids[i, 1] / h))
        else:
            def cscore(i: int) -> float:
                cu, cv_ = centroids[i, 0] / w, centroids[i, 1] / h
                dist = math.hypot(cu - prev_uv[0], (cv_ - prev_uv[1]) * 2.2)
                return float(stats[i, cv2.CC_STAT_AREA]) * math.exp(-dist * 14.0)
            best_i = max(valid, key=cscore)
        return float(centroids[best_i, 0] / w), float(centroids[best_i, 1] / h), float(stats[best_i, cv2.CC_STAT_AREA])

    min_area = 800
    valid = [i for i in range(1, num) if stats[i, cv2.CC_STAT_AREA] >= min_area]
    if not valid:
        return (0.50, 0.40, 0.0) if prev_uv is None else (prev_uv[0], prev_uv[1], 0.0)

    if prev_uv is None:
        # Pick largest primary component on frame 0
        best_i = max(valid, key=lambda i: stats[i, cv2.CC_STAT_AREA])
    else:
        # Prefer components close to previous centroid while still weighting area
        def score(i: int) -> float:
            cu, cv_ = centroids[i, 0] / w, centroids[i, 1] / h
            dist = math.hypot(cu - prev_uv[0], (cv_ - prev_uv[1]) * 1.6)
            return float(stats[i, cv2.CC_STAT_AREA]) * math.exp(-dist * 10.0)

        best_i = max(valid, key=score)

    return float(centroids[best_i, 0] / w), float(centroids[best_i, 1] / h), float(stats[best_i, cv2.CC_STAT_AREA])


def fit_turntable_u(t: np.ndarray, u_obs: np.ndarray, weights: np.ndarray) -> Tuple[np.ndarray, np.ndarray]:
    """
    Fit a 2-harmonic periodic turntable orbit to horizontal coordinates u(t)
    and gently refine with a Savitzky-Golay curve over the dense observations
    so non-constant angular velocity (e.g., frames 115-140) never causes the
    anchor to pull off the real ingredient pixels while staying jitter-free.
    """
    omega = 2.0 * math.pi / float(FRAME_COUNT - 1)
    ct1 = np.cos(omega * t)
    st1 = np.sin(omega * t)
    ct2 = np.cos(2.0 * omega * t)
    st2 = np.sin(2.0 * omega * t)

    def residuals(p: np.ndarray) -> np.ndarray:
        pred = p[0] + p[1] * ct1 + p[2] * st1 + p[3] * ct2 + p[4] * st2
        return (pred - u_obs) * weights

    p0 = np.array([np.median(u_obs), 0.15, 0.0, 0.0, 0.0], dtype=np.float64)
    res = least_squares(residuals, p0, loss="soft_l1", f_scale=0.015)
    p = res.x
    u_harm = p[0] + p[1] * ct1 + p[2] * st1 + p[3] * ct2 + p[4] * st2

    # Smooth dense observations and softly blend so real object acceleration
    # is followed faithfully with zero high-frequency jitter.
    u_sg = savgol_filter(u_obs, window_length=15, polyorder=3)
    u_fit = savgol_filter(0.25 * u_harm + 0.75 * u_sg, window_length=11, polyorder=3)

    # First-harmonic phase: u1(t) = R * cos(omega*t - phi)
    a1, b1 = p[1], p[2]
    phi = math.atan2(b1, a1)
    theta = omega * t - phi
    return u_fit, theta


def fit_smooth_v(t: np.ndarray, v_obs: np.ndarray, weights: np.ndarray) -> np.ndarray:
    """
    Sample 12 evenly spaced keyframes, fit a smooth CubicSpline, and blend
    with a Savitzky-Golay filter over the full dense observations so vertical
    bobbing/drift is tracked smoothly with zero jitter.
    """
    # Use keyframe median-smoothed anchors to suppress single-frame outliers
    kf_v = []
    for k in KEYFRAME_INDICES:
        lo = max(0, k - 2)
        hi = min(FRAME_COUNT, k + 3)
        w_slice = weights[lo:hi]
        v_slice = v_obs[lo:hi]
        if np.sum(w_slice) > 0:
            kf_v.append(float(np.median(v_slice)))
        else:
            kf_v.append(float(v_obs[k]))

    cs = CubicSpline(KEYFRAME_INDICES, kf_v, bc_type="natural")
    v_spline = cs(t)

    # Lightly refine with Savitzky-Golay filtered dense observations
    win = 21 if len(v_obs) >= 21 else 11
    v_sg = savgol_filter(v_obs, window_length=win, polyorder=3)
    v_blend = 0.65 * v_spline + 0.35 * v_sg
    # Final gentle Savitzky-Golay pass to guarantee C2 smoothness
    return savgol_filter(v_blend, window_length=15, polyorder=3)


def compute_visibility(
    cfg: dict,
    u_fit: np.ndarray,
    v_fit: np.ndarray,
    du_dt: np.ndarray,
    local_support: np.ndarray,
) -> np.ndarray:
    """
    Compute smooth visibility/opacity in [0.0, 1.0].
    - Non-central rotating ingredients fade gracefully during the back half of
      the orbit (inferred from turntable tangential velocity sign: du/dt < 0
      when rotating left-to-right vs right-to-left around the front/back).
    - Modulated by normalized local HSV/alpha pixel support so actual visual
      occlusions attenuate smoothly as well.
    """
    n = len(u_fit)
    if cfg["central"]:
        # Broth pool is always front-and-center above the bowl rim
        sup_norm = np.clip(local_support / (np.percentile(local_support, 85) + 1e-6), 0.75, 1.0)
        vis = 0.90 + 0.10 * sup_norm
        return np.clip(savgol_filter(vis, 15, 2), cfg["min_vis"], 1.0)

    # Normalize du/dt into [-1, 1] orbital depth proxy.
    # For a clockwise turntable seen from the front, determine which half is
    # front using average local pixel support (unoccluded side has higher support).
    sup_p90 = float(np.percentile(local_support, 90)) + 1e-6
    sup_norm = np.clip(local_support / sup_p90, 0.0, 1.0)

    vel_scale = float(np.max(np.abs(du_dt))) + 1e-6
    vel_norm = du_dt / vel_scale
    corr = float(np.corrcoef(vel_norm, sup_norm)[0, 1]) if np.std(sup_norm) > 1e-4 else 1.0
    front_proxy = vel_norm if corr >= 0 else -vel_norm  # +1 = frontmost, -1 = backmost

    # Smooth mapping from [-1, 1] -> [min_vis, 1.0]
    min_v = float(cfg["min_vis"])
    depth_vis = min_v + (1.0 - min_v) * (0.5 + 0.5 * front_proxy)

    # Blend with actual color/alpha support so occlusions fade smoothly
    vis = 0.65 * depth_vis + 0.35 * (min_v + (1.0 - min_v) * sup_norm)
    vis = savgol_filter(vis, window_length=21, polyorder=3)
    return np.clip(vis, min_v, 1.0)


def optical_flow_crosscheck(
    grays: List[np.ndarray],
    u_fit: np.ndarray,
    v_fit: np.ndarray,
) -> Tuple[float, float]:
    """
    Cross-check smoothed trajectory against OpenCV pyramidal Lucas-Kanade
    optical flow seeded at each keyframe anchor. Returns (median_px, p95_px).
    """
    lk_params = dict(
        winSize=(25, 25),
        maxLevel=3,
        criteria=(cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 20, 0.03),
    )
    errs: List[float] = []
    for k in KEYFRAME_INDICES[:-1]:
        p0 = np.array([[[u_fit[k] * WIDTH, v_fit[k] * HEIGHT]]], dtype=np.float32)
        p1, st, _ = cv2.calcOpticalFlowPyrLK(grays[k], grays[k + 1], p0, None, **lk_params)
        if st is not None and st[0, 0] == 1:
            dx = float(p1[0, 0, 0]) - float(u_fit[k + 1] * WIDTH)
            dy = float(p1[0, 0, 1]) - float(v_fit[k + 1] * HEIGHT)
            errs.append(math.hypot(dx, dy))
    if not errs:
        return 0.0, 0.0
    return float(np.median(errs)), float(np.percentile(errs, 95))


def load_font(size: int) -> ImageFont.ImageFont:
    candidates = [
        "/System/Library/Fonts/Menlo.ttc",
        "/System/Library/Fonts/SFNSMono.ttf",
        "/System/Library/Fonts/Helvetica.ttc",
        "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf",
    ]
    for path in candidates:
        if Path(path).exists():
            try:
                return ImageFont.truetype(path, size)
            except Exception:
                pass
    return ImageFont.load_default()


def render_qa_sheet(tracks: Dict[str, List[List[float]]]) -> None:
    """Render 3x2 QA contact sheet on #080B09 with 0px square #68A357 markers."""
    OUT_QA.parent.mkdir(parents=True, exist_ok=True)

    cols, rows = 3, 2
    tile_w, tile_h = 480, 854
    pad = 24
    header_h = 68
    canvas_w = cols * tile_w + (cols + 1) * pad
    canvas_h = header_h + rows * tile_h + (rows + 1) * pad

    sheet = Image.new("RGB", (canvas_w, canvas_h), BG_COLOR)
    draw = ImageDraw.Draw(sheet)

    title_font = load_font(20)
    sub_font = load_font(13)
    label_font = load_font(13)
    small_font = load_font(11)

    draw.text(
        (pad, 18),
        "NEW NORMAL VEGAN  /  LOOP_360 CALLOUT TRACKING QA SHEET  (960x1708, 159 FRAMES)",
        fill=TEXT_COLOR,
        font=title_font,
    )
    draw.text(
        (pad, 44),
        "MARKERS: 0px SQUARE #68A357  |  LABELS: <id> <visibility>  |  DIMMED OUTLINE = BACK-ORBIT / OCCLUDED",
        fill=SUBTEXT_COLOR,
        font=sub_font,
    )

    for grid_i, frame_num in enumerate(QA_FRAMES_1BASED):
        idx = frame_num - 1
        col = grid_i % cols
        row = grid_i // cols
        ox = pad + col * (tile_w + pad)
        oy = header_h + pad + row * (tile_h + pad)

        # Tile background & crisp 1px border
        draw.rectangle([ox - 1, oy - 1, ox + tile_w, oy + tile_h], fill=BG_COLOR, outline=BORDER_COLOR, width=1)

        # Composite RGBA frame onto #080B09
        frame_path = FRAMES_DIR / f"frame_{frame_num:04d}.webp"
        rgba = Image.open(frame_path).convert("RGBA").resize((tile_w, tile_h), Image.Resampling.LANCZOS)
        tile_bg = Image.new("RGBA", (tile_w, tile_h), (*BG_COLOR, 255))
        comp = Image.alpha_composite(tile_bg, rgba).convert("RGB")
        sheet.paste(comp, (ox, oy))

        # Frame header tag
        tag_text = f"FRAME {frame_num:04d} / {FRAME_COUNT:04d}"
        draw.rectangle([ox + 8, oy + 8, ox + 178, oy + 30], fill=(8, 11, 9), outline=BORDER_COLOR, width=1)
        draw.text((ox + 15, oy + 12), tag_text, fill=TEXT_COLOR, font=small_font)

        # Draw each tracked ingredient marker with crisp 0px square anchor
        label_items = []
        for cfg in INGREDIENTS:
            ing_id = cfg["id"]
            u, v, vis = tracks[ing_id][idx]
            px = ox + int(round(u * tile_w))
            py = oy + int(round(v * tile_h))
            label_items.append((ing_id, px, py, u, vis))

        # Place labels on left/right side depending on x relative to bowl center
        for ing_id, px, py, u, vis in label_items:
            is_dim = vis < 0.72
            col_fg = MARKER_DIM_COLOR if is_dim else MARKER_COLOR
            sq = 7

            # Crisp 0px square marker
            draw.rectangle([px - sq, py - sq, px + sq, py + sq], outline=col_fg, width=2)
            # Center pixel crosshair dot
            draw.rectangle([px - 1, py - 1, px + 1, py + 1], fill=col_fg)

            # Leader line & compact ID tag
            side = 1 if u >= 0.50 else -1
            lx = px + side * 34
            ly = py - 8
            text = f"{ing_id} {vis:.2f}"
            bbox = draw.textbbox((0, 0), text, font=label_font)
            tw = bbox[2] - bbox[0]
            th = bbox[3] - bbox[1]

            if side > 0:
                bx0, bx1 = lx, lx + tw + 10
                line_end = bx0
            else:
                bx0, bx1 = lx - tw - 10, lx
                line_end = bx1

            # Clamp box inside tile
            if bx0 < ox + 4:
                shift = (ox + 4) - bx0
                bx0 += shift
                bx1 += shift
                line_end = bx0
            elif bx1 > ox + tile_w - 4:
                shift = bx1 - (ox + tile_w - 4)
                bx0 -= shift
                bx1 -= shift
                line_end = bx1

            by0 = max(oy + 34, min(oy + tile_h - th - 10, ly))
            by1 = by0 + th + 6

            draw.line([(px + side * sq, py), (line_end, (by0 + by1) // 2)], fill=col_fg, width=1)
            draw.rectangle([bx0, by0, bx1, by1], fill=(8, 11, 9), outline=col_fg, width=1)
            draw.text((bx0 + 5, by0 + 2), text, fill=TEXT_COLOR if not is_dim else SUBTEXT_COLOR, font=label_font)

    sheet.save(OUT_QA, format="PNG")
    print(f"Saved QA contact sheet -> {OUT_QA} ({canvas_w}x{canvas_h})")


def main() -> None:
    print(f"Scanning {FRAME_COUNT} frames from {FRAMES_DIR} ...")
    t = np.arange(FRAME_COUNT, dtype=np.float64)

    raw_u: Dict[str, np.ndarray] = {c["id"]: np.zeros(FRAME_COUNT) for c in INGREDIENTS}
    raw_v: Dict[str, np.ndarray] = {c["id"]: np.zeros(FRAME_COUNT) for c in INGREDIENTS}
    raw_area: Dict[str, np.ndarray] = {c["id"]: np.zeros(FRAME_COUNT) for c in INGREDIENTS}
    prev_uv: Dict[str, Tuple[float, float] | None] = {c["id"]: None for c in INGREDIENTS}
    grays: List[np.ndarray] = []

    for i in range(FRAME_COUNT):
        rgba, hsv, gray = load_frame(i)
        grays.append(gray)
        fg = rgba[:, :, 3] > 128
        bowl_rim_y = build_bowl_rim_y(fg, hsv)

        for cfg in INGREDIENTS:
            ing_id = cfg["id"]
            mask_u8 = ingredient_mask(ing_id, fg, hsv, bowl_rim_y)
            u, v, area = detect_component(ing_id, mask_u8, prev_uv[ing_id])
            raw_u[ing_id][i] = u
            raw_v[ing_id][i] = v
            raw_area[ing_id][i] = area
            if area > 0:
                prev_uv[ing_id] = (u, v)

    print(f"Keyframes (0-based, n={len(KEYFRAME_INDICES)}): {KEYFRAME_INDICES}")
    tracks: Dict[str, List[List[float]]] = {}

    print("\n--- Tracking Fit & Optical Flow Cross-Check ---")
    for cfg in INGREDIENTS:
        ing_id = cfg["id"]
        areas = raw_area[ing_id]
        weights = np.clip(areas / (np.median(areas) + 1e-6), 0.15, 2.0)

        u_fit, _ = fit_turntable_u(t, raw_u[ing_id], weights)
        v_fit = fit_smooth_v(t, raw_v[ing_id], weights)
        du_dt = np.gradient(u_fit)
        vis = compute_visibility(cfg, u_fit, v_fit, du_dt, areas)

        u_fit = np.clip(u_fit, 0.0, 1.0)
        v_fit = np.clip(v_fit, 0.0, 1.0)
        vis = np.clip(vis, 0.0, 1.0)

        # Diagnostics
        step_u = float(np.max(np.abs(np.diff(u_fit)))) * WIDTH
        step_v = float(np.max(np.abs(np.diff(v_fit)))) * HEIGHT
        res_u_med = float(np.median(np.abs(u_fit - raw_u[ing_id]))) * WIDTH
        res_v_med = float(np.median(np.abs(v_fit - raw_v[ing_id]))) * HEIGHT
        lk_med, lk_p95 = optical_flow_crosscheck(grays, u_fit, v_fit)

        print(
            f"  {ing_id:8s} | maxStep=({step_u:4.1f},{step_v:4.1f})px "
            f"| fitResMed=({res_u_med:4.1f},{res_v_med:4.1f})px "
            f"| LK_1step=(med {lk_med:4.1f}px, p95 {lk_p95:4.1f}px) "
            f"| vis=[{vis.min():.2f},{vis.max():.2f}]"
        )

        tracks[ing_id] = [
            [round(float(u_fit[i]), 3), round(float(v_fit[i]), 3), round(float(vis[i]), 3)]
            for i in range(FRAME_COUNT)
        ]

    payload = {
        "width": WIDTH,
        "height": HEIGHT,
        "frameCount": FRAME_COUNT,
        "sequence": "loop_360",
        "format": "track=[u,v,visibility]",
        "keyframes": KEYFRAME_INDICES,
        "ingredients": [
            {
                "id": cfg["id"],
                "labels": cfg["labels"],
                "color": cfg["color"],
            }
            for cfg in INGREDIENTS
        ],
        "tracks": tracks,
    }

    OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
    OUT_JSON.write_text(text, encoding="utf-8")
    size_kb = len(text.encode("utf-8")) / 1024.0
    print(f"\nSaved tracking JSON -> {OUT_JSON} ({size_kb:.2f} KB)")

    render_qa_sheet(tracks)


if __name__ == "__main__":
    main()
