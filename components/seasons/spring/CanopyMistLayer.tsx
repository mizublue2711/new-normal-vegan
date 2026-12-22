'use client';

import React from 'react';
import { motion, useTransform, type MotionValue } from 'motion/react';

interface CanopyMistLayerProps {
  /** Isolated scroll progress scoped strictly to #canopy-intro (0.00 -> 1.00). */
  introProgress: MotionValue<number>;
}

/**
 * Lightweight, procedural atmospheric mist veil at z-[22]:
 * - Sits between the Udon bowl canvas (z-20) and the foreground canopy wings (z-[25]).
 * - Zero video or raster image assets: pure CSS radial gradients + inline SVG feTurbulence haze.
 * - At introProgress 0.00: dense botanical mist veils the center seam (opacity: 0.85).
 * - Across 0.00 -> 0.80: mist plumes drift outward and dissolve smoothly (opacity -> 0).
 */
export function CanopyMistLayer({ introProgress }: CanopyMistLayerProps) {
  const veilOpacity = useTransform(introProgress, [0, 0.18, 0.8, 1], [0.85, 0.82, 0, 0]);
  const leftPlumeX = useTransform(introProgress, [0, 0.8], ['0%', '-26%']);
  const rightPlumeX = useTransform(introProgress, [0, 0.8], ['0%', '26%']);
  const plumeScale = useTransform(introProgress, [0, 0.8], [1, 1.18]);

  return (
    <motion.div
      aria-hidden="true"
      data-slot="canopy-mist-layer"
      style={{ opacity: veilOpacity }}
      className="fixed inset-0 z-[22] pointer-events-none overflow-x-clip select-none"
    >
      {/* Inline SVG fractal-noise atmospheric haze */}
      <svg
        className="absolute inset-0 h-full w-full opacity-[0.22] mix-blend-screen"
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="none"
        viewBox="0 0 800 600"
      >
        <defs>
          <filter id="nnv-canopy-mist-noise" x="-10%" y="-10%" width="120%" height="120%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.008 0.018"
              numOctaves="3"
              seed="7"
              result="noise"
            />
            <feColorMatrix
              type="matrix"
              values="
                0 0 0 0 0.56
                0 0 0 0 0.67
                0 0 0 0 0.58
                0 0 0 0.58 0"
            />
          </filter>
          <radialGradient id="nnv-mist-seam-mask" cx="50%" cy="52%" r="54%">
            <stop offset="0%" stopColor="white" stopOpacity="1" />
            <stop offset="55%" stopColor="white" stopOpacity="0.68" />
            <stop offset="100%" stopColor="white" stopOpacity="0" />
          </radialGradient>
          <mask id="nnv-mist-fade-mask">
            <rect width="800" height="600" fill="url(#nnv-mist-seam-mask)" />
          </mask>
        </defs>
        <rect
          width="800"
          height="600"
          filter="url(#nnv-canopy-mist-noise)"
          mask="url(#nnv-mist-fade-mask)"
        />
      </svg>

      {/* Center seam dense botanical abyss veil */}
      <motion.div
        style={{ scale: plumeScale }}
        className="absolute inset-0 will-change-transform"
      >
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 48% 62% at 50% 50%, rgba(14, 24, 19, 0.88) 0%, rgba(4, 10, 7, 0.62) 48%, transparent 82%)',
          }}
        />
      </motion.div>

      {/* Left drifting mist plume */}
      <motion.div
        style={{ x: leftPlumeX, scale: plumeScale }}
        className="absolute inset-y-[-10%] -left-[12%] w-[78vw] will-change-transform canopy-mist-drift-left"
      >
        <div
          className="h-full w-full"
          style={{
            background:
              'radial-gradient(ellipse 68% 58% at 62% 48%, rgba(140, 162, 146, 0.34) 0%, rgba(28, 42, 34, 0.42) 38%, transparent 74%)',
          }}
        />
      </motion.div>

      {/* Right drifting mist plume */}
      <motion.div
        style={{ x: rightPlumeX, scale: plumeScale }}
        className="absolute inset-y-[-10%] -right-[12%] w-[78vw] will-change-transform canopy-mist-drift-right"
      >
        <div
          className="h-full w-full"
          style={{
            background:
              'radial-gradient(ellipse 68% 58% at 38% 56%, rgba(140, 162, 146, 0.30) 0%, rgba(22, 36, 28, 0.44) 40%, transparent 76%)',
          }}
        />
      </motion.div>
    </motion.div>
  );
}
