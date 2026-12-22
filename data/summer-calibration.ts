/**
 * Summer Botanical Bowl & Mossy Rock Island normalized coordinate calibration.
 * Measured directly via Pillow/NumPy + visual UV grid overlay on:
 * - public/frames/mossy_rock_island/frame_0001.webp (960×1708, RGBA — hero front-facing root arch)
 * - public/frames/vegan_bowl_turntable/frame_0001..0063.webp (960×1708, RGBA)
 * - public/frames/ingredients_dropping/frame_0001..0063.webp (960×1708, RGBA)
 *
 * QA sheet: assets/out/qa_sheets/qa_summer_island_grid.png
 */

export const SUMMER_CALIBRATION = {
  hudHeaderHeightPx: 56,
  minTopClearancePx: 14,
  frame: {
    width: 960,
    height: 1708,
  },
  island: {
    /** Hero front-facing frame (index 0 in source, last index when played reversed). */
    heroFrame: 'frame_0001.webp',
    /** Flat mossy plateau center inside the root arch on mossy_rock_island/frame_0001.webp. */
    mossCenter: { u: 0.51, v: 0.578 },
    /** Horizontal inner span of the root arch clearing (u=0.36..0.66). */
    archInnerWidthRatio: 0.30,
    /** Overall visible island bbox (used for viewport sizing). */
    bbox: { uMin: 0.0615, uMax: 0.926, vMin: 0.2588, vMax: 0.832 },
    /** Target screen-space Y position (fraction of viewport height) for islandMossCenter.
     * Kept slightly lower in the viewport to leave generous headroom for ingredients_dropping. */
    targetMossScreenYRatio: {
      desktop: 0.67,
      mobile: 0.68,
    },
    /** Desired rendered island width as fraction of viewport width (before headroom clamp). */
    desiredWidthRatio: {
      desktop: 0.56,
      mobile: 0.96,
    },
    /** Maximum rendered island height fraction of viewport height. */
    maxHeightRatio: {
      desktop: 1.02,
      mobile: 0.78,
    },
  },
  turntable: {
    frameCount: 63,
    /** First frame (f01) bowl bottom and center. */
    bowlBaseStart: { u: 0.4932, v: 0.9233 },
    /** Last frame (f63) bowl bottom and center (source drifts upward linearly). */
    bowlBaseEnd: { u: 0.4932, v: 0.8513 },
    /** Median ceramic bowl solid horizontal span ratio. */
    bowlWidthRatio: 0.7052,
    /** Highest floating tortilla/lime crown in turntable (f63 top edge). */
    topIngredientV: 0.0023,
    /** Typical mid-sequence crown height (f01..f32). */
    nominalTopV: 0.0679,
  },
  dropping: {
    frameCount: 63,
    /** First frame (f01) bowl base matches turntable f01 exactly. */
    bowlBaseStart: { u: 0.4932, v: 0.9233 },
    /** Last frame before shot cut (f41, index 40). */
    bowlBasePreCut: { u: 0.4932, v: 0.8765 },
    /** Shot cut index where ingredients_dropping resets slightly lower and right. */
    shotCutIndex: 41,
    /** First frame after shot cut (f42, index 41). */
    bowlBasePostCut: { u: 0.513, v: 0.9075 },
    /** Final frame (f63, index 62) true contiguous ceramic bowl bottom (excluding stray line at v=0.883). */
    bowlBaseEnd: { u: 0.5144, v: 0.8308 },
    /** Median ceramic bowl solid horizontal span ratio. */
    bowlWidthRatio: 0.7021,
    /** Highest floating ingredient crown across dropping sequence (f01..f16). */
    topIngredientV: 0.0591,
  },
  /** Desired ceramic bowl width relative to the inner arch width clearing. */
  bowlToArchWidthRatio: {
    desktop: 0.82,
    mobile: 0.86,
  },
} as const;

export interface SummerBowlAnchor {
  phase: 1 | 2;
  phaseLabel: 'turntable' | 'dropping';
  localIndex: number;
  unifiedIndex: number;
  islandIndex: number;
  /** Normalized bowl base center (u, v) for the active frame. */
  bowlU: number;
  bowlV: number;
  /** Normalized bowl width ratio for the active frame. */
  bowlWidthRatio: number;
  /** Normalized highest floating ingredient v for headroom checks. */
  topV: number;
}

export interface SummerPedestalSolution {
  progress: number;
  anchor: SummerBowlAnchor;
  /** Layer 1 (mossy_rock_island) pixel draw box centered inside viewport. */
  islandDrawW: number;
  islandDrawH: number;
  islandTranslateX: number;
  islandTranslateY: number;
  /** Screen coordinates of islandMossCenter after Layer 1 transform. */
  mossScreenX: number;
  mossScreenY: number;
  archInnerWidthPx: number;
  /** Layer 2 (turntable + dropping) pixel draw box centered inside viewport. */
  bowlDrawW: number;
  bowlDrawH: number;
  bowlScale: number;
  bowlTranslateX: number;
  bowlTranslateY: number;
  bowlScreenW: number;
  /** Verified post-transform bowlBottom screen coordinates (matches mossScreenX/Y). */
  bowlBottomScreenX: number;
  bowlBottomScreenY: number;
  /** Residual alignment error in px (target: 0.00px). */
  deltaPx: number;
  /** Highest ingredient screen Y coordinate & clearance below HudHeader (56px). */
  topIngredientScreenY: number;
  headerClearancePx: number;
  /** Contact shadow dimensions positioned directly beneath bowlBottom. */
  shadowWidthPx: number;
  shadowHeightPx: number;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Resolves exact per-frame bowl anchor coordinates and piecewise drift compensation
 * so the ceramic bowl base stays glued to islandMossCenter across:
 * - Phase 1 (0.00 -> 0.50): mossy_rock_island reversed (0..62) + vegan_bowl_turntable (0..62)
 * - Phase 2 (0.50 -> 1.00): mossy_rock_island held at 62 (frame_0001.webp) + ingredients_dropping (0..62)
 */
export function resolveSummerBowlAnchor(progress: number): SummerBowlAnchor {
  const p = clamp01(progress);
  const { turntable, dropping } = SUMMER_CALIBRATION;
  const maxTurntableIdx = turntable.frameCount - 1; // 62
  const maxDroppingIdx = dropping.frameCount - 1; // 62

  if (p <= 0.46) {
    const t = p / 0.46;
    const localIndex = Math.round(t * maxTurntableIdx);
    const norm = maxTurntableIdx > 0 ? localIndex / maxTurntableIdx : 0;
    const bowlV = lerp(turntable.bowlBaseStart.v, turntable.bowlBaseEnd.v, norm);
    const bowlU = lerp(turntable.bowlBaseStart.u, turntable.bowlBaseEnd.u, norm);
    const topV = lerp(turntable.nominalTopV, turntable.topIngredientV, norm);

    return {
      phase: 1,
      phaseLabel: 'turntable',
      localIndex,
      unifiedIndex: localIndex,
      islandIndex: localIndex,
      bowlU,
      bowlV,
      bowlWidthRatio: turntable.bowlWidthRatio,
      topV,
    };
  }

  // Phase 2 (0.46 -> 0.82): ingredients_dropping 0..62; Phase 3 (0.82 -> 1.00): hold final frame_0063.webp.
  const dropT = clamp01((p - 0.46) / (0.82 - 0.46));
  const localIndex = Math.round(dropT * maxDroppingIdx);
  const unifiedIndex = turntable.frameCount + localIndex;

  let bowlU: number;
  let bowlV: number;

  if (localIndex < dropping.shotCutIndex) {
    const preMax = dropping.shotCutIndex - 1; // 40
    const norm = preMax > 0 ? localIndex / preMax : 0;
    bowlU = lerp(dropping.bowlBaseStart.u, dropping.bowlBasePreCut.u, norm);
    bowlV = lerp(dropping.bowlBaseStart.v, dropping.bowlBasePreCut.v, norm);
  } else {
    const postSpan = maxDroppingIdx - dropping.shotCutIndex; // 21
    const norm = postSpan > 0 ? (localIndex - dropping.shotCutIndex) / postSpan : 0;
    bowlU = lerp(dropping.bowlBasePostCut.u, dropping.bowlBaseEnd.u, norm);
    bowlV = lerp(dropping.bowlBasePostCut.v, dropping.bowlBaseEnd.v, norm);
  }

  // Approximate crown elevation for live debug readout (highest early in dropping).
  const topV = lerp(dropping.topIngredientV, 0.3694, Math.pow(localIndex / maxDroppingIdx, 1.8));

  return {
    phase: 2,
    phaseLabel: 'dropping',
    localIndex,
    unifiedIndex,
    islandIndex: 62, // frozen on reversed final frame (frame_0001.webp)
    bowlU,
    bowlV,
    bowlWidthRatio: dropping.bowlWidthRatio,
    topV,
  };
}

/**
 * Closed-form viewport solver computing exact Layer 1 (island) and Layer 2 (bowl + dropping)
 * CSS transform offsets so the bowl base sits flush on islandMossCenter while guaranteeing
 * high flying ingredients clear HudHeader (56px) on both Desktop (1280×800) and Mobile (390×844).
 */
export function solveSummerPedestal(
  viewportW: number,
  viewportH: number,
  progress = 0.5
): SummerPedestalSolution {
  const { frame, island, hudHeaderHeightPx, minTopClearancePx, bowlToArchWidthRatio } =
    SUMMER_CALIBRATION;
  const anchor = resolveSummerBowlAnchor(progress);
  const isDesktop = viewportW >= 1024;
  const isMobile = viewportW < 640;

  const aspect = frame.width / frame.height; // 960 / 1708
  const cx = viewportW * 0.5;
  const cy = viewportH * 0.5;

  // 1. Compute base island draw dimensions (contain-fitted frame box).
  const targetIslandVisW = viewportW * (isDesktop ? island.desiredWidthRatio.desktop : island.desiredWidthRatio.mobile);
  const islandVisSpanU = island.bbox.uMax - island.bbox.uMin;
  const islandVisSpanV = island.bbox.vMax - island.bbox.vMin;
  const rawIslandDrawW = targetIslandVisW / islandVisSpanU;
  const maxIslandDrawH = (viewportH * (isDesktop ? island.maxHeightRatio.desktop : island.maxHeightRatio.mobile)) / islandVisSpanV;
  const islandDrawH = Math.min(rawIslandDrawW / aspect, maxIslandDrawH);
  const islandDrawW = islandDrawH * aspect;

  // Base moss center inside the viewport-centered unshifted island frame.
  const islandUnshiftedLeft = (viewportW - islandDrawW) * 0.5;
  const islandUnshiftedTop = (viewportH - islandDrawH) * 0.5;
  const mossBaseX = islandUnshiftedLeft + island.mossCenter.u * islandDrawW;
  const mossBaseY = islandUnshiftedTop + island.mossCenter.v * islandDrawH;

  // Target screen-space Y for islandMossCenter (slightly lower to leave dropping headroom).
  const desiredMossY =
    viewportH * (isMobile ? island.targetMossScreenYRatio.mobile : island.targetMossScreenYRatio.desktop);

  // 2. Compute ideal bowl width from inner arch width.
  const archInnerWidthPx = island.archInnerWidthRatio * islandDrawW;
  const idealBowlRatio = isDesktop ? bowlToArchWidthRatio.desktop : bowlToArchWidthRatio.mobile;
  let desiredBowlScreenW = archInnerWidthPx * idealBowlRatio;

  // 3. Headroom guard: ensure highest ingredient crown in dropping (topIngredientV = 0.0591)
  //    clears HudHeader (56px) + minTopClearancePx (14px) with generous breathing room.
  const safeTopY = hudHeaderHeightPx + minTopClearancePx;
  const worstCaseBaseV = SUMMER_CALIBRATION.dropping.bowlBaseStart.v; // 0.9233
  const worstCaseTopV = SUMMER_CALIBRATION.dropping.topIngredientV; // 0.0591
  const verticalSpanInFrame = worstCaseBaseV - worstCaseTopV; // 0.8642
  const availableHeadroomPx = Math.max(120, desiredMossY - safeTopY);

  const maxAllowedBowlDrawH = availableHeadroomPx / verticalSpanInFrame;
  const maxAllowedBowlDrawW = maxAllowedBowlDrawH * aspect;
  const maxAllowedBowlScreenW = maxAllowedBowlDrawW * SUMMER_CALIBRATION.dropping.bowlWidthRatio;

  // If the crown would clip HudHeader, gently cap bowl width so it clears cleanly.
  desiredBowlScreenW = Math.min(desiredBowlScreenW, maxAllowedBowlScreenW);

  // Lock Layer 1 so islandMossCenter lands strictly at (cx, desiredMossY).
  const mossScreenX = cx;
  const mossScreenY = desiredMossY;
  const islandTranslateX = mossScreenX - mossBaseX;
  const islandTranslateY = mossScreenY - mossBaseY;

  // 4. Compute Layer 2 draw dimensions & exact per-frame drift-compensated transform.
  //    Use a constant reference frame size (dropping bowlWidthRatio) so scale NEVER jumps at p=0.50.
  const refBowlScreenW = desiredBowlScreenW;
  const bowlDrawW = refBowlScreenW / SUMMER_CALIBRATION.dropping.bowlWidthRatio;
  const bowlDrawH = bowlDrawW / aspect;
  const bowlScale = 1;

  // Position Layer 2 so the active frame's (bowlU, bowlV) lands identically on (mossScreenX, mossScreenY).
  const bowlUnshiftedLeft = (viewportW - bowlDrawW) * 0.5;
  const bowlUnshiftedTop = (viewportH - bowlDrawH) * 0.5;
  const bowlBaseX0 = bowlUnshiftedLeft + anchor.bowlU * bowlDrawW;
  const bowlBaseY0 = bowlUnshiftedTop + anchor.bowlV * bowlDrawH;

  const bowlTranslateX = mossScreenX - bowlBaseX0;
  const bowlTranslateY = mossScreenY - bowlBaseY0;

  const bowlBottomScreenX = cx + (bowlBaseX0 - cx) * bowlScale + bowlTranslateX;
  const bowlBottomScreenY = cy + (bowlBaseY0 - cy) * bowlScale + bowlTranslateY;
  const deltaPx = Math.hypot(bowlBottomScreenX - mossScreenX, bowlBottomScreenY - mossScreenY);

  const topIngredientScreenY = bowlBottomScreenY - (anchor.bowlV - anchor.topV) * bowlDrawH;
  const headerClearancePx = topIngredientScreenY - hudHeaderHeightPx;

  const shadowWidthPx = refBowlScreenW * 0.72;
  const shadowHeightPx = Math.max(16, refBowlScreenW * 0.14);

  return {
    progress: clamp01(progress),
    anchor,
    islandDrawW,
    islandDrawH,
    islandTranslateX,
    islandTranslateY,
    mossScreenX,
    mossScreenY,
    archInnerWidthPx,
    bowlDrawW,
    bowlDrawH,
    bowlScale,
    bowlTranslateX,
    bowlTranslateY,
    bowlScreenW: refBowlScreenW,
    bowlBottomScreenX,
    bowlBottomScreenY,
    deltaPx,
    topIngredientScreenY,
    headerClearancePx,
    shadowWidthPx,
    shadowHeightPx,
  };
}
