'use client';

import React, { useEffect, useState } from 'react';
import { motion, type MotionValue } from 'motion/react';
import {
  computeBackdropLayout,
  PEDESTAL_CALIBRATION,
  type BackdropLayout,
} from '@/data/pedestal-calibration';

interface BotanicParallaxBackdropProps {
  /** Scroll-driven vertical offset (in px, negative values shift upward toward the pedestal). */
  parallaxY?: MotionValue<number> | number;
  /** Scroll-driven frosted dark scrim opacity (e.g., 0.70 across Sections 1-3, easing to 0.42 in Finale). */
  scrimOpacity?: MotionValue<number> | number;
  /** Optional neutral-returning depth zoom multiplier (1.00 -> 1.08 during intro, easing back to 1.00 before finale). */
  bgScale?: MotionValue<number> | number;
  /** Shows a red crosshair at rockTopCenter and pedestal width span when ?debug=pedestal is active. */
  debugMode?: boolean;
  /** Optional static Y override used during debug scrubbing. */
  debugParallaxY?: number;
}

export function BotanicParallaxBackdrop({
  parallaxY,
  scrimOpacity,
  bgScale = 1,
  debugMode = false,
  debugParallaxY,
}: BotanicParallaxBackdropProps) {
  const [viewport, setViewport] = useState({ w: 1280, h: 800 });

  useEffect(() => {
    const update = () => {
      setViewport({
        w: window.innerWidth || 1280,
        h: window.innerHeight || 800,
      });
    };
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  const layout: BackdropLayout = computeBackdropLayout(viewport.w, viewport.h);
  const resolvedY =
    debugMode && typeof debugParallaxY === 'number'
      ? debugParallaxY
      : parallaxY !== undefined
        ? parallaxY
        : 0;

  return (
    <div
      aria-hidden="true"
      data-slot="botanic-parallax-backdrop"
      className="fixed inset-0 z-0 pointer-events-none overflow-x-clip bg-[#040A07]"
    >
      <motion.div
        style={{
          width: `${layout.drawW}px`,
          height: `${layout.drawH}px`,
          left: `${layout.left}px`,
          top: 0,
          y: resolvedY,
          scale: bgScale,
          transformOrigin: '50% 50%',
        }}
        className="absolute will-change-transform select-none"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={PEDESTAL_CALIBRATION.background.src}
          alt=""
          draggable={false}
          width={PEDESTAL_CALIBRATION.background.width}
          height={PEDESTAL_CALIBRATION.background.height}
          className="block w-full h-full object-fill select-none"
        />

        {/* Debug crosshair anchored strictly to normalized rockTopCenter on the image plane */}
        {debugMode ? (
          <div
            data-slot="debug-rock-marker"
            style={{
              left: `${PEDESTAL_CALIBRATION.background.rockTopCenter.u * 100}%`,
              top: `${PEDESTAL_CALIBRATION.background.rockTopCenter.v * 100}%`,
              width: `${PEDESTAL_CALIBRATION.background.rockWidthRatio * 100}%`,
            }}
            className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none"
          >
            {/* Horizontal span showing calibrated rockWidthRatio */}
            <div className="w-full h-px bg-red-500/80" />
            {/* Vertical crosshair stem */}
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-px h-10 bg-red-500" />
            {/* Center dot */}
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-2.5 h-2.5 border border-red-500 bg-red-500/25" />
            <span className="absolute left-1/2 top-3 -translate-x-1/2 whitespace-nowrap font-mono text-[10px] leading-none text-red-400 bg-black/80 px-1 py-0.5 border border-red-500/70">
              {`ROCK (${PEDESTAL_CALIBRATION.background.rockTopCenter.u.toFixed(3)}, ${PEDESTAL_CALIBRATION.background.rockTopCenter.v.toFixed(3)})`}
            </span>
          </div>
        ) : null}
      </motion.div>

      {/* Infinite abyss bottom fade so 9:16 forest dissolves seamlessly into #040A07 */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(to bottom, rgba(4, 10, 7, 0.14) 0%, rgba(4, 10, 7, 0.04) 42%, rgba(4, 10, 7, 0.18) 76%, #040A07 100%)',
        }}
      />

      {/* Seamless scroll-eased frosted dark glass scrim (no hard seam between Section 3 and #udon-finale) */}
      {scrimOpacity !== undefined ? (
        <motion.div
          aria-hidden="true"
          data-slot="botanic-glass-scrim"
          style={{ opacity: scrimOpacity }}
          className="absolute inset-0 pointer-events-none bg-[#040A07] backdrop-blur-md"
        />
      ) : null}
    </div>
  );
}
