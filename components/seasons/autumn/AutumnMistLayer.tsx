'use client';

import React from 'react';
import { motion, useReducedMotion, useTransform, type MotionValue } from 'motion/react';

interface AutumnMistLayerProps {
  /** Scroll progress scoped strictly to #autumn-motion-stage (0.00 -> 1.00). */
  scrollYProgress: MotionValue<number>;
}

/**
 * Lightweight, procedural side-flank mist layer at z-[22]:
 * - Mirrors Spring's CanopyMistLayer technique (zero video/image assets).
 * - Uses dual radial masks anchored strictly to the left & right lower flanks beside the table/pedestal,
 *   keeping the center tabletop, purple noodle bowl, and full moon crisp and unobstructed.
 * - Reuses global .canopy-mist-drift-left / .canopy-mist-drift-right GPU keyframes (respects reduced motion).
 */
export function AutumnMistLayer({ scrollYProgress }: AutumnMistLayerProps) {
  const reducedMotion = Boolean(useReducedMotion());
  const mistOpacity = useTransform(
    scrollYProgress,
    [0, 0.5, 1],
    reducedMotion ? [0.68, 0.68, 0.68] : [0.62, 0.82, 0.88]
  );
  const leftPlumeX = useTransform(
    scrollYProgress,
    [0, 1],
    reducedMotion ? ['0%', '0%'] : ['0%', '-10%']
  );
  const rightPlumeX = useTransform(
    scrollYProgress,
    [0, 1],
    reducedMotion ? ['0%', '0%'] : ['0%', '10%']
  );

  return (
    <motion.div
      aria-hidden="true"
      data-slot="autumn-side-mist"
      style={{ opacity: mistOpacity }}
      className="pointer-events-none select-none absolute inset-0 z-[22] overflow-hidden"
    >
      {/* Inline SVG fractal-noise haze masked exclusively to the left & right lower table flanks */}
      <svg
        className="absolute inset-0 h-full w-full opacity-[0.26] mix-blend-screen"
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="none"
        viewBox="0 0 800 600"
      >
        <defs>
          <filter id="nnv-autumn-mist-noise" x="-10%" y="-10%" width="120%" height="120%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.009 0.022"
              numOctaves="3"
              seed="19"
              result="noise"
            />
            <feColorMatrix
              type="matrix"
              values="
                0 0 0 0 0.52
                0 0 0 0 0.64
                0 0 0 0 0.58
                0 0 0 0.62 0"
            />
          </filter>
          <radialGradient id="nnv-autumn-mist-left-mask" cx="16%" cy="72%" r="28%">
            <stop offset="0%" stopColor="white" stopOpacity="0.95" />
            <stop offset="55%" stopColor="white" stopOpacity="0.48" />
            <stop offset="100%" stopColor="white" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="nnv-autumn-mist-right-mask" cx="84%" cy="72%" r="28%">
            <stop offset="0%" stopColor="white" stopOpacity="0.95" />
            <stop offset="55%" stopColor="white" stopOpacity="0.48" />
            <stop offset="100%" stopColor="white" stopOpacity="0" />
          </radialGradient>
          <mask id="nnv-autumn-mist-flanks-mask">
            <rect width="800" height="600" fill="black" />
            <rect width="800" height="600" fill="url(#nnv-autumn-mist-left-mask)" />
            <rect width="800" height="600" fill="url(#nnv-autumn-mist-right-mask)" />
          </mask>
        </defs>
        <rect
          width="800"
          height="600"
          filter="url(#nnv-autumn-mist-noise)"
          mask="url(#nnv-autumn-mist-flanks-mask)"
        />
      </svg>

      {/* Left lower flank drifting mist plume */}
      <motion.div
        style={{ x: leftPlumeX }}
        className="absolute bottom-[4vh] -left-[12vw] h-[54vh] w-[52vw] will-change-transform canopy-mist-drift-left"
      >
        <div
          className="h-full w-full"
          style={{
            background:
              'radial-gradient(ellipse 66% 52% at 50% 62%, rgba(164, 186, 172, 0.34) 0%, rgba(36, 56, 46, 0.32) 42%, transparent 74%)',
          }}
        />
      </motion.div>

      {/* Right lower flank drifting mist plume */}
      <motion.div
        style={{ x: rightPlumeX }}
        className="absolute bottom-[4vh] -right-[12vw] h-[54vh] w-[52vw] will-change-transform canopy-mist-drift-right"
      >
        <div
          className="h-full w-full"
          style={{
            background:
              'radial-gradient(ellipse 66% 52% at 50% 62%, rgba(164, 186, 172, 0.32) 0%, rgba(32, 50, 42, 0.34) 44%, transparent 74%)',
          }}
        />
      </motion.div>
    </motion.div>
  );
}
