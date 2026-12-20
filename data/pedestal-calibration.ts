/**
 * Pedestal & Udon bowl normalized coordinate calibration.
 * Measured directly via Pillow/NumPy + visual grid verification on:
 * - public/images/botanic_garden_BG.webp (1536×2752, 236.2 KB)
 * - public/frames/food_dropping/frame_0063.webp (960×1708, RGBA — low-angle bowl foot + rising steam)
 */

export const PEDESTAL_CALIBRATION = {
  background: {
    src: '/images/botanic_garden_BG.webp',
    width: 1536,
    height: 2752,
    /** Normalized center of the flat wet basalt top surface (front half of plateau). */
    rockTopCenter: { u: 0.48, v: 0.64 },
    /** Full flat plateau horizontal span (~u=0.30..0.66). */
    rockWidthRatio: 0.36,
    /** Minimum vertical overscan relative to viewport height so mobile retains parallax travel. */
    minParallaxHeightRatio: 1.48,
    /** Desired screen-space Y position (fraction of viewport height) where rockTopCenter parks in #udon-finale. */
    targetScreenYRatio: {
      desktop: 0.72,
      mobile: 0.73,
    },
  },
  frame: {
    width: 960,
    height: 1708,
    /** Exact bottom center of the ceramic bowl's circular foot inside food_dropping/frame_0063.webp (alpha > 200). */
    bowlBottom: { u: 0.4966, v: 0.8923 },
    /** Visual center of the low-angle floral porcelain bowl inside food_dropping/frame_0063.webp. */
    bowlCenter: { u: 0.4964, v: 0.7582 },
    /** Bowl solid horizontal span ratio (583 / 960). */
    bowlWidthRatio: 0.6073,
    /** Ceramic foot ring bottom-band horizontal span ratio (181 / 960). */
    footWidthRatio: 0.1885,
    /** Top of visible rising steam plume (alpha > 25) for headroom awareness. */
    steamTopV: 0.4034,
    /** Target bowl width relative to the flat stone plateau width. */
    bowlToRockWidthRatio: {
      desktop: 0.78,
      mobile: 0.86,
    },
  },
} as const;

export interface BackdropLayout {
  drawW: number;
  drawH: number;
  left: number;
  /** Minimum (most negative) parallax Y offset so the image bottom never rises above the viewport bottom. */
  minParallaxY: number;
  /** Ending parallax Y offset in #udon-finale where rockTopCenter settles at targetScreenYRatio. */
  endParallaxY: number;
  /** Horizontal pixel coordinate of rockTopCenter on screen (invariant under vertical parallax). */
  rockScreenX: number;
  /** Pixel width of the flat stone pedestal top on screen. */
  rockScreenW: number;
  /** Vertical pixel coordinate of rockTopCenter inside the unshifted background image. */
  rockLocalY: number;
}

export interface CanvasBoxSize {
  boxW: number;
  boxH: number;
}

export interface PedestalLandingSolution {
  targetX: number;
  targetY: number;
  targetScale: number;
  rockScreenX: number;
  rockScreenY: number;
  rockScreenW: number;
  bowlScreenW: number;
  shadowWidthPx: number;
  shadowHeightPx: number;
  /** Unscaled bowlBottom screen position (at translate 0,0 scale 1). */
  baseX0: number;
  baseY0: number;
  /** Verified post-transform bowlBottom screen position (matches rockScreenX/Y). */
  landedX: number;
  landedY: number;
  /** Euclidean alignment residual in pixels (should be ~0). */
  deltaPx: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Deterministic canvas wrapper size matching UdonScrollJourney's sticky bowl container.
 */
export function computeCanvasBoxSize(viewportW: number, viewportH: number): CanvasBoxSize {
  const isDesktop = viewportW >= 1024;
  const isTablet = viewportW >= 640 && viewportW < 1024;

  const maxW = isDesktop ? 560 : isTablet ? 500 : 440;
  const boxW = Math.min(viewportW * 0.82, maxW);
  const boxH = Math.min(viewportH * 0.78, 840);
  return { boxW, boxH };
}

/**
 * Computes exact unstretched pixel geometry for botanic_garden_BG.webp across desktop & mobile.
 */
export function computeBackdropLayout(viewportW: number, viewportH: number): BackdropLayout {
  const { width: bgW, height: bgH, rockTopCenter, rockWidthRatio, minParallaxHeightRatio, targetScreenYRatio } =
    PEDESTAL_CALIBRATION.background;
  const isDesktop = viewportW >= 1024;
  const aspect = bgW / bgH;

  // Desktop: fill full viewport width (no horizontal cropping, tall natural parallax).
  // Mobile (narrower than 9:16): apply minParallaxHeightRatio overscan so vertical parallax works
  // while keeping the entire stone plateau (u=0.30..0.66) inside the visible viewport.
  const heightFromWidth = viewportW / aspect;
  const minRequiredHeight = viewportH * minParallaxHeightRatio;
  const drawH = Math.max(heightFromWidth, minRequiredHeight);
  const drawW = drawH * aspect;
  const left = (viewportW - drawW) * 0.5;

  const minParallaxY = Math.min(0, viewportH - drawH);
  const rockLocalY = rockTopCenter.v * drawH;
  const desiredRockScreenY = viewportH * (isDesktop ? targetScreenYRatio.desktop : targetScreenYRatio.mobile);
  const rawEndParallaxY = desiredRockScreenY - rockLocalY;
  const endParallaxY = clamp(rawEndParallaxY, minParallaxY, 0);

  const rockScreenX = left + rockTopCenter.u * drawW;
  const rockScreenW = rockWidthRatio * drawW;

  return {
    drawW,
    drawH,
    left,
    minParallaxY,
    endParallaxY,
    rockScreenX,
    rockScreenW,
    rockLocalY,
  };
}

/**
 * Closed-form viewport solver computing exact (targetX, targetY, targetScale)
 * to seat motion_end's ceramic bowl base flush on the stone pedestal top surface.
 */
export function solvePedestalLanding(
  viewportW: number,
  viewportH: number,
  parallaxOffsetY: number,
  canvasBoxW?: number,
  canvasBoxH?: number
): PedestalLandingSolution {
  const layout = computeBackdropLayout(viewportW, viewportH);
  const { width: frameW, height: frameH, bowlBottom, bowlWidthRatio, bowlToRockWidthRatio } =
    PEDESTAL_CALIBRATION.frame;
  const isDesktop = viewportW >= 1024;

  const resolvedBox =
    canvasBoxW !== undefined && canvasBoxH !== undefined
      ? { boxW: canvasBoxW, boxH: canvasBoxH }
      : computeCanvasBoxSize(viewportW, viewportH);

  // Match AlphaSequenceCanvas objectFit="contain" math inside the centered sticky box.
  const fitScale = Math.min(resolvedBox.boxW / frameW, resolvedBox.boxH / frameH);
  const drawW = frameW * fitScale;
  const drawH = frameH * fitScale;
  const drawLeft = (viewportW - drawW) * 0.5;
  const drawTop = (viewportH - drawH) * 0.5;

  const baseX0 = drawLeft + bowlBottom.u * drawW;
  const baseY0 = drawTop + bowlBottom.v * drawH;

  const rockScreenX = layout.rockScreenX;
  const rockScreenY = parallaxOffsetY + layout.rockLocalY;
  const rockScreenW = layout.rockScreenW;

  const widthRatio = isDesktop ? bowlToRockWidthRatio.desktop : bowlToRockWidthRatio.mobile;
  const desiredBowlScreenW = rockScreenW * widthRatio;
  const unscaledBowlScreenW = Math.max(1, bowlWidthRatio * drawW);
  const targetScale = desiredBowlScreenW / unscaledBowlScreenW;

  // Transform origin is viewport center (cx, cy).
  const cx = viewportW * 0.5;
  const cy = viewportH * 0.5;
  const targetX = rockScreenX - cx - (baseX0 - cx) * targetScale;
  const targetY = rockScreenY - cy - (baseY0 - cy) * targetScale;

  const landedX = cx + targetX + (baseX0 - cx) * targetScale;
  const landedY = cy + targetY + (baseY0 - cy) * targetScale;
  const deltaPx = Math.hypot(landedX - rockScreenX, landedY - rockScreenY);

  const shadowWidthPx = desiredBowlScreenW * 0.58;
  const shadowHeightPx = Math.max(18, desiredBowlScreenW * 0.11);

  return {
    targetX,
    targetY,
    targetScale,
    rockScreenX,
    rockScreenY,
    rockScreenW,
    bowlScreenW: desiredBowlScreenW,
    shadowWidthPx,
    shadowHeightPx,
    baseX0,
    baseY0,
    landedX,
    landedY,
    deltaPx,
  };
}
