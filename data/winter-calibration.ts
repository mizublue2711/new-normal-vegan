/**
 * Winter Mulled Wine Pot & Linen Cloth normalized coordinate calibration.
 * Measured directly via Python/Pillow + NumPy diff against:
 * - public/images/mulled-wine.png (2720×1530, 16:9 RGBA reference composition)
 * - public/images/winter-table/0..5-*.webp (1920×1080, exact 16:9 RGBA layers)
 * - public/frames/wine_pouring_pot/frame_0001..0079.webp (960×1708, RGBA)
 * - public/frames/ingredients_dropping_wine/frame_0001..0079.webp (960×1708, RGBA)
 * - public/frames/cooking_pot_turntable/frame_0001..0079.webp (960×1708, RGBA)
 */

export const WINTER_CALIBRATION = {
  hudHeaderHeightPx: 56,
  minTopClearancePx: 14,
  frame: {
    width: 960,
    height: 1708,
  },
  tableCanvas: {
    width: 1920,
    height: 1080,
    aspect: 1920 / 1080, // 16:9
  },
  /** Target pot seating footprint on 1-linen-cloth.webp (exact 1:1 match to mulled-wine.png).
   *  Measured via Python/Pillow + NCC using the FULL pot-with-handles bounding box on BOTH
   *  mulled-wine.png (1920x1080: 472x314px at (659,340)->(1131,654)) and
   *  cooking_pot_turntable/frame_0079.webp (960x1708: 685x455px at (188,921)->(872,1375)).
   */
  linenTarget: {
    potCenterU: 0.4661,
    potBottomV: 0.6056,
    potBodyWidthRatio: 0.2458,
    clothBbox: { uMin: 0.3279, uMax: 0.6066, vMin: 0.4235, vMax: 0.698 },
  },
  /** Best front-facing resting frame index inside cooking_pot_turntable (0..78). */
  restingTurntableIndex: 78,
  sequences: {
    winePouring: {
      frameCount: 79,
      baseStart: { u: 0.5667, v: 0.8823 },
      baseMid: { u: 0.5667, v: 0.8372 },
      baseEnd: { u: 0.5635, v: 0.815 },
      bodyWidthRatio: 0.4437,
      topV: 0.15,
    },
    ingredientsDropping: {
      frameCount: 79,
      baseStart: { u: 0.5349, v: 0.9842 },
      baseMid: { u: 0.5354, v: 0.9415 },
      baseEnd: { u: 0.5437, v: 0.8952 },
      bodyWidthRatio: 0.624,
      topV: 0.02,
    },
    cookingTurntable: {
      frameCount: 79,
      baseStart: { u: 0.5245, v: 0.8829 },
      baseMid: { u: 0.4948, v: 0.8355 },
      baseEnd: { u: 0.5521, v: 0.805 },
      bodyWidthRatio: 0.7833,
      restingBodyWidthRatio: 0.7135,
      rimV: 0.5544,
    },
  },
} as const;

export interface WinterPotAnchor {
  act: 1 | 2 | 3;
  sequence: 'wine_pouring_pot' | 'ingredients_dropping_wine' | 'cooking_pot_turntable';
  localIndex: number;
  unifiedIndex: number;
  /** Normalized pot base center (u, v) in the 960×1708 frame. */
  potU: number;
  potV: number;
  /** Normalized solid pot body width ratio in the 960×1708 frame. */
  potBodyWidthRatio: number;
  /** Normalized pot rim top v (for steam spawn coordinates). */
  rimV: number;
}

export interface WinterTableRect {
  drawW: number;
  drawH: number;
  offsetX: number;
  offsetY: number;
  mode: 'cover' | 'contain';
}

export interface WinterLandingSolution {
  progress: number;
  anchor: WinterPotAnchor;
  table: WinterTableRect;
  /** Exact screen-space landing point on 1-linen-cloth.webp. */
  linenScreenX: number;
  linenScreenY: number;
  targetPotBodyScreenW: number;
  /** Unscaled base frame draw box (960×1708) centered at viewport center. */
  potDrawW: number;
  potDrawH: number;
  /** Exact landed transform (Act 2 end / Act 3) producing Δ = 0.00px. */
  landScale: number;
  landTx: number;
  landTy: number;
  /** Active blended transform (Act 1 solo hero -> Act 2 landing -> Act 3 locked). */
  activeScale: number;
  activeTx: number;
  activeTy: number;
  /** Residual alignment error in px when seated (target: 0.00px). */
  deltaPx: number;
  /** Elliptical contact shadow beneath the pot base on the linen cloth. */
  shadowWidthPx: number;
  shadowHeightPx: number;
  /** Pot rim screen-space coordinates for Act 3 steam in WinterEmbersLayer. */
  rimScreenX: number;
  rimScreenY: number;
  rimWidthPx: number;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / Math.max(0.0001, edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/** Piecewise linear interpolation across start (0), mid (0.5), end (1). */
function lerp3(start: number, mid: number, end: number, t: number): number {
  const ct = clamp01(t);
  if (ct <= 0.5) return lerp(start, mid, ct * 2);
  return lerp(mid, end, (ct - 0.5) * 2);
}

/**
 * Computes the rendered 16:9 table layer box inside the viewport:
 * - Desktop / landscape uses `object-cover` so the wooden table fills edge-to-edge cleanly.
 * - Narrow mobile viewports use a gentle width-filling cover/contain blend centered on the
 *   linen cloth & pot cluster so bottle, fruit, spices, and glasses stay readable.
 */
export function computeWinterTableRect(viewportW: number, viewportH: number): WinterTableRect {
  const { aspect } = WINTER_CALIBRATION.tableCanvas;
  const vpAspect = viewportW / Math.max(1, viewportH);

  if (viewportW < 640) {
    // Portrait mobile: keep the full table composition legible (~1.52× viewport width)
    // centered cleanly over the fireplace/rain room without clipping the bottle or fruit.
    const drawW = Math.max(viewportW * 1.48, viewportH * aspect * 0.62);
    const drawH = drawW / aspect;
    const offsetX = (viewportW - drawW) * 0.48;
    const offsetY = viewportH * 0.52 - drawH * 0.55;
    return { drawW, drawH, offsetX, offsetY, mode: 'contain' };
  }

  // Landscape / tablet / desktop: true object-cover matching the 16:9 reference canvas.
  if (vpAspect >= aspect) {
    const drawW = viewportW;
    const drawH = drawW / aspect;
    return { drawW, drawH, offsetX: 0, offsetY: (viewportH - drawH) * 0.5, mode: 'cover' };
  }
  const drawH = viewportH;
  const drawW = drawH * aspect;
  return { drawW, drawH, offsetX: (viewportW - drawW) * 0.5, offsetY: 0, mode: 'cover' };
}

/**
 * Maps scroll progress p ∈ [0, 1] into the single unified 237-frame array:
 * - Act 1 (0.00 -> 0.18): wine_pouring_pot (0..78)
 * - Act 1 (0.18 -> 0.36): ingredients_dropping_wine (79..157)
 * - Act 2 (0.36 -> 0.64): cooking_pot_turntable (158..236)
 * - Act 3 (0.64 -> 1.00): locked on front-facing restingTurntableIndex (236)
 */
export function resolveWinterPotAnchor(progress: number): WinterPotAnchor {
  const p = clamp01(progress);
  const { winePouring, ingredientsDropping, cookingTurntable } = WINTER_CALIBRATION.sequences;
  const pouringOffset = 0;
  const droppingOffset = winePouring.frameCount; // 79
  const turntableOffset = droppingOffset + ingredientsDropping.frameCount; // 158

  if (p < 0.18) {
    const t = p / 0.18;
    const localIndex = Math.round(t * (winePouring.frameCount - 1));
    const norm = localIndex / (winePouring.frameCount - 1);
    return {
      act: 1,
      sequence: 'wine_pouring_pot',
      localIndex,
      unifiedIndex: pouringOffset + localIndex,
      potU: lerp3(winePouring.baseStart.u, winePouring.baseMid.u, winePouring.baseEnd.u, norm),
      potV: lerp3(winePouring.baseStart.v, winePouring.baseMid.v, winePouring.baseEnd.v, norm),
      potBodyWidthRatio: winePouring.bodyWidthRatio,
      rimV: 0.58,
    };
  }

  if (p < 0.36) {
    const t = (p - 0.18) / 0.18;
    const localIndex = Math.round(t * (ingredientsDropping.frameCount - 1));
    const norm = localIndex / (ingredientsDropping.frameCount - 1);
    return {
      act: 1,
      sequence: 'ingredients_dropping_wine',
      localIndex,
      unifiedIndex: droppingOffset + localIndex,
      potU: lerp3(
        ingredientsDropping.baseStart.u,
        ingredientsDropping.baseMid.u,
        ingredientsDropping.baseEnd.u,
        norm
      ),
      potV: lerp3(
        ingredientsDropping.baseStart.v,
        ingredientsDropping.baseMid.v,
        ingredientsDropping.baseEnd.v,
        norm
      ),
      potBodyWidthRatio: ingredientsDropping.bodyWidthRatio,
      rimV: 0.59,
    };
  }

  if (p < 0.64) {
    const t = (p - 0.36) / 0.28;
    const localIndex = Math.round(t * WINTER_CALIBRATION.restingTurntableIndex);
    const norm = localIndex / (cookingTurntable.frameCount - 1);
    return {
      act: 2,
      sequence: 'cooking_pot_turntable',
      localIndex,
      unifiedIndex: turntableOffset + localIndex,
      potU: lerp3(
        cookingTurntable.baseStart.u,
        cookingTurntable.baseMid.u,
        cookingTurntable.baseEnd.u,
        norm
      ),
      potV: lerp3(
        cookingTurntable.baseStart.v,
        cookingTurntable.baseMid.v,
        cookingTurntable.baseEnd.v,
        norm
      ),
      potBodyWidthRatio: lerp(
        cookingTurntable.bodyWidthRatio,
        cookingTurntable.restingBodyWidthRatio,
        norm
      ),
      rimV: lerp(0.62, cookingTurntable.rimV, norm),
    };
  }

  // Act 3 (0.64 -> 1.00): hold settled front-facing turntable frame flush on the linen cloth.
  const localIndex = WINTER_CALIBRATION.restingTurntableIndex;
  return {
    act: 3,
    sequence: 'cooking_pot_turntable',
    localIndex,
    unifiedIndex: turntableOffset + localIndex,
    potU: cookingTurntable.baseEnd.u,
    potV: cookingTurntable.baseEnd.v,
    potBodyWidthRatio: cookingTurntable.restingBodyWidthRatio,
    rimV: cookingTurntable.rimV,
  };
}

/**
 * Closed-form viewport solver ensuring the rotating mulled-wine pot eases down from
 * Act 1 solo Hero scale and lands flush (Δ = 0.00px) onto 1-linen-cloth.webp in Act 2–3.
 */
export function solveWinterLanding(
  viewportW: number,
  viewportH: number,
  progress: number
): WinterLandingSolution {
  const p = clamp01(progress);
  const { frame, linenTarget, hudHeaderHeightPx, minTopClearancePx } = WINTER_CALIBRATION;
  const anchor = resolveWinterPotAnchor(p);
  const table = computeWinterTableRect(viewportW, viewportH);
  const isMobile = viewportW < 640;

  const cx = viewportW * 0.5;
  const cy = viewportH * 0.5;
  const frameAspect = frame.width / frame.height; // 960 / 1708

  // 1. Exact screen-space landing point on 1-linen-cloth.webp
  const linenScreenX = table.offsetX + linenTarget.potCenterU * table.drawW;
  const linenScreenY = table.offsetY + linenTarget.potBottomV * table.drawH;
  const targetPotBodyScreenW = linenTarget.potBodyWidthRatio * table.drawW;

  // 2. Reference unscaled frame box (960×1708) matching targetHero height comfortably
  //    with generous headroom for the pouring wine bottle (Act 1).
  const safeTop = hudHeaderHeightPx + minTopClearancePx;
  const potDrawH = Math.max(360, Math.min(viewportH * (isMobile ? 0.84 : 0.94), viewportH - safeTop + 80));
  const potDrawW = potDrawH * frameAspect;

  // Base unshifted position of active frame's pot bottom (u, v) when centered at (cx, cy).
  const baseLeft = cx - potDrawW * 0.5;
  const baseTop = cy - potDrawH * 0.5;
  const basePotX = baseLeft + anchor.potU * potDrawW;
  const basePotY = baseTop + anchor.potV * potDrawH;

  // 3. Exact landed scale & translate so pot bottom lands flush on (linenScreenX, linenScreenY)
  //    with CSS transform: translate(-50%, -50%) translate3d(tx, ty, 0) scale(s)
  //    where screenPos = center + (basePos - center) * s + (tx, ty)
  const landScale = targetPotBodyScreenW / Math.max(1, anchor.potBodyWidthRatio * potDrawW);
  const landTx = linenScreenX - (cx + (basePotX - cx) * landScale);
  const landTy = linenScreenY - (cy + (basePotY - cy) * landScale);

  // 4. Act 1 solo Hero scale & translate (centered cleanly, clear of HudHeader 56px + top telemetry & bottom copy)
  // During Act 1a (0.00 -> 0.18), apply a subtle left bias + slight scale nudge so the tilted
  // pouring bottle enters closer to the left framing edge (easing cleanly to 0 before 0.19).
  const pourEdgeT = 1 - smoothstep(0.15, 0.19, p);
  const heroPotScreenW = (isMobile
    ? Math.min(viewportW * 0.52, 200)
    : Math.min(viewportW * 0.25, 310)) * (1 + 0.06 * pourEdgeT);
  const desiredSoloScale = heroPotScreenW / Math.max(1, anchor.potBodyWidthRatio * potDrawW);
  const soloTopSafeY = hudHeaderHeightPx + (isMobile ? 44 : 46); // clears HudHeader + top telemetry row
  const soloBaseTargetY = viewportH * (isMobile ? 0.69 : 0.74);
  // Headroom clamp based on the full vertical span from tilted pouring bottle / highest falling spice down to pot base.
  const soloSpanInFrame = Math.max(0.45, anchor.potV - 0.04);
  const maxSoloScaleByHeight = Math.max(
    0.35,
    (soloBaseTargetY - soloTopSafeY) / Math.max(1, soloSpanInFrame * potDrawH)
  );
  const soloScale = Math.min(desiredSoloScale, maxSoloScaleByHeight);
  const pourLeftBiasPx = pourEdgeT * (isMobile ? -viewportW * 0.045 : -viewportW * 0.032);
  const soloTx = cx + pourLeftBiasPx - (cx + (basePotX - cx) * soloScale);
  const soloTy = soloBaseTargetY - (cy + (basePotY - cy) * soloScale);

  // 5. Smoothly blend Act 1 -> Act 2 landing across [0.36, 0.62]
  const landBlend = smoothstep(0.36, 0.62, p);
  const activeScale = lerp(soloScale, landScale, landBlend);
  const activeTx = lerp(soloTx, landTx, landBlend);
  const activeTy = lerp(soloTy, landTy, landBlend);

  // Verify seated residual error (Δ = 0.00px when landBlend === 1)
  const seatedX = cx + (basePotX - cx) * landScale + landTx;
  const seatedY = cy + (basePotY - cy) * landScale + landTy;
  const deltaPx = Math.hypot(seatedX - linenScreenX, seatedY - linenScreenY);

  // Elliptical contact shadow directly beneath the pot base on the linen cloth
  const shadowWidthPx = targetPotBodyScreenW * 1.06;
  const shadowHeightPx = Math.max(14, targetPotBodyScreenW * 0.16);

  // Pot rim screen coordinates for Act 3 rising steam
  const baseRimY = baseTop + anchor.rimV * potDrawH;
  const rimScreenX = cx + (basePotX - cx) * activeScale + activeTx;
  const rimScreenY = cy + (baseRimY - cy) * activeScale + activeTy;
  const rimWidthPx = targetPotBodyScreenW * 0.88;

  return {
    progress: p,
    anchor,
    table,
    linenScreenX,
    linenScreenY,
    targetPotBodyScreenW,
    potDrawW,
    potDrawH,
    landScale,
    landTx,
    landTy,
    activeScale,
    activeTx,
    activeTy,
    deltaPx,
    shadowWidthPx,
    shadowHeightPx,
    rimScreenX,
    rimScreenY,
    rimWidthPx,
  };
}
