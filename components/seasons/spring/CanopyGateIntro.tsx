'use client';

import React from 'react';
import { motion, useTransform, type MotionValue } from 'motion/react';

interface CanopyGateIntroProps {
  /** Isolated scroll progress scoped strictly to #canopy-intro (0.00 -> 1.00). */
  introProgress: MotionValue<number>;
  /** Isolated scroll progress of the main stage track (0.00 -> 1.00) used only to exit the remaining ~1/5 edge strips past Hero. */
  stageProgress: MotionValue<number>;
  /** Normalized breakpoint marking the end of #hero-scrollytelling / start of #plating-stage. */
  heroEndBreakpoint: number;
}

/**
 * Foreground tropical foliage gate rendered at z-[25]:
 * - Above the procedural CanopyMistLayer (z-[22]) and Udon bowl canvas (z-20).
 * - Below z-30 headlines and z-40 HudHeader so EN / VI / KR switching works immediately at scrollY = 0.
 *
 * Choreography:
 * - Both wings use generous negative outer bleed (-left-[8vw] / -right-[8vw]) and wider spans
 *   (w-[96vw] sm:w-[92vw] md:w-[88vw]) so outer edges stay strictly outside the viewport at p = 0.00
 *   with zero black side-crop gaps while sealing the center seam.
 * - introProgress 0.00 -> 0.72: part outward to -66% / +66%, retaining lush side framing,
 *   ramping filter blur(0px -> 8px) and opacity(1 -> 0.80).
 * - stageProgress 0 -> heroEndBreakpoint * 0.65: smoothly slide remaining edge strips out
 *   to -112% / +112% and fade opacity 0.80 -> 0 so they never overlap parted headlines in Section 2+.
 */
export function CanopyGateIntro({
  introProgress,
  stageProgress,
  heroEndBreakpoint,
}: CanopyGateIntroProps) {
  const exitEnd = Math.max(0.08, heroEndBreakpoint * 0.65);

  const leftX = useTransform(
    [introProgress, stageProgress],
    ([intro, stage]: number[]) => {
      const i = Math.min(1, Math.max(0, intro ?? 0));
      const s = Math.min(1, Math.max(0, stage ?? 0));
      if (i < 0.72) {
        const t = i / 0.72;
        const eased = t * t * (3 - 2 * t);
        return `${(-66 * eased).toFixed(2)}%`;
      }
      if (s <= 0.001) return '-66%';
      const exitT = Math.min(1, s / exitEnd);
      const exitEase = exitT * exitT * (3 - 2 * exitT);
      return `${(-66 - 46 * exitEase).toFixed(2)}%`;
    }
  );

  const rightX = useTransform(
    [introProgress, stageProgress],
    ([intro, stage]: number[]) => {
      const i = Math.min(1, Math.max(0, intro ?? 0));
      const s = Math.min(1, Math.max(0, stage ?? 0));
      if (i < 0.72) {
        const t = i / 0.72;
        const eased = t * t * (3 - 2 * t);
        return `${(66 * eased).toFixed(2)}%`;
      }
      if (s <= 0.001) return '66%';
      const exitT = Math.min(1, s / exitEnd);
      const exitEase = exitT * exitT * (3 - 2 * exitT);
      return `${(66 + 46 * exitEase).toFixed(2)}%`;
    }
  );

  const leafOpacity = useTransform(
    [introProgress, stageProgress],
    ([intro, stage]: number[]) => {
      const i = Math.min(1, Math.max(0, intro ?? 0));
      const s = Math.min(1, Math.max(0, stage ?? 0));
      if (i < 0.72) {
        const t = i / 0.72;
        return 1 - 0.2 * t;
      }
      if (s <= 0.001) return 0.8;
      const exitT = Math.min(1, s / exitEnd);
      return Math.max(0, 0.8 * (1 - exitT));
    }
  );

  const leafFilter = useTransform(introProgress, (intro) => {
    const i = Math.min(1, Math.max(0, intro));
    const px = i >= 0.72 ? 8 : (i / 0.72) * 8;
    return `blur(${px.toFixed(1)}px)`;
  });

  return (
    <div
      aria-hidden="true"
      data-slot="canopy-gate-foreground"
      className="fixed inset-0 z-[25] pointer-events-none overflow-x-clip select-none"
    >
      {/* Left canopy wing — negative outer bleed eliminates side-crop gaps at scrollY = 0 */}
      <motion.div
        style={{
          x: leftX,
          opacity: leafOpacity,
          filter: leafFilter,
        }}
        className="absolute inset-y-0 -left-[8vw] w-[96vw] sm:w-[92vw] md:w-[88vw] will-change-transform"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/lush-greenery-tropical-plants_L.webp"
          alt=""
          draggable={false}
          className="block h-full w-full object-cover object-left select-none"
        />
      </motion.div>

      {/* Right canopy wing — negative outer bleed eliminates side-crop gaps at scrollY = 0 */}
      <motion.div
        style={{
          x: rightX,
          opacity: leafOpacity,
          filter: leafFilter,
        }}
        className="absolute inset-y-0 -right-[8vw] w-[96vw] sm:w-[92vw] md:w-[88vw] will-change-transform"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/lush-greenery-tropical-plants_R.webp"
          alt=""
          draggable={false}
          className="block h-full w-full object-cover object-right select-none"
        />
      </motion.div>
    </div>
  );
}
