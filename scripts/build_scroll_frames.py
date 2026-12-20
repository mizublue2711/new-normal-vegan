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

ROOT = Path(__file__).resolve().parents[3]
PROJECT_DIR = ROOT / "projects" / "vegan-3D-website"
DEFAULT_VIDEOS_DIR = PROJECT_DIR / "assets" / "videos"
DEFAULT_OUT_DIR = PROJECT_DIR / "public" / "frames"
DEFAULT_QA_OUT = ROOT / "out" / "vegan-3D-website" / "qa_sheets" / "qa_alpha_check.png"

VIDEO_SPECS: dict[str, str] = {
    "loop_360": "360 motion loop.mp4",
    "falling": "falling motion.mp4",
}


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


def _process_flood_frame(
    rgb: np.ndarray,
    out_path: Path,
    quality: int,
    black_thresh: float,
    soft_thresh: float,
    max_chroma: int,
) -> int:
    rgba = remove_black_flood_rgba(
        rgb,
        black_thresh=black_thresh,
        soft_thresh=soft_thresh,
        max_chroma=max_chroma,
    )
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


def build_qa_sheet(out_dir: Path, manifest: dict[str, Any], qa_out: Path, bg_mode: str) -> None:
    target_samples = [
        ("loop_360/frame_0041.webp", out_dir / "loop_360" / "frame_0041.webp"),
        ("loop_360/frame_0119.webp", out_dir / "loop_360" / "frame_0119.webp"),
        ("falling/frame_0056.webp", out_dir / "falling" / "frame_0056.webp"),
        ("falling/frame_0135.webp", out_dir / "falling" / "frame_0135.webp"),
    ]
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
        f"3-Mode Alpha QA — bg_mode={bg_mode} | black_thresh=14.0 soft_thresh=24.0 chroma<=14",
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
    print(f"[QA] Saved {qa_out.relative_to(ROOT)} ({canvas.width}x{canvas.height})", flush=True)


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Build RGBA WebP scroll frames with fast pure-black background removal."
    )
    parser.add_argument(
        "--bg-mode",
        choices=["ffmpeg_colorkey", "black_flood"],
        default="black_flood",
        help="Background removal mode (default: black_flood)",
    )
    parser.add_argument("--fps", type=int, default=16, help="Output frame rate (default: 16)")
    parser.add_argument("--max-width", type=int, default=960, help="Max frame width in px (default: 960)")
    parser.add_argument("--quality", type=int, default=80, help="WebP quality 1-100 (default: 80)")
    parser.add_argument("--similarity", type=float, default=0.08, help="colorkey similarity (default: 0.08)")
    parser.add_argument("--blend", type=float, default=0.06, help="colorkey blend (default: 0.06)")
    parser.add_argument(
        "--black-thresh",
        type=float,
        default=14.0,
        help="black_flood RGB distance threshold from #000000 (default: 14.0)",
    )
    parser.add_argument(
        "--soft-thresh",
        type=float,
        default=24.0,
        help="black_flood soft-halo de-fringe distance threshold (default: 24.0)",
    )
    parser.add_argument(
        "--max-chroma",
        type=int,
        default=14,
        help="black_flood max RGB chroma (max-min) for bg seed/fill (default: 14)",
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
    parser.add_argument("--videos-dir", type=Path, default=DEFAULT_VIDEOS_DIR)
    parser.add_argument("--out-dir", type=Path, default=DEFAULT_OUT_DIR)
    parser.add_argument("--qa-out", type=Path, default=DEFAULT_QA_OUT)
    parser.add_argument("--skip-qa", action="store_true")
    args = parser.parse_args()

    t0 = time.perf_counter()
    args.out_dir.mkdir(parents=True, exist_ok=True)
    encoder_backend = "ffmpeg_libwebp" if (args.bg_mode == "ffmpeg_colorkey" and ffmpeg_has_libwebp()) else "ffmpeg_pipe_pillow_webp"
    print(
        f"[BUILD] bg_mode={args.bg_mode} backend={encoder_backend} fps={args.fps} "
        f"max_width={args.max_width} quality={args.quality} workers={args.workers}",
        flush=True,
    )

    sequences: dict[str, Any] = {}
    total_bytes = 0

    for seq_name, filename in VIDEO_SPECS.items():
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
            )
        dt = time.perf_counter() - ts
        total_bytes += seq_bytes
        sequences[seq_name] = {
            "source": filename,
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

    loop_count = sequences["loop_360"]["frame_count"]
    fall_count = sequences["falling"]["frame_count"]
    split_idx = min(max(1, int(round(fall_count * args.falling_split))), max(1, fall_count - 1))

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
        "scroll_phases": {
            "hero_360": {
                "sequence": "loop_360",
                "start_frame": 0,
                "end_frame": max(0, loop_count - 1),
            },
            "section2_apex_slowmo": {
                "sequence": "falling",
                "start_frame": 0,
                "end_frame": split_idx - 1,
            },
            "section3_bowl_land": {
                "sequence": "falling",
                "start_frame": split_idx,
                "end_frame": max(0, fall_count - 1),
            },
        },
    }

    manifest_path = args.out_dir / "frames_manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(
        f"[DONE] Total: {total_bytes / (1024 * 1024):.2f} MB in {elapsed:.2f}s | "
        f"Manifest: {manifest_path.relative_to(ROOT)}",
        flush=True,
    )

    if not args.skip_qa:
        build_qa_sheet(args.out_dir, manifest, args.qa_out, args.bg_mode)

    return 0


if __name__ == "__main__":
    sys.exit(main())
