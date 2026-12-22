#!/usr/bin/env python3
"""Build public/frames/autumn_manifest.json for the Autumn 3D showcase.

Strictly isolated to Autumn assets — never modifies frames_manifest.json or summer_manifest.json.
Scans:
  - public/frames/wooden_pedestal/
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Dict, List

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
FRAMES_DIR = ROOT / "public" / "frames"
OUTPUT_MANIFEST = FRAMES_DIR / "autumn_manifest.json"
SEQUENCE_NAMES = ("wooden_pedestal",)


def list_webp_frames(seq_dir: Path) -> List[Path]:
    return sorted(p for p in seq_dir.iterdir() if p.is_file() and p.suffix.lower() == ".webp")


def build_manifest() -> Dict:
    sequences: Dict[str, Dict] = {}
    total_bytes = 0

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

    manifest = {
        "version": 1,
        "season": "autumn",
        "total_frames": sum(s["frame_count"] for s in sequences.values()),
        "total_bytes": total_bytes,
        "total_size_mb": round(total_bytes / (1024 * 1024), 2),
        "sequences": sequences,
    }

    OUTPUT_MANIFEST.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    return manifest


if __name__ == "__main__":
    manifest = build_manifest()
    print(f"Wrote {OUTPUT_MANIFEST} ({manifest['total_frames']} frames, {manifest['total_size_mb']} MB)")
    for seq_name, info in manifest["sequences"].items():
        print(
            f"  {seq_name}: {info['frame_count']} frames, {info['width']}x{info['height']}, {info['total_size_mb']} MB"
        )
