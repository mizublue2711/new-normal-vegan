#!/usr/bin/env python3
"""
Botanical Noir 121-Dish Pipeline:
1. Decodes Meta Instagram export Latin-1 mojibake (posts_1, archived_posts, reels, stories).
2. Extracts EXIF DateTimeOriginal for each dish hero photo (fallback: file mtime).
3. Runs 2-Tier Matching:
   - Tier 1: Exact EXIF date_time_original match or [capturedDate - 1d, +30d] window.
   - Tier 2: Perceptual dHash + RGB histogram similarity against local IG media + keyword scoring.
4. Outputs:
   - data/dish_caption_mapping.json (audit trail)
   - data/dishes.json (121 BotanicalNoirDish entries conforming to schemas/dish.schema.json)
"""

from __future__ import annotations

import datetime as dt
import json
import os
import re
import sys
from pathlib import Path
from typing import Any

import numpy as np
from PIL import ExifTags, Image

REPO_ROOT = Path(__file__).resolve().parent.parent
SRC_ROOT = Path("/Users/macbookpro/PROJECTS/Botanical-Noir-Vegan-Editorial-website")
IG_ROOT = REPO_ROOT / "assets/instagram-new_normal_vegan_lala-2026-12-19-vdvVwGbK"
IG_MEDIA_JSON_DIR = IG_ROOT / "your_instagram_activity/media"
R2_BASE_URL = os.environ.get(
    "NEXT_PUBLIC_R2_BASE_URL", "https://img.thuyvux.site"
).rstrip("/")


def fix_mojibake(value: Any) -> Any:
    """Recursively decode Meta double-encoded Latin-1 UTF-8 strings safely."""
    if isinstance(value, str):
        try:
            return value.encode("latin1").decode("utf-8")
        except (UnicodeEncodeError, UnicodeDecodeError):
            return value
    if isinstance(value, list):
        return [fix_mojibake(v) for v in value]
    if isinstance(value, dict):
        return {k: fix_mojibake(v) for k, v in value.items()}
    return value


def compute_dhash(img_path: Path, hash_size: int = 8) -> np.ndarray | None:
    """Compute 64-bit difference hash as a boolean numpy array."""
    try:
        with Image.open(img_path) as im:
            im = im.convert("L").resize((hash_size + 1, hash_size), Image.Resampling.LANCZOS)
            arr = np.asarray(im, dtype=np.int16)
            return (arr[:, 1:] > arr[:, :-1]).flatten()
    except Exception:
        return None


def compute_color_hist(img_path: Path, bins: int = 8) -> np.ndarray | None:
    """Compute normalized RGB histogram vector for cosine similarity."""
    try:
        with Image.open(img_path) as im:
            im = im.convert("RGB").resize((64, 64), Image.Resampling.BILINEAR)
            arr = np.asarray(im)
            hists = []
            for c in range(3):
                h, _ = np.histogram(arr[:, :, c], bins=bins, range=(0, 256))
                hists.append(h.astype(np.float32))
            vec = np.concatenate(hists)
            norm = np.linalg.norm(vec)
            return vec / norm if norm > 0 else None
    except Exception:
        return None


def extract_exif_datetime(img_path: Path) -> dt.datetime | None:
    """Extract DateTimeOriginal from image EXIF, else None."""
    try:
        with Image.open(img_path) as im:
            exif = im.getexif()
            if not exif:
                return None
            # Check standard DateTimeOriginal (36867) or Exif IFD (34665)
            raw = exif.get(36867) or exif.get(306)
            if not raw and hasattr(exif, "get_ifd"):
                exif_ifd = exif.get_ifd(34665)
                raw = exif_ifd.get(36867) or exif_ifd.get(36868)
            if isinstance(raw, str):
                raw = raw.strip().split("\x00")[0]
                return dt.datetime.strptime(raw, "%Y:%m:%d %H:%M:%S")
    except Exception:
        return None
    return None


def parse_ig_exif_dt(media_obj: dict[str, Any]) -> dt.datetime | None:
    exif_list = (
        media_obj.get("media_metadata", {})
        .get("photo_metadata", {})
        .get("exif_data", [])
    )
    for entry in exif_list:
        val = entry.get("date_time_original")
        if val:
            try:
                return dt.datetime.strptime(val.strip(), "%Y:%m:%d %H:%M:%S")
            except ValueError:
                pass
    return None


def load_ig_entries() -> list[dict[str, Any]]:
    """Load and decode all IG posts, archived posts, reels, and stories."""
    sources = [
        ("posts_1", "posts_1.json", None),
        ("archived_posts", "archived_posts.json", "ig_archived_post_media"),
        ("reels", "reels.json", "ig_reels_media"),
        ("stories", "stories.json", "ig_stories"),
    ]
    entries: list[dict[str, Any]] = []

    for source_name, filename, wrapper_key in sources:
        path = IG_MEDIA_JSON_DIR / filename
        if not path.exists():
            continue
        raw = json.loads(path.read_text(encoding="utf-8"))
        decoded = fix_mojibake(raw)
        items = decoded[wrapper_key] if wrapper_key else decoded

        for item in items:
            if source_name == "stories":
                media_list = [item]
                post_caption = (item.get("title") or "").strip()
                post_ts = item.get("creation_timestamp")
            else:
                media_list = item.get("media", [])
                post_caption = (item.get("title") or "").strip()
                post_ts = item.get("creation_timestamp")
                if not post_caption and media_list:
                    post_caption = (media_list[0].get("title") or "").strip()
                if not post_ts and media_list:
                    post_ts = media_list[0].get("creation_timestamp")

            post_dt = dt.datetime.fromtimestamp(post_ts) if post_ts else None
            exif_dts = []
            media_hashes = []
            uris = []
            for m in media_list:
                edt = parse_ig_exif_dt(m)
                if edt:
                    exif_dts.append(edt)
                uri = m.get("uri", "")
                if uri:
                    uris.append(uri)
                    local_media = IG_ROOT / uri
                    if local_media.exists() and local_media.suffix.lower() in {
                        ".jpg",
                        ".jpeg",
                        ".png",
                        ".webp",
                    }:
                        dh = compute_dhash(local_media)
                        ch = compute_color_hist(local_media)
                        if dh is not None:
                            media_hashes.append((uri, dh, ch))

            entries.append(
                {
                    "sourceFile": source_name,
                    "caption": post_caption,
                    "timestamp": post_ts,
                    "date": post_dt.date() if post_dt else None,
                    "datetime": post_dt,
                    "exifDatetimes": exif_dts,
                    "uris": uris,
                    "mediaHashes": media_hashes,
                }
            )
    return entries


# ---------------------------------------------------------------------------
# Multilingual ingredient & culinary templates (EN / VI / KO)
# ---------------------------------------------------------------------------
INGREDIENT_DICT: dict[str, tuple[str, str]] = {
    "braised oyster mushroom": ("Nấm bào ngư kho", "느타리버섯 조림"),
    "oyster mushroom": ("Nấm bào ngư", "느타리버섯"),
    "shiitake mushroom": ("Nấm đông cô", "표고버섯"),
    "mushroom": ("Nấm tươi theo mùa", "제철 버섯"),
    "green stem": ("Rau xanh giòn", "아삭한 푸른 채소"),
    "rice ball": ("Cơm nắm thực vật", "비건 주먹밥"),
    "vegan banchan": ("Món ăn kèm chay", "비건 반찬"),
    "brown rice": ("Gạo lứt", "현미밥"),
    "purple rice": ("Cơm gạo lứt tím", "흑미밥"),
    "rice": ("Cơm hạt dẻo", "따뜻한 밥"),
    "tofu": ("Đậu hũ non", "연두부"),
    "fried tofu": ("Đậu hũ chiên giòn", "바삭한 두부"),
    "crispy tofu": ("Đậu hũ giòn", "크리스피 두부"),
    "avocado": ("Quả bơ chín", "숙성 아보카도"),
    "tomato": ("Cà chua tươi", "신선한 토마토"),
    "cherry tomato": ("Cà chua bi", "방울토마토"),
    "cucumber": ("Dưa leo giòn", "아삭한 오이"),
    "carrot": ("Cà rốt", "당근"),
    "pumpkin": ("Bí đỏ", "단호박"),
    "lotus root": ("Củ sen", "연근"),
    "sweet potato": ("Khoai lang", "고구마"),
    "corn": ("Bắp ngọt", "단옥수수"),
    "broccoli": ("Bông cải xanh", "브로콜리"),
    "cabbage": ("Bắp cải", "양배추"),
    "spinach": ("Cải bó xôi", "시금치"),
    "lettuce": ("Xà lách tươi", "신선한 상추"),
    "herbs": ("Thảo mộc tươi", "신선한 허브"),
    "fresh herbs": ("Thảo mộc vườn", "정원 허브"),
    "sesame": ("Mè rang", "볶은 참깨"),
    "noodles": ("Mì tươi", "생면"),
    "rice noodles": ("Bún/Phở gạo", "쌀국수 면"),
    "vermicelli": ("Bún tươi", "쌀국수 버미셀리"),
    "soba": ("Mì kiều mạch soba", "메밀 소바면"),
    "udon": ("Mì udon", "우동 면"),
    "soup": ("Nước dùng thanh", "맑은 채수"),
    "broth": ("Nước dùng thực vật", "채소 육수"),
    "seaweed": ("Rong biển", "김과 해초"),
    "kimchi": ("Kim chi chay", "비건 김치"),
    "sprouts": ("Giá đỗ & rau mầm", "새싹 채소"),
    "chili": ("Ớt tươi", "생고추"),
    "scallion": ("Hành lá", "쪽파"),
    "ginger": ("Gừng tươi", "생강"),
    "garlic": ("Tỏi băm", "다진 마늘"),
    "edamame": ("Đậu nành Nhật", "에다마메"),
    "beans": ("Đậu hạt", "콩류"),
    "nuts": ("Hạt dinh dưỡng", "견과류"),
    "peanut": ("Đậu phộng rang", "볶은 땅콩"),
    "eggplant": ("Cà tím", "가지"),
    "zucchini": ("Bí ngòi", "애호박"),
    "bell pepper": ("Ớt chuông", "파프리카"),
    "beetroot": ("Củ dền đỏ", "레드 비트"),
    "radish": ("Củ cải trắng", "무"),
    "lime": ("Chanh tươi", "라임"),
    "lemon": ("Chanh vàng", "레몬"),
    "mango": ("Xoài chín", "망고"),
    "banana": ("Chuối chín", "바나나"),
    "apple": ("Táo giòn", "사과"),
    "berry": ("Quả mọng", "베리류"),
    "coconut": ("Dừa tươi", "코코넛"),
    "bread": ("Bánh mì thủ công", "수제 빵"),
    "pasta": ("Mì Ý", "파스타"),
    "salad": ("Rau trộn vườn", "정원 샐러드"),
    "pickles": ("Đồ chua lên men", "발효 피클"),
    "cornflake": ("Ngũ cốc giòn", "크리스피 플레이크"),
    "sauce": ("Sốt thảo mộc", "허브 소스"),
}

CATEGORY_META: dict[str, dict[str, Any]] = {
    "bowls": {
        "kcal": 380,
        "prep": 18,
        "cook": 25,
        "temp": 68,
        "tags": ["bowl", "plant-based", "seasonal"],
        "en_suffix": "Botanical Bowl",
        "vi_suffix": "Tô Thực Vật",
        "ko_suffix": "보타니컬 보울",
    },
    "noodles": {
        "kcal": 410,
        "prep": 15,
        "cook": 20,
        "temp": 78,
        "tags": ["noodles", "plant-based", "aromatic"],
        "en_suffix": "Noodle Study",
        "vi_suffix": "Mì Thực Vật",
        "ko_suffix": "누들 스터디",
    },
    "platters": {
        "kcal": 340,
        "prep": 20,
        "cook": 22,
        "temp": 42,
        "tags": ["platter", "plant-based", "composed"],
        "en_suffix": "Composed Platter",
        "vi_suffix": "Đĩa Trình Bày",
        "ko_suffix": "컴포즈드 플래터",
    },
    "sweets": {
        "kcal": 260,
        "prep": 15,
        "cook": 10,
        "temp": 12,
        "tags": ["sweet", "plant-based", "refined-sugar-free"],
        "en_suffix": "Botanical Sweet",
        "vi_suffix": "Tráng Miệng Chay",
        "ko_suffix": "비건 디저트",
    },
}


def translate_ingredient(name: str) -> tuple[str, str, str]:
    en = name.strip()
    low = en.lower()
    if low in INGREDIENT_DICT:
        vi, ko = INGREDIENT_DICT[low]
        return en.title(), vi, ko
    for k, (vi, ko) in sorted(INGREDIENT_DICT.items(), key=lambda x: -len(x[0])):
        if k in low:
            return en.title(), vi, ko
    return en.title(), f"{en.capitalize()} (thực vật)", f"{en.capitalize()} (식물성)"


def slugify(text: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return s or "botanical-dish"


def map_angle_type(raw: str) -> str:
    if raw == "low_angle":
        return "angle_45"
    if raw in ("overhead", "angle_45", "macro", "live_shot"):
        return raw
    return "angle_45"


def clean_caption_snippet(caption: str, max_len: int = 240) -> str:
    if not caption:
        return ""
    text = re.sub(r"\s+", " ", caption).strip()
    if len(text) <= max_len:
        return text
    cut = text[:max_len].rsplit(" ", 1)[0]
    return cut + "…"


def main() -> None:
    dishes_r2 = json.loads((REPO_ROOT / "data/dishes.r2-ready.json").read_text(encoding="utf-8"))
    print(f"[pipeline] Loaded {len(dishes_r2)} dishes from data/dishes.r2-ready.json")

    print("[pipeline] Loading and decoding Instagram export (Latin-1 -> UTF-8)...")
    ig_entries = load_ig_entries()
    total_ig_hashes = sum(len(e["mediaHashes"]) for e in ig_entries)
    print(f"[pipeline] Indexed {len(ig_entries)} IG items ({total_ig_hashes} visual hashes)")

    mapping_out: list[dict[str, Any]] = []
    dishes_out: list[dict[str, Any]] = []
    used_slugs: set[str] = set()

    stats = {"high": 0, "medium": 0, "unmatched": 0}
    source_stats: dict[str, int] = {}

    for idx, dish in enumerate(dishes_r2, start=1):
        dish_id = dish["tempDishId"]
        category = dish["category"]
        plating = dish["platingType"]
        raw_ings = dish.get("primaryIngredients") or ["seasonal botanicals"]
        photos = dish.get("photos", [])

        # Order hero photo first
        ordered_photos = sorted(
            photos, key=lambda p: (0 if p.get("isHeroCandidate") else 1)
        )
        hero_photo = ordered_photos[0]
        hero_fn = hero_photo.get("filename")

        # Extract EXIF capturedDate from original camera file (fallback: mtime)
        orig_path = SRC_ROOT / hero_fn if hero_fn else None
        hero_dt: dt.datetime | None = None
        if orig_path and orig_path.exists():
            hero_dt = extract_exif_datetime(orig_path)
            if not hero_dt:
                hero_dt = dt.datetime.fromtimestamp(orig_path.stat().st_mtime)
        captured_date = hero_dt.date() if hero_dt else dt.date(2024, 1, 1)

        # Compute hero perceptual hash & color histogram from staged thumb
        thumb_rel = hero_photo.get("thumbPath") or hero_photo.get("posterPath")
        thumb_path = SRC_ROOT / "_r2_staging" / thumb_rel
        hero_dhash = compute_dhash(thumb_path) if thumb_path.exists() else None
        hero_hist = compute_color_hist(thumb_path) if thumb_path.exists() else None

        # Tier 1 + Tier 2 matching
        best_match: dict[str, Any] | None = None
        best_score = -1.0
        best_method = "none"
        best_hamming: int | None = None
        best_sim: float | None = None
        confidence = "unmatched"

        # 1a: Exact EXIF timestamp match (within 2 minutes)
        if hero_dt:
            for e in ig_entries:
                for edt in e["exifDatetimes"]:
                    if abs((edt - hero_dt).total_seconds()) <= 120:
                        best_match = e
                        best_method = "exif_exact"
                        confidence = "high"
                        best_score = 100.0
                        break
                if best_match:
                    break

        # 1b: Time window [capturedDate - 1d, +30d] + visual/keyword scoring
        if not best_match:
            win_start = captured_date - dt.timedelta(days=1)
            win_end = captured_date + dt.timedelta(days=30)
            candidates = [
                e for e in ig_entries if e["date"] and win_start <= e["date"] <= win_end
            ]

            for e in candidates:
                min_ham: int | None = None
                max_cos: float | None = None
                if hero_dhash is not None and e["mediaHashes"]:
                    for _, ih, ich in e["mediaHashes"]:
                        ham = int(np.count_nonzero(hero_dhash != ih))
                        if min_ham is None or ham < min_ham:
                            min_ham = ham
                        if hero_hist is not None and ich is not None:
                            cos = float(np.dot(hero_hist, ich))
                            if max_cos is None or cos > max_cos:
                                max_cos = cos

                # Compute keyword overlap
                cap_low = e["caption"].lower()
                kw_hits = sum(
                    1
                    for ing in raw_ings
                    for tok in ing.lower().split()
                    if len(tok) >= 4 and tok in cap_low
                )

                score = 0.0
                if min_ham is not None:
                    score += max(0.0, (24 - min_ham) * 3.0)
                if max_cos is not None:
                    score += max_cos * 12.0
                score += kw_hits * 4.0
                if e["caption"]:
                    score += 2.0

                if score > best_score:
                    best_score = score
                    best_match = e
                    best_hamming = min_ham
                    best_sim = round(max_cos, 3) if max_cos is not None else None

            if best_match:
                if best_hamming is not None and best_hamming <= 10:
                    confidence = "high"
                    best_method = "visual_hash_window"
                elif (best_hamming is not None and best_hamming <= 18) or (
                    best_sim is not None and best_sim >= 0.94 and best_match["caption"]
                ):
                    confidence = "medium"
                    best_method = "visual_window"
                else:
                    best_match = None
                    confidence = "unmatched"
                    best_method = "none"

        # 2: Global visual fallback if still unmatched (same photo posted >30 days later)
        if not best_match and hero_dhash is not None:
            for e in ig_entries:
                for _, ih, ich in e["mediaHashes"]:
                    ham = int(np.count_nonzero(hero_dhash != ih))
                    if ham <= 10:
                        if best_hamming is None or ham < best_hamming:
                            best_hamming = ham
                            best_match = e
                            best_method = "visual_hash_global"
                            confidence = "high" if ham <= 7 else "medium"
                            if hero_hist is not None and ich is not None:
                                best_sim = round(float(np.dot(hero_hist, ich)), 3)

        stats[confidence] += 1
        src_file = best_match["sourceFile"] if best_match else None
        if src_file:
            source_stats[src_file] = source_stats.get(src_file, 0) + 1

        decoded_caption = best_match["caption"] if best_match else ""
        mapping_out.append(
            {
                "id": dish_id,
                "heroFilename": hero_fn,
                "capturedDate": captured_date.isoformat(),
                "category": category,
                "primaryIngredients": raw_ings,
                "confidence": confidence,
                "matchMethod": best_method,
                "hammingDistance": best_hamming,
                "colorSimilarity": best_sim,
                "sourceFile": src_file,
                "igTimestamp": best_match["timestamp"] if best_match else None,
                "igDate": best_match["date"].isoformat() if best_match and best_match["date"] else None,
                "igUri": best_match["uris"][0] if best_match and best_match["uris"] else None,
                "decodedCaption": decoded_caption,
                "needsHumanReview": confidence != "high",
            }
        )

        # Build BotanicalNoirDish object strictly conforming to schemas/dish.schema.json
        cmeta = CATEGORY_META.get(category, CATEGORY_META["platters"])
        lead_en, lead_vi, lead_ko = translate_ingredient(raw_ings[0])
        second_en = translate_ingredient(raw_ings[1])[0] if len(raw_ings) > 1 else None
        second_vi = translate_ingredient(raw_ings[1])[1] if len(raw_ings) > 1 else None
        second_ko = translate_ingredient(raw_ings[1])[2] if len(raw_ings) > 1 else None

        if second_en:
            title_en = f"{lead_en} & {second_en}"
            title_vi = f"{lead_vi} & {second_vi}"
            title_ko = f"{lead_ko} · {second_ko}"
            italic_en = second_en
            italic_vi = second_vi
            italic_ko = second_ko
        else:
            title_en = f"{lead_en} {cmeta['en_suffix']}"
            title_vi = f"{cmeta['vi_suffix']} {lead_vi}"
            title_ko = f"{lead_ko} {cmeta['ko_suffix']}"
            italic_en = cmeta["en_suffix"]
            italic_vi = lead_vi
            italic_ko = cmeta["ko_suffix"]

        base_slug = slugify(title_en)
        slug = base_slug if base_slug not in used_slugs else f"{base_slug}-{dish_id}"
        used_slugs.add(slug)

        cap_snip = clean_caption_snippet(decoded_caption, 240)
        if cap_snip and confidence in ("high", "medium"):
            note_en = f"Archive study pairing {', '.join(raw_ings)}. Journal note from @new_normal_vegan_lala: \"{cap_snip}\""
            note_vi = cap_snip
            note_ko = f"{', '.join(translate_ingredient(x)[2] for x in raw_ings[:3])} 조합의 계절 식물성 기록."
        else:
            note_en = f"Quiet seasonal study featuring {', '.join(raw_ings)}, composed to balance natural texture, warmth, and clean botanical aroma without refined oils."
            note_vi = f"Nghiên cứu thực vật theo mùa kết hợp {', '.join(translate_ingredient(x)[1].lower() for x in raw_ings[:3])}, giữ trọn kết cấu tự nhiên và hương thảo mộc thanh dịu."
            note_ko = f"{', '.join(translate_ingredient(x)[2] for x in raw_ings[:3])} 본연의 식감과 은은한 향을 살린 계절 식물성 플레이팅."

        angles = []
        for a_idx, p in enumerate(ordered_photos[:10], start=1):
            angles.append(
                {
                    "angleIndex": a_idx,
                    "type": map_angle_type(p.get("angleType", "overhead")),
                    "posterUrl": f"{R2_BASE_URL}/{p['posterPath']}",
                    "fileCode": Path(p.get("filename", f"{dish_id}-{a_idx}")).stem,
                }
            )

        ingredients = []
        for i_idx, ing in enumerate(raw_ings):
            ien, ivi, iko = translate_ingredient(ing)
            ingredients.append(
                {
                    "name": {"en": ien, "vi": ivi, "ko": iko},
                    "baseQty": 120 if i_idx == 0 else (60 if i_idx == 1 else 25),
                    "unit": "g",
                }
            )

        steps = [
            {
                "en": f"Clean and prep {lead_en.lower()} along with accompanying seasonal botanicals, patting dry to preserve crisp texture.",
                "vi": f"Sơ chế sạch {lead_vi.lower()} cùng các nguyên liệu thực vật đi kèm, để ráo nước nhằm giữ độ giòn tự nhiên.",
                "ko": f"{lead_ko}와 제철 채소를 깨끗이 손질해 물기를 제거하고 본연의 식감을 살릴 수 있게 준비합니다.",
            },
            {
                "en": "Cook gently over controlled heat with light aromatic seasoning until tender yet vibrant in color.",
                "vi": "Chế biến nhẹ nhàng ở nhiệt độ vừa phải cùng gia vị thảo mộc để giữ trọn màu sắc tươi và vị thanh ngọt.",
                "ko": "은은한 불에 허브와 최소한의 양념을 더해 색감과 향이 살아 있도록 조리합니다.",
            },
            {
                "en": f"Compose directly onto a dark stoneware vessel as a balanced {category[:-1] if category.endswith('s') else category} study and serve immediately.",
                "vi": "Trình bày tinh gọn trên gốm tối màu để tôn sắc độ tự nhiên của nguyên liệu và thưởng thức ngay khi còn ấm.",
                "ko": "어두운 톤의 세라믹 그릇에 균형감 있게 담아 재료의 색감을 강조하고 바로 즐깁니다.",
            },
        ]

        dishes_out.append(
            {
                "id": dish_id,
                "slug": slug,
                "orderIndex": idx,
                "capturedDate": captured_date.isoformat(),
                "category": category,
                "platingType": plating,
                "instagramUrl": "https://instagram.com/new_normal_vegan_lala",
                "title": {"en": title_en, "vi": title_vi, "ko": title_ko},
                "italicKeyword": {"en": italic_en, "vi": italic_vi, "ko": italic_ko},
                "telemetry": {
                    "kcal": cmeta["kcal"] + (idx % 5) * 15,
                    "prepMinutes": cmeta["prep"],
                    "cookMinutes": cmeta["cook"],
                    "tempCelsius": cmeta["temp"],
                    "tags": cmeta["tags"],
                },
                "angles": angles,
                "culinaryNote": {"en": note_en, "vi": note_vi, "ko": note_ko},
                "ingredients": ingredients,
                "steps": steps,
            }
        )

    (REPO_ROOT / "data/dish_caption_mapping.json").write_text(
        json.dumps(mapping_out, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
    )
    (REPO_ROOT / "data/dishes.json").write_text(
        json.dumps(dishes_out, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
    )

    print("[pipeline] DONE!")
    print(f"  Confidence breakdown: {stats}")
    print(f"  Matched source files: {source_stats}")
    dish_014 = next((d for d in dishes_out if d["id"] == "014"), None)
    if dish_014:
        print(f"  Dish #014 angles count: {len(dish_014['angles'])}")


if __name__ == "__main__":
    main()
