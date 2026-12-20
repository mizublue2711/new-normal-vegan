'use client';

import React from 'react';
import { motion, useTransform, type MotionValue } from 'motion/react';

interface CanopyGateIntroProps {
  /** Isolated scroll progress scoped strictly to #canopy-intro (0.00 -> 1.00). */
  introProgress: MotionValue<number>;
  /** Isolated scroll progress of the main stage track (0.00 -> 1.00) used only to exit the remaining 1/5 edge strips past Hero. */
  stageProgress: MotionValue<number>;
  /** Normalized breakpoint marking the end of #hero-scrollytelling / start of #plating-stage. */
  heroEndBreakpoint: number;
}

/**
 * Foreground tropical foliage gate rendered at z-[25]:
 * - Above the Udon bowl canvas (z-20) so it behaves as a true foreground forest gate.
 * - Below z-30 headlines and z-40 HudHeader so EN / VI / KR switching works immediately at scrollY = 0.
 *
 * Choreography:
 * - introProgress 0.00: _L and _R meet at center (x: 0%), blur(0px), opacity: 1.
 * - introProgress 0.00 -> 0.70: part outward retaining ~1/5 (20%) viewport width per side,
 *   ramping filter blur(0px -> 8px) and opacity(1 -> 0.80).
 * - stageProgress 0 -> heroEndBreakpoint * 0.65: smoothly slide remaining 1/5 edge strips out
 *   and fade opacity 0.80 -> 0 so they never overlap parted headlines in Section 2+.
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
      if (i < 0.7) {
        const t = i / 0.7;
        const eased = t * t * (3 - 2 * t);
        return `${(-45 * eased).toFixed(2)}%`;
      }
      if (s <= 0.001) return '-45%';
      const exitT = Math.min(1, s / exitEnd);
      const exitEase = exitT * exitT * (3 - 2 * exitT);
      return `${(-45 - 60 * exitEase).toFixed(2)}%`;
    }
  );

  const rightX = useTransform(
    [introProgress, stageProgress],
    ([intro, stage]: number[]) => {
      const i = Math.min(1, Math.max(0, intro ?? 0));
      const s = Math.min(1, Math.max(0, stage ?? 0));
      if (i < 0.7) {
        const t = i / 0.7;
        const eased = t * t * (3 - 2 * t);
        return `${(45 * eased).toFixed(2)}%`;
      }
      if (s <= 0.001) return '45%';
      const exitT = Math.min(1, s / exitEnd);
      const exitEase = exitT * exitT * (3 - 2 * exitT);
      return `${(45 + 60 * exitEase).toFixed(2)}%`;
    }
  );

  const leafOpacity = useTransform(
    [introProgress, stageProgress],
    ([intro, stage]: number[]) => {
      const i = Math.min(1, Math.max(0, intro ?? 0));
      const s = Math.min(1, Math.max(0, stage ?? 0));
      if (i < 0.7) {
        const t = i / 0.7;
        return 1 - 0.2 * t;
      }
      if (s <= 0.001) return 0.8;
      const exitT = Math.min(1, s / exitEnd);
      return Math.max(0, 0.8 * (1 - exitT));
    }
  );

  const leafFilter = useTransform(introProgress, (intro) => {
    const i = Math.min(1, Math.max(0, intro));
    const px = i >= 0.7 ? 8 : (i / 0.7) * 8;
    return `blur(${px.toFixed(1)}px)`;
  });

  return (
    <div
      aria-hidden="true"
      data-slot="canopy-gate-foreground"
      className="fixed inset-0 z-[25] pointer-events-none overflow-x-clip select-none"
    >
      {/* Left canopy wing (opaque foliage covers 0.00..0.72 of image width -> w-[74vw] reaches 53.3vw at x=0) */}
      <motion.div
        style={{
          x: leftX,
          opacity: leafOpacity,
          filter: leafFilter,
        }}
        className="absolute inset-y-0 left-0 w-[78vw] sm:w-[76vw] md:w-[74vw] will-change-transform"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/lush-greenery-tropical-plants_L.webp"
          alt=""
          draggable={false}
          className="block h-full w-full object-cover object-left select-none"
        />
      </motion.div>

      {/* Right canopy wing (opaque foliage covers 0.28..1.00 of image width -> w-[74vw] reaches 46.7vw at x=0) */}
      <motion.div
        style={{
          x: rightX,
          opacity: leafOpacity,
          filter: leafFilter,
        }}
        className="absolute inset-y-0 right-0 w-[78vw] sm:w-[76vw] md:w-[74vw] will-change-transform"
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
