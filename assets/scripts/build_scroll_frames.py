#!/usr/bin/env python3
"""Fast deterministic pure-black (#000000) background removal to RGBA WebP scroll frames.

Replaces slow ComfyUI background removal for `projects/vegan-3D-website`:
- `--bg-mode ffmpeg_colorkey` (default): uses `ffmpeg` `colorkey=0x000000:<similarity>:<blend>`.
  - If `ffmpeg` has `libwebp`, encodes directly to `frame_%04d.webp` in one command.
  - Otherwise, streams raw RGBA frames over `pipe:1` into a multithreaded Pillow WebP encoder
    (zero intermediate PNGs, zero temp files).
- `--bg-mode black_flood`: streams raw RGB24 frames from `ffmpeg`, runs vectorized NumPy/SciPy
  border-seeded black flood-fill + nearest-core color decontamination (inverted concept from
  `scripts/qa_garment_alpha.py`) so dark interior ingredients stay 100% opaque while outer
  black halos are stripped, and saves directly as RGBA WebP.

Outputs:
- `projects/vegan-3D-website/public/frames/loop_360/frame_%04d.webp`
- `projects/vegan-3D-website/public/frames/falling/frame_%04d.webp`
- `projects/vegan-3D-website/public/frames/frames_manifest.json`
- `out/vegan-3D-website/qa_sheets/qa_alpha_check.png` (width <= 1024px)
"""

from __future__ import annotations

import argparse
from concurrent.futures import ThreadPoolExecutor
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import time
from typing import Any

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[2]
ASSETS_DIR = ROOT / "assets"
DEFAULT_VIDEOS_DIR = ASSETS_DIR / "videos"
DEFAULT_OUT_DIR = ROOT / "public" / "frames"
DEFAULT_QA_OUT = ASSETS_DIR / "out" / "qa_sheets" / "qa_alpha_check.png"

VIDEO_SPECS: dict[str, str] = {
    "loop_360": "360 motion loop.mp4",
    "falling": "falling motion.mp4",
    "motion_end": "motion_end.mov",
    "food_dropping": "Food_dropping_into_bowl.mp4",
    "ingredients_dropping": "Ingredients_dropping_into_ceramic_bow.mp4",
    "mossy_rock_island": "Camera_orbiting_mossy_rock_island.mp4",
    "vegan_bowl_turntable": "Vegan_bowl_turntable_rotation.mov",
    "wooden_pedestal": "Objects_settling_on_wooden_pedes…_865bc838_1080p.mp4",
    "cooking_pot_turntable": "Cooking_pot_rotating_on_turntable_23c22fb0_1080p.mp4",
    "ingredients_dropping_wine": "Ingredients_dropping_into_wine_b221ae21_1080p.mp4",
    "wine_pouring_pot": "Wine_pouring_into_cooking_pot_6da1d72b_1080p.mp4",
}


def _safe_rel(path: Path) -> str:
    try:
        return str(path.resolve().relative_to(ROOT.resolve()))
    except ValueError:
        return str(path)


def ffmpeg_has_libwebp() -> bool:
    try:
        res = subprocess.run(
            ["ffmpeg", "-hide_banner", "-encoders"],
            capture_output=True,
            text=True,
            check=False,
        )
        return "libwebp" in res.stdout
    except FileNotFoundError:
        return False


def probe_video(video_path: Path) -> tuple[int, int]:
    res = subprocess.run(
        [
            "ffprobe",
            "-v",
            "error",
            "-select_streams",
            "v:0",
            "-show_entries",
            "stream=width,height",
            "-of",
            "json",
            str(video_path),
        ],
        capture_output=True,
        text=True,
        check=True,
    )
    data = json.loads(res.stdout)
    stream = data["streams"][0]
    return int(stream["width"]), int(stream["height"])


def compute_scaled_size(src_w: int, src_h: int, max_width: int) -> tuple[int, int]:
    out_w = min(src_w, max_width)
    if out_w % 2 != 0:
        out_w -= 1
    out_h = int(round(src_h * (out_w / src_w)))
    if out_h % 2 != 0:
        out_h += 1
    return out_w, out_h


def save_webp_rgba(arr_rgba: np.ndarray, out_path: Path, quality: int, method: int = 4) -> int:
    img = Image.fromarray(arr_rgba, mode="RGBA")
    img.save(out_path, format="WEBP", lossless=False, quality=quality, method=method)
    return out_path.stat().st_size


def clear_seq_dir(seq_dir: Path) -> None:
    if seq_dir.exists():
        shutil.rmtree(seq_dir)
    seq_dir.mkdir(parents=True, exist_ok=True)


def run_ffmpeg_colorkey(
    video_path: Path,
    seq_dir: Path,
    *,
    fps: int,
    max_width: int,
    quality: int,
    similarity: float,
    blend: float,
    workers: int,
) -> tuple[int, int, list[str], int]:
    src_w, src_h = probe_video(video_path)
    out_w, out_h = compute_scaled_size(src_w, src_h, max_width)
    clear_seq_dir(seq_dir)

    vf = (
        f"fps={fps},"
        f"scale={out_w}:-2:flags=lanczos,"
        f"colorkey=0x000000:{similarity}:{blend}"
    )

    if ffmpeg_has_libwebp():
        out_pattern = str(seq_dir / "frame_%04d.webp")
        cmd = [
            "ffmpeg",
            "-hide_banner",
            "-loglevel",
            "error",
            "-y",
            "-i",
            str(video_path),
            "-vf",
            f"{vf},format=yuva420p",
            "-c:v",
            "libwebp",
            "-lossless",
            "0",
            "-quality",
            str(quality),
            "-pix_fmt",
            "yuva420p",
            out_pattern,
        ]
        subprocess.run(cmd, check=True)
        files = sorted(seq_dir.glob("frame_*.webp"))
        total_bytes = sum(p.stat().st_size for p in files)
        return out_w, out_h, [p.name for p in files], total_bytes

    # Fallback when ffmpeg is built without libwebp: single ffmpeg pipe -> Pillow WebP RGBA.
    cmd = [
        "ffmpeg",
        "-hide_banner",
        "-loglevel",
        "error",
        "-i",
        str(video_path),
        "-vf",
        vf,
        "-f",
        "rawvideo",
        "-pix_fmt",
        "rgba",
        "pipe:1",
    ]
    frame_bytes = out_w * out_h * 4
    proc = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    assert proc.stdout is not None

    futures = []
    frame_idx = 0
    with ThreadPoolExecutor(max_workers=workers) as pool:
        while True:
            raw = proc.stdout.read(frame_bytes)
            if not raw or len(raw) < frame_bytes:
                break
            frame_idx += 1
            arr = np.frombuffer(raw, dtype=np.uint8).reshape((out_h, out_w, 4)).copy()
            # Zero RGB on fully transparent pixels for clean compression
            zero_mask = arr[:, :, 3] == 0
            if np.any(zero_mask):
                arr[zero_mask, :3] = 0
            out_path = seq_dir / f"frame_{frame_idx:04d}.webp"
            futures.append(pool.submit(save_webp_rgba, arr, out_path, quality))

    stderr_out = proc.stderr.read().decode("utf-8", errors="replace") if proc.stderr else ""
    rc = proc.wait()
    if rc != 0:
        raise RuntimeError(f"ffmpeg failed ({rc}) on {video_path.name}: {stderr_out.strip()}")

    total_bytes = sum(f.result() for f in futures)
    names = [f"frame_{i:04d}.webp" for i in range(1, frame_idx + 1)]
    return out_w, out_h, names, total_bytes


def remove_black_flood_rgba(
    rgb: np.ndarray,
    *,
    black_thresh: float,
    soft_thresh: float,
    max_chroma: int = 14,
    defringe_radius: int = 2,
) -> np.ndarray:
    """Tight border-seeded black flood-fill with chroma guard and EDT de-fringe.

    Preserves dark food, shadowed ceramic bowl walls, dark broth, and subtle steam.
    Enclosed interior pockets are only keyed if ALL pixels in the pocket are strictly
    pure black (max(R,G,B) <= 10 and chroma <= 6).
    """
    rgbf = rgb.astype(np.float32)
    dist = np.sqrt(np.sum(rgbf * rgbf, axis=2))
    rgb_max = np.max(rgb, axis=2).astype(np.int16)
    rgb_min = np.min(rgb, axis=2).astype(np.int16)
    chroma = rgb_max - rgb_min

    # Candidate near-black pixels: tight distance + low chroma so dark green/red leaves never bleed
    near_black = (dist <= black_thresh) & (chroma <= max_chroma)

    # Connected components; keep border-touching components
    labeled, num_features = ndimage.label(near_black)
    bg_mask = np.zeros(near_black.shape, dtype=bool)
    if num_features > 0:
        border_labels = np.unique(
            np.concatenate(
                [
                    labeled[0, :],
                    labeled[-1, :],
                    labeled[:, 0],
                    labeled[:, -1],
                ]
            )
        )
        border_labels = border_labels[border_labels > 0]
        if border_labels.size > 0:
            bg_mask = np.isin(labeled, border_labels)

        # Optional enclosed pure-black pockets: only key if ALL pixels in pocket have max<=10 & chroma<=6
        strict_pure_black = (rgb_max <= 10) & (chroma <= 6)
        non_strict = near_black & (~strict_pure_black)
        tainted_labels = np.unique(labeled[non_strict])
        all_labels = np.arange(1, num_features + 1)
        pure_enclosed = np.setdiff1d(
            np.setdiff1d(all_labels, border_labels, assume_unique=True),
            tainted_labels,
            assume_unique=True,
        )
        if pure_enclosed.size > 0:
            bg_mask |= np.isin(labeled, pure_enclosed)

    # Narrow outer soft-halo rim adjacent to background
    dilated_bg = ndimage.binary_dilation(bg_mask, iterations=defringe_radius)
    soft_band = dilated_bg & (~bg_mask) & (dist <= soft_thresh) & (chroma <= max_chroma + 10)

    alpha = np.full(near_black.shape, 255.0, dtype=np.float32)
    alpha[bg_mask] = 0.0

    if np.any(soft_band):
        denom = max(1.0, soft_thresh - black_thresh)
        t = np.clip((dist[soft_band] - black_thresh) / denom, 0.0, 1.0)
        # Smoothstep for cleaner anti-aliased edge
        t = t * t * (3.0 - 2.0 * t)
        alpha[soft_band] = t * 255.0

    # Nearest-core color decontamination: replace dark halo RGB in soft_band with nearest solid core RGB
    out_rgb = rgb.copy()
    core_mask = (~bg_mask) & (~soft_band)
    if np.any(soft_band) and np.any(core_mask):
        _, indices = ndimage.distance_transform_edt(~core_mask, return_indices=True)
        nearest_y = indices[0][soft_band]
        nearest_x = indices[1][soft_band]
        out_rgb[soft_band] = rgb[nearest_y, nearest_x]

    alpha_u8 = np.clip(np.rint(alpha), 0, 255).astype(np.uint8)
    out_rgb[alpha_u8 == 0] = 0

    rgba = np.empty((rgb.shape[0], rgb.shape[1], 4), dtype=np.uint8)
    rgba[:, :, :3] = out_rgb
    rgba[:, :, 3] = alpha_u8
    return rgba


def _elliptical_struct(kh: int, kw: int) -> np.ndarray:
    """Create a filled elliptical structuring element of shape (kh, kw)."""
    yy, xx = np.ogrid[:kh, :kw]
    cy = (kh - 1) / 2.0
    cx = (kw - 1) / 2.0
    ry = max(0.5, kh / 2.0)
    rx = max(0.5, kw / 2.0)
    return ((yy - cy) / ry) ** 2 + ((xx - cx) / rx) ** 2 <= 1.0


def _seal_bowl_bottom_rim(solid_mask: np.ndarray, *, y_ratio: float = 0.72) -> np.ndarray:
    """Seal notches along the curved foot-ring in the bottom 20% of the main bowl bbox."""
    h, w = solid_mask.shape
    lower_y = int(round(h * y_ratio))
    lower_mask = solid_mask[lower_y:, :]
    labeled, num_features = ndimage.label(lower_mask)
    if num_features == 0:
        return solid_mask
    counts = np.bincount(labeled.ravel())
    counts[0] = 0
    largest_lbl = int(np.argmax(counts))
    if counts[largest_lbl] < 500:
        return solid_mask

    # Expand vertically to find the full bowl component bbox in full-frame coords.
    full_labeled, full_n = ndimage.label(solid_mask)
    if full_n == 0:
        return solid_mask
    # Pick the full-frame label with the largest overlap in lower_mask's largest bowl component.
    overlap_labels = full_labeled[lower_y:, :][labeled == largest_lbl]
    overlap_labels = overlap_labels[overlap_labels > 0]
    if overlap_labels.size == 0:
        return solid_mask
    target_lbl = int(np.bincount(overlap_labels).argmax())
    ys, xs = np.where(full_labeled == target_lbl)
    by0, by1 = int(ys.min()), int(ys.max())
    bx0, bx1 = int(xs.min()), int(xs.max())
    if by1 <= by0 or bx1 <= bx0:
        return solid_mask

    # Scope strictly to the bottom 22% of the bowl's bounding box.
    y_start = by0 + int(0.78 * (by1 - by0))
    y_end = min(h, by1 + 3)
    x_start = max(0, bx0 - 2)
    x_end = min(w, bx1 + 3)

    # Include the entire lower bowl footprint (including a separated thin foot-ring sliver)
    # while masking out the bottom-right corner sparkle zone so it is never bridged in.
    roi = solid_mask[y_start:y_end, x_start:x_end].copy()
    sparkle_x0 = max(0, int(0.79 * w) - x_start)
    if sparkle_x0 < roi.shape[1]:
        sparkle_y0 = max(0, int(0.80 * h) - y_start)
        if sparkle_y0 < roi.shape[0]:
            roi[sparkle_y0:, sparkle_x0:] = False
    # Bridge horizontally across the curved foot-ring underside and fill each row span
    # between its leftmost/rightmost bowl pixels so dark shadowed ceramic has zero notches
    # without expanding outside the bowl's silhouette.
    struct = _elliptical_struct(5, 15)
    closed = ndimage.binary_closing(roi, structure=struct)
    filled = ndimage.binary_fill_holes(closed)
    for ry in range(filled.shape[0]):
        xs_row = np.where(filled[ry])[0]
        if xs_row.size >= 2:
            filled[ry, int(xs_row[0]):int(xs_row[-1]) + 1] = True

    out = solid_mask.copy()
    out[y_start:y_end, x_start:x_end] = out[y_start:y_end, x_start:x_end] | filled
    return out


def _remove_corner_sparkle_watermark(alpha_u8: np.ndarray, rgb_u8: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Remove isolated low-chroma AI corner sparkle watermark in bottom-right zone.

    Uses x0 >= 0.79*w and y0 >= 0.80*h with a small-area cap and low-chroma guard
    so colorful broth droplets and the bowl are never clipped while the moving sparkle
    watermark (which shifts vertically ~y=0.82..0.92 across frames) is cleanly removed.
    """
    h, w = alpha_u8.shape
    min_x = int(0.79 * w)
    min_y = int(0.80 * h)
    max_area = int(0.015 * h * w)

    fg = alpha_u8 > 0
    labeled, num_features = ndimage.label(fg)
    if num_features == 0:
        return alpha_u8, rgb_u8

    remove_mask = np.zeros_like(fg)
    # Only inspect labels that appear inside the bottom-right corner slice.
    corner_labels = np.unique(labeled[min_y:, min_x:])
    corner_labels = corner_labels[corner_labels > 0]
    for lbl in corner_labels:
        ys, xs = np.where(labeled == lbl)
        if xs.size == 0 or xs.size > max_area:
            continue
        if int(xs.min()) >= min_x and int(ys.min()) >= min_y:
            px = rgb_u8[ys, xs].astype(np.int16)
            mean_chroma = float(np.mean(px.max(axis=1) - px.min(axis=1)))
            if mean_chroma <= 12.0:
                remove_mask[ys, xs] = True

    if np.any(remove_mask):
        alpha_u8 = alpha_u8.copy()
        rgb_u8 = rgb_u8.copy()
        alpha_u8[remove_mask] = 0
        rgb_u8[remove_mask] = 0
    return alpha_u8, rgb_u8


def remove_black_flood_steam_rgba(
    rgb: np.ndarray,
    *,
    black_thresh: float,
    soft_thresh: float,
    max_chroma: int = 14,
    steam_max_dist: float = 115.0,
    steam_peak: float = 135.0,
    steam_max_alpha: float = 0.85,
    defringe_radius: int = 2,
    keep_all_solid: bool = False,
) -> np.ndarray:
    """Keep solid subject(s) 100% opaque while converting exterior low-chroma steam to soft alpha.

    Works on both dark and light website backgrounds via screen/unmultiply decontamination
    on the semi-transparent steam region, with hole-filling for the solid subject core.
    When keep_all_solid=True, retains all solid ingredients/droplets (e.g. Food_dropping_into_bowl)
    instead of only the single largest connected component.
    """
    rgbf = rgb.astype(np.float32)
    dist = np.sqrt(np.sum(rgbf * rgbf, axis=2))
    rgb_max = np.max(rgb, axis=2).astype(np.float32)
    rgb_min = np.min(rgb, axis=2).astype(np.float32)
    chroma = rgb_max - rgb_min

    # 1. Identify definite opaque subject pixels (bright ceramic, colorful ingredients, dark greens).
    solid_chroma = max(max_chroma, 20) if keep_all_solid else max_chroma
    solid_seed = (dist >= steam_max_dist) | ((chroma > solid_chroma) & (dist > black_thresh))
    if keep_all_solid:
        # Avoid merging separate flying ingredients/rings; close only 1px gaps.
        solid_mask = ndimage.binary_closing(solid_seed, iterations=1)
        filled = ndimage.binary_fill_holes(solid_mask)
        # Keep interior dark food pixels opaque, but preserve pure-black background holes
        # (such as inside green onion rings or gaps between stems).
        strict_black = (rgb_max <= 10.0) & (chroma <= 6.0)
        solid_mask = filled & (~strict_black | solid_mask)
        # Drop tiny isolated 1-2px noise specks while preserving real broth droplets.
        labeled, num_features = ndimage.label(solid_mask)
        if num_features > 0:
            counts = np.bincount(labeled.ravel())
            keep = counts >= 4
            keep[0] = False
            solid_mask = keep[labeled]
            # Fill holes strictly inside the single largest component (the bowl)
            # so dark shadowed ceramic on its underside stays 100% opaque while
            # smaller flying green onion rings keep their hollow centers.
            counts_bowl = counts.copy()
            counts_bowl[0] = 0
            largest_label = int(np.argmax(counts_bowl))
            if counts_bowl[largest_label] > 0:
                bowl_mask = ndimage.binary_closing(labeled == largest_label, iterations=3)
                bowl_mask = ndimage.binary_fill_holes(bowl_mask)
                solid_mask = solid_mask | bowl_mask
        # Seal any bite/notch strictly along the bottom 20% foot-ring of the bowl.
        solid_mask = _seal_bowl_bottom_rim(solid_mask, y_ratio=0.72)
    else:
        # Close tiny gaps on the bowl rim / greens so interior dark broth & mushrooms fill cleanly.
        solid_mask = ndimage.binary_closing(solid_seed, iterations=2)
        solid_mask = ndimage.binary_fill_holes(solid_mask)

        # Keep only the primary solid subject (the bowl) so isolated warm steam patches
        # never become opaque floating blobs above the bowl.
        labeled, num_features = ndimage.label(solid_mask)
        if num_features > 0:
            counts = np.bincount(labeled.ravel())
            counts[0] = 0
            largest_label = int(np.argmax(counts))
            solid_mask = labeled == largest_label if counts[largest_label] > 0 else np.zeros_like(solid_mask)

    # Include narrow dark fringe hugged tightly by the opaque bowl (e.g. shadowed bowl underside).
    solid_border = ndimage.binary_dilation(solid_mask, iterations=2) & (~solid_mask)
    dark_rim_hug = solid_border & (chroma > max(8, max_chroma - 4)) & (dist > black_thresh)
    solid_mask = solid_mask | dark_rim_hug

    # 2. Pure-black background vs exterior translucent steam.
    ext_mask = ~solid_mask
    bg_zero = ext_mask & (dist <= black_thresh)
    steam_mask = ext_mask & (~bg_zero)

    alpha = np.full(solid_mask.shape, 255.0, dtype=np.float32)
    alpha[bg_zero] = 0.0

    out_rgb = rgbf.copy()

    # 3. Soft translucent alpha + screen unmultiply on exterior steam pixels.
    if np.any(steam_mask):
        s_level = rgb_max[steam_mask]
        denom = max(1.0, steam_peak - black_thresh)
        t = np.clip((s_level - black_thresh) / denom, 0.0, 1.0)
        # Gentle curve keeps wispy outer edges airy and prevents hard grey outlines.
        t_soft = np.power(t, 1.15) * steam_max_alpha
        alpha_steam = np.clip(t_soft, 0.0, 1.0)
        alpha[steam_mask] = alpha_steam * 255.0

        # Unmultiply observed color against black so steam doesn't turn dark grey on light BGs.
        safe_a = np.maximum(alpha_steam, 0.12)[:, None]
        unmult = np.clip(out_rgb[steam_mask] / safe_a, 0.0, 255.0)
        # Slightly clamp extreme dim noise boost.
        noise_fade = np.clip((s_level - black_thresh) / 14.0, 0.0, 1.0)[:, None]
        out_rgb[steam_mask] = unmult * noise_fade + out_rgb[steam_mask] * (1.0 - noise_fade)

    # 4. Crisp de-fringe rim where solid subject meets pure-black background (no steam).
    dilated_bg = ndimage.binary_dilation(bg_zero, iterations=defringe_radius)
    soft_band = dilated_bg & solid_mask & (dist <= soft_thresh) & (chroma <= max_chroma + 10)
    if np.any(soft_band):
        denom = max(1.0, soft_thresh - black_thresh)
        t = np.clip((dist[soft_band] - black_thresh) / denom, 0.0, 1.0)
        t = t * t * (3.0 - 2.0 * t)
        alpha[soft_band] = t * 255.0
        core_mask = solid_mask & (~soft_band)
        if np.any(core_mask):
            _, indices = ndimage.distance_transform_edt(~core_mask, return_indices=True)
            out_rgb[soft_band] = rgbf[indices[0][soft_band], indices[1][soft_band]]

    alpha_u8 = np.clip(np.rint(alpha), 0, 255).astype(np.uint8)
    out_rgb_u8 = np.clip(np.rint(out_rgb), 0, 255).astype(np.uint8)
    out_rgb_u8[alpha_u8 == 0] = 0

    if keep_all_solid:
        alpha_u8, out_rgb_u8 = _remove_corner_sparkle_watermark(alpha_u8, out_rgb_u8)

    rgba = np.empty((rgb.shape[0], rgb.shape[1], 4), dtype=np.uint8)
    rgba[:, :, :3] = out_rgb_u8
    rgba[:, :, 3] = alpha_u8
    return rgba


def build_static_pedestal_lock_mask(
    video_path: Path,
    *,
    fps: int,
    out_w: int,
    out_h: int,
    black_thresh: float,
    num_frames: int = 10,
    top_y_ratio: float = 0.46,
    debug_out: Path | None = None,
) -> np.ndarray:
    """Build a solid boolean lock mask for a stationary wooden tabletop/pedestal.

    Samples the first `num_frames` frames, restricts to y >= top_y_ratio * out_h,
    takes the union of pixels above `black_thresh`, keeps the largest component
    (the pedestal), and seals all wood-grain/shadow gaps via horizontal closing,
    hole-filling, and per-row horizontal span filling.
    """
    vf = f"fps={fps},scale={out_w}:-2:flags=lanczos"
    cmd = [
        "ffmpeg",
        "-hide_banner",
        "-loglevel",
        "error",
        "-i",
        str(video_path),
        "-vf",
        vf,
        "-frames:v",
        str(num_frames),
        "-f",
        "rawvideo",
        "-pix_fmt",
        "rgb24",
        "pipe:1",
    ]
    frame_bytes = out_w * out_h * 3
    proc = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    assert proc.stdout is not None

    union_fg = np.zeros((out_h, out_w), dtype=bool)
    read_count = 0
    while True:
        raw = proc.stdout.read(frame_bytes)
        if not raw or len(raw) < frame_bytes:
            break
        read_count += 1
        rgb = np.frombuffer(raw, dtype=np.uint8).reshape((out_h, out_w, 3)).astype(np.float32)
        dist = np.sqrt(np.sum(rgb * rgb, axis=2))
        union_fg |= dist > black_thresh

    stderr_out = proc.stderr.read().decode("utf-8", errors="replace") if proc.stderr else ""
    rc = proc.wait()
    if rc != 0:
        raise RuntimeError(f"ffmpeg failed ({rc}) building pedestal mask: {stderr_out.strip()}")

    top_y = int(round(out_h * top_y_ratio))
    roi = np.zeros((out_h, out_w), dtype=bool)
    roi[top_y:, :] = union_fg[top_y:, :]

    # Bridge dark wood-grain gaps and keep only the main pedestal component.
    roi = ndimage.binary_closing(roi, structure=_elliptical_struct(9, 25))
    roi = ndimage.binary_fill_holes(roi)
    labeled, num_features = ndimage.label(roi)
    if num_features > 0:
        counts = np.bincount(labeled.ravel())
        counts[0] = 0
        largest_lbl = int(np.argmax(counts))
        roi = labeled == largest_lbl if counts[largest_lbl] > 0 else np.zeros_like(roi)

    # Fill horizontal span on every row inside the pedestal silhouette so wood grain
    # and dark cast shadows have zero streaks or punch-out holes.
    lock_mask = np.zeros((out_h, out_w), dtype=bool)
    for y in range(top_y, out_h):
        xs = np.where(roi[y])[0]
        if xs.size >= 2:
            lock_mask[y, int(xs[0]):int(xs[-1]) + 1] = True

    if debug_out is not None:
        debug_out.parent.mkdir(parents=True, exist_ok=True)
        Image.fromarray((lock_mask.astype(np.uint8) * 255), mode="L").save(debug_out, format="PNG")
        print(
            f"[MASK] Saved {_safe_rel(debug_out)} "
            f"(frames={read_count}, coverage={lock_mask.mean() * 100:.1f}%)",
            flush=True,
        )

    return lock_mask


def _process_flood_frame(
    rgb: np.ndarray,
    out_path: Path,
    quality: int,
    black_thresh: float,
    soft_thresh: float,
    max_chroma: int,
    steam_mode: bool = False,
    steam_max_dist: float = 115.0,
    steam_peak: float = 135.0,
    steam_max_alpha: float = 0.85,
    keep_all_solid: bool = False,
    pedestal_lock_mask: np.ndarray | None = None,
) -> int:
    if steam_mode:
        rgba = remove_black_flood_steam_rgba(
            rgb,
            black_thresh=black_thresh,
            soft_thresh=soft_thresh,
            max_chroma=max_chroma,
            steam_max_dist=steam_max_dist,
            steam_peak=steam_peak,
            steam_max_alpha=steam_max_alpha,
            keep_all_solid=keep_all_solid,
        )
    else:
        rgba = remove_black_flood_rgba(
            rgb,
            black_thresh=black_thresh,
            soft_thresh=soft_thresh,
            max_chroma=max_chroma,
        )
        if pedestal_lock_mask is not None:
            # Lock pedestal/tabletop alpha to 100% solid and preserve original dark wood RGB
            # (skipping defringe inside the locked silhouette).
            rgba[pedestal_lock_mask, 3] = 255
            rgba[pedestal_lock_mask, :3] = rgb[pedestal_lock_mask]
        if keep_all_solid:
            a, r = _remove_corner_sparkle_watermark(rgba[:, :, 3], rgba[:, :, :3])
            rgba[:, :, :3] = r
            rgba[:, :, 3] = a
    return save_webp_rgba(rgba, out_path, quality)


def run_black_flood(
    video_path: Path,
    seq_dir: Path,
    *,
    fps: int,
    max_width: int,
    quality: int,
    black_thresh: float,
    soft_thresh: float,
    max_chroma: int,
    workers: int,
    steam_mode: bool = False,
    steam_max_dist: float = 115.0,
    steam_peak: float = 135.0,
    steam_max_alpha: float = 0.85,
    keep_all_solid: bool = False,
    pedestal_lock_mask: np.ndarray | None = None,
) -> tuple[int, int, list[str], int]:
    src_w, src_h = probe_video(video_path)
    out_w, out_h = compute_scaled_size(src_w, src_h, max_width)
    clear_seq_dir(seq_dir)

    vf = f"fps={fps},scale={out_w}:-2:flags=lanczos"
    cmd = [
        "ffmpeg",
        "-hide_banner",
        "-loglevel",
        "error",
        "-i",
        str(video_path),
        "-vf",
        vf,
        "-f",
        "rawvideo",
        "-pix_fmt",
        "rgb24",
        "pipe:1",
    ]
    frame_bytes = out_w * out_h * 3
    proc = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    assert proc.stdout is not None

    futures = []
    frame_idx = 0
    with ThreadPoolExecutor(max_workers=workers) as pool:
        while True:
            raw = proc.stdout.read(frame_bytes)
            if not raw or len(raw) < frame_bytes:
                break
            frame_idx += 1
            rgb = np.frombuffer(raw, dtype=np.uint8).reshape((out_h, out_w, 3)).copy()
            out_path = seq_dir / f"frame_{frame_idx:04d}.webp"
            futures.append(
                pool.submit(
                    _process_flood_frame,
                    rgb,
                    out_path,
                    quality,
                    black_thresh,
                    soft_thresh,
                    max_chroma,
                    steam_mode,
                    steam_max_dist,
                    steam_peak,
                    steam_max_alpha,
                    keep_all_solid,
                    pedestal_lock_mask,
                )
            )

    stderr_out = proc.stderr.read().decode("utf-8", errors="replace") if proc.stderr else ""
    rc = proc.wait()
    if rc != 0:
        raise RuntimeError(f"ffmpeg failed ({rc}) on {video_path.name}: {stderr_out.strip()}")

    total_bytes = sum(f.result() for f in futures)
    names = [f"frame_{i:04d}.webp" for i in range(1, frame_idx + 1)]
    return out_w, out_h, names, total_bytes


def make_checkerboard(w: int, h: int, cell: int = 16) -> Image.Image:
    """Light #F8F7F4 / #D8D6D0 checkerboard to expose transparency, halos & leaks."""
    yy, xx = np.indices((h, w))
    mask = ((xx // cell) + (yy // cell)) % 2 == 0
    arr = np.empty((h, w, 3), dtype=np.uint8)
    arr[mask] = (248, 247, 244)   # #F8F7F4
    arr[~mask] = (216, 214, 208)  # #D8D6D0
    return Image.fromarray(arr, mode="RGB")


def build_qa_sheet(
    out_dir: Path,
    manifest: dict[str, Any],
    qa_out: Path,
    bg_mode: str,
    selected_sequences: list[str],
    *,
    black_thresh: float,
    soft_thresh: float,
    max_chroma: int,
) -> None:
    target_samples: list[tuple[str, Path]] = []
    for seq_name in selected_sequences:
        seq_info = manifest.get("sequences", {}).get(seq_name)
        if not seq_info:
            continue
        frames = seq_info.get("frames", [])
        if not frames:
            continue
        if len(selected_sequences) == 1 and len(frames) >= 4:
            ratios = (0.10, 0.35, 0.65, 0.92)
        else:
            ratios = (0.25, 0.75)
        idxs = sorted({min(len(frames) - 1, max(0, int(round(r * (len(frames) - 1))))) for r in ratios})
        for idx in idxs:
            fname = frames[idx]
            target_samples.append((f"{seq_name}/{fname}", out_dir / seq_name / fname))

    samples = [(lbl, p) for lbl, p in target_samples if p.exists()]
    if not samples:
        raise RuntimeError("No sample frames available for QA sheet.")

    pad = 10
    col_gap = 6
    row_gap = 24
    header_h = 46
    # 3 columns per row, total width <= 1024px
    tile_w = 240
    first_im = Image.open(samples[0][1])
    tile_h = int(round(tile_w * (first_im.height / first_im.width)))
    cw = pad * 2 + 3 * tile_w + 2 * col_gap
    ch = header_h + len(samples) * (tile_h + row_gap) + pad

    canvas = Image.new("RGB", (cw, ch), (18, 18, 22))
    draw = ImageDraw.Draw(canvas)
    draw.text(
        (pad, 8),
        f"3-Mode Alpha QA - bg_mode={bg_mode} | black_thresh={black_thresh} soft_thresh={soft_thresh} chroma<={max_chroma}",
        fill=(240, 240, 244),
    )
    col_titles = [
        "1. #F8F7F4 / #D8D6D0 Checkerboard",
        "2. Raw Alpha Mask (White=Opaque)",
        "3. #0D0D10 Dark Website BG",
    ]
    for ci, title in enumerate(col_titles):
        cx = pad + ci * (tile_w + col_gap)
        draw.text((cx + 2, 26), title, fill=(195, 198, 208))

    for ri, (label, path) in enumerate(samples):
        im = Image.open(path).convert("RGBA")
        alpha_full = np.array(im.getchannel("A"))
        opaque_pct = float(np.mean(alpha_full >= 240) * 100.0)
        trans_pct = float(np.mean(alpha_full <= 15) * 100.0)

        resized = im.resize((tile_w, tile_h), Image.Resampling.LANCZOS)
        # Col 1: checkerboard
        c1 = make_checkerboard(tile_w, tile_h, cell=14)
        c1.paste(resized, (0, 0), resized)
        # Col 2: raw alpha mask
        a_ch = resized.getchannel("A")
        c2 = Image.merge("RGB", (a_ch, a_ch, a_ch))
        # Col 3: dark website bg #0D0D10
        c3 = Image.new("RGB", (tile_w, tile_h), (13, 13, 16))
        c3.paste(resized, (0, 0), resized)

        y = header_h + ri * (tile_h + row_gap)
        for ci, tile in enumerate((c1, c2, c3)):
            x = pad + ci * (tile_w + col_gap)
            canvas.paste(tile, (x, y))
            draw.rectangle([x, y, x + tile_w, y + tile_h], outline=(75, 78, 86), width=1)
        draw.text(
            (pad, y + tile_h + 5),
            f"{label}   opaque:{opaque_pct:.1f}%   transparent:{trans_pct:.1f}%",
            fill=(220, 222, 228),
        )

    qa_out.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(qa_out, format="PNG", optimize=True)
    print(f"[QA] Saved {_safe_rel(qa_out)} ({canvas.width}x{canvas.height})", flush=True)


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Build RGBA WebP scroll frames with fast pure-black background removal."
    )
    parser.add_argument(
        "--sequences",
        nargs="+",
        choices=list(VIDEO_SPECS.keys()),
        default=list(VIDEO_SPECS.keys()),
        help="Sequence names to process (default: all)",
    )
    parser.add_argument(
        "--bg-mode",
        choices=["ffmpeg_colorkey", "black_flood", "black_flood_steam"],
        default="black_flood_steam",
        help="Background removal mode (default: black_flood_steam)",
    )
    parser.add_argument("--fps", type=int, default=16, help="Output frame rate (default: 16)")
    parser.add_argument("--max-width", type=int, default=960, help="Max frame width in px (default: 960)")
    parser.add_argument("--quality", type=int, default=80, help="WebP quality 1-100 (default: 80)")
    parser.add_argument("--similarity", type=float, default=0.08, help="colorkey similarity (default: 0.08)")
    parser.add_argument("--blend", type=float, default=0.06, help="colorkey blend (default: 0.06)")
    parser.add_argument(
        "--black-thresh",
        type=float,
        default=12.0,
        help="RGB distance threshold from #000000 (default: 12.0)",
    )
    parser.add_argument(
        "--soft-thresh",
        type=float,
        default=24.0,
        help="Soft-halo de-fringe distance threshold (default: 24.0)",
    )
    parser.add_argument(
        "--max-chroma",
        type=int,
        default=14,
        help="Max RGB chroma (max-min) for bg/steam detection (default: 14)",
    )
    parser.add_argument(
        "--steam-max-dist",
        type=float,
        default=115.0,
        help="black_flood_steam RGB distance above which pixels are opaque subject (default: 115.0)",
    )
    parser.add_argument(
        "--steam-peak",
        type=float,
        default=135.0,
        help="black_flood_steam peak luminance for max steam alpha (default: 135.0)",
    )
    parser.add_argument(
        "--steam-max-alpha",
        type=float,
        default=0.85,
        help="black_flood_steam max opacity for exterior steam (default: 0.85)",
    )
    parser.add_argument(
        "--falling-split",
        type=float,
        default=0.65,
        help="Normalized split ratio for section2_apex_slowmo -> section3_bowl_land (default: 0.65)",
    )
    parser.add_argument(
        "--workers",
        type=int,
        default=max(2, os.cpu_count() or 4),
        help="Worker threads for Pillow WebP / black_flood processing",
    )
    parser.add_argument(
        "--lock-pedestal",
        action="store_true",
        help="Build and apply a static solid pedestal lock mask (auto-enabled for wooden_pedestal)",
    )
    parser.add_argument(
        "--static-lock-frames",
        type=int,
        default=10,
        help="Number of initial frames used to build the static pedestal lock mask (default: 10)",
    )
    parser.add_argument("--videos-dir", type=Path, default=DEFAULT_VIDEOS_DIR)
    parser.add_argument("--out-dir", type=Path, default=DEFAULT_OUT_DIR)
    parser.add_argument("--qa-out", type=Path, default=DEFAULT_QA_OUT)
    parser.add_argument("--skip-qa", action="store_true")
    args = parser.parse_args()

    t0 = time.perf_counter()
    args.out_dir.mkdir(parents=True, exist_ok=True)
    encoder_backend = "ffmpeg_libwebp" if (args.bg_mode == "ffmpeg_colorkey" and ffmpeg_has_libwebp()) else "ffmpeg_pipe_pillow_webp"
    selected_sequences = list(dict.fromkeys(args.sequences))
    print(
        f"[BUILD] sequences={selected_sequences} bg_mode={args.bg_mode} backend={encoder_backend} "
        f"fps={args.fps} max_width={args.max_width} quality={args.quality} workers={args.workers}",
        flush=True,
    )

    manifest_path = args.out_dir / "frames_manifest.json"
    existing_manifest: dict[str, Any] = {}
    if manifest_path.exists():
        try:
            existing_manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        except json.JSONDecodeError:
            existing_manifest = {}

    sequences: dict[str, Any] = dict(existing_manifest.get("sequences", {}))
    scroll_phases: dict[str, Any] = dict(existing_manifest.get("scroll_phases", {}))

    for seq_name in selected_sequences:
        filename = VIDEO_SPECS[seq_name]
        video_path = args.videos_dir / filename
        if not video_path.exists():
            print(f"[FAIL] Missing video: {video_path}", file=sys.stderr)
            return 1
        seq_dir = args.out_dir / seq_name
        ts = time.perf_counter()
        if args.bg_mode == "ffmpeg_colorkey":
            w, h, names, seq_bytes = run_ffmpeg_colorkey(
                video_path,
                seq_dir,
                fps=args.fps,
                max_width=args.max_width,
                quality=args.quality,
                similarity=args.similarity,
                blend=args.blend,
                workers=args.workers,
            )
        else:
            lock_mask = None
            if args.lock_pedestal or seq_name == "wooden_pedestal":
                src_w, src_h = probe_video(video_path)
                out_w, out_h = compute_scaled_size(src_w, src_h, args.max_width)
                debug_mask_path = args.qa_out.parent / f"{seq_name}_lock_mask_debug.png"
                lock_mask = build_static_pedestal_lock_mask(
                    video_path,
                    fps=args.fps,
                    out_w=out_w,
                    out_h=out_h,
                    black_thresh=args.black_thresh,
                    num_frames=args.static_lock_frames,
                    top_y_ratio=0.46,
                    debug_out=debug_mask_path,
                )
            w, h, names, seq_bytes = run_black_flood(
                video_path,
                seq_dir,
                fps=args.fps,
                max_width=args.max_width,
                quality=args.quality,
                black_thresh=args.black_thresh,
                soft_thresh=args.soft_thresh,
                max_chroma=args.max_chroma,
                workers=args.workers,
                steam_mode=(args.bg_mode == "black_flood_steam"),
                steam_max_dist=args.steam_max_dist,
                steam_peak=args.steam_peak,
                steam_max_alpha=args.steam_max_alpha,
                keep_all_solid=(seq_name in (
                    "food_dropping",
                    "ingredients_dropping",
                    "mossy_rock_island",
                    "vegan_bowl_turntable",
                    "wooden_pedestal",
                    "cooking_pot_turntable",
                    "ingredients_dropping_wine",
                    "wine_pouring_pot",
                )),
                pedestal_lock_mask=lock_mask,
            )
        dt = time.perf_counter() - ts
        sequences[seq_name] = {
            "source": filename,
            "bg_mode": args.bg_mode,
            "width": w,
            "height": h,
            "frame_count": len(names),
            "total_bytes": seq_bytes,
            "total_size_mb": round(seq_bytes / (1024 * 1024), 2),
            "elapsed_seconds": round(dt, 2),
            "frames": names,
        }
        print(
            f"[{seq_name}] OK | {len(names)} frames | {w}x{h} | "
            f"{seq_bytes / (1024 * 1024):.2f} MB | {dt:.2f}s",
            flush=True,
        )

    if "loop_360" in sequences:
        loop_count = sequences["loop_360"]["frame_count"]
        scroll_phases["hero_360"] = {
            "sequence": "loop_360",
            "start_frame": 0,
            "end_frame": max(0, loop_count - 1),
        }
    if "falling" in sequences:
        fall_count = sequences["falling"]["frame_count"]
        split_idx = min(max(1, int(round(fall_count * args.falling_split))), max(1, fall_count - 1))
        scroll_phases["section2_apex_slowmo"] = {
            "sequence": "falling",
            "start_frame": 0,
            "end_frame": split_idx - 1,
        }
        scroll_phases["section3_bowl_land"] = {
            "sequence": "falling",
            "start_frame": split_idx,
            "end_frame": max(0, fall_count - 1),
        }
    if "motion_end" in sequences:
        end_count = sequences["motion_end"]["frame_count"]
        scroll_phases["motion_end"] = {
            "sequence": "motion_end",
            "start_frame": 0,
            "end_frame": max(0, end_count - 1),
        }
    if "food_dropping" in sequences:
        drop_count = sequences["food_dropping"]["frame_count"]
        scroll_phases["food_dropping"] = {
            "sequence": "food_dropping",
            "start_frame": 0,
            "end_frame": max(0, drop_count - 1),
        }
    if "ingredients_dropping" in sequences:
        ing_count = sequences["ingredients_dropping"]["frame_count"]
        scroll_phases["ingredients_dropping"] = {
            "sequence": "ingredients_dropping",
            "start_frame": 0,
            "end_frame": max(0, ing_count - 1),
        }
    if "mossy_rock_island" in sequences:
        moss_count = sequences["mossy_rock_island"]["frame_count"]
        scroll_phases["mossy_rock_island"] = {
            "sequence": "mossy_rock_island",
            "start_frame": 0,
            "end_frame": max(0, moss_count - 1),
        }
    if "vegan_bowl_turntable" in sequences:
        turntable_count = sequences["vegan_bowl_turntable"]["frame_count"]
        scroll_phases["vegan_bowl_turntable"] = {
            "sequence": "vegan_bowl_turntable",
            "start_frame": 0,
            "end_frame": max(0, turntable_count - 1),
        }
    if "wooden_pedestal" in sequences:
        ped_count = sequences["wooden_pedestal"]["frame_count"]
        scroll_phases["wooden_pedestal"] = {
            "sequence": "wooden_pedestal",
            "start_frame": 0,
            "end_frame": max(0, ped_count - 1),
        }
    for _new_seq in ("cooking_pot_turntable", "ingredients_dropping_wine", "wine_pouring_pot"):
        if _new_seq in sequences:
            _cnt = sequences[_new_seq]["frame_count"]
            scroll_phases[_new_seq] = {
                "sequence": _new_seq,
                "start_frame": 0,
                "end_frame": max(0, _cnt - 1),
            }

    total_bytes = sum(int(info.get("total_bytes", 0)) for info in sequences.values())
    elapsed = time.perf_counter() - t0
    manifest: dict[str, Any] = {
        "version": 1,
        "bg_mode": args.bg_mode,
        "encoder_backend": encoder_backend,
        "fps": args.fps,
        "max_width": args.max_width,
        "quality": args.quality,
        "falling_split_ratio": args.falling_split,
        "total_bytes": total_bytes,
        "total_size_mb": round(total_bytes / (1024 * 1024), 2),
        "elapsed_seconds": round(elapsed, 2),
        "sequences": sequences,
        "scroll_phases": scroll_phases,
    }

    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(
        f"[DONE] Total: {total_bytes / (1024 * 1024):.2f} MB in {elapsed:.2f}s | "
        f"Manifest: {_safe_rel(manifest_path)}",
        flush=True,
    )

    if not args.skip_qa:
        build_qa_sheet(
            args.out_dir,
            manifest,
            args.qa_out,
            args.bg_mode,
            selected_sequences,
            black_thresh=args.black_thresh,
            soft_thresh=args.soft_thresh,
            max_chroma=args.max_chroma,
        )

    return 0


if __name__ == "__main__":
    sys.exit(main())
