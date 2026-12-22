'use client';

import React, { useEffect, useRef } from 'react';
import { useReducedMotion } from 'motion/react';

interface BokehOrbSeed {
  baseX: number;
  baseY: number;
  driftX: number;
  driftY: number;
  speedX: number;
  speedY: number;
  phase: number;
  shimmerSpeed: number;
  shimmerPhase: number;
  radiusPx: number;
  baseAlpha: number;
  color: string;
}

const ORB_COUNT = 26;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a += 0x6d2b79f5;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createBokehOrbs(): BokehOrbSeed[] {
  const rand = mulberry32(20260621);
  const orbs: BokehOrbSeed[] = [];

  for (let i = 0; i < ORB_COUNT; i++) {
    // 10 orbs filtering through the upper-right sunlit canopy;
    // 8 on the left flank; 8 on the right mid/lower flank (keeping center bowl & bottom caption calm).
    let baseX: number;
    let baseY: number;
    let isWarmSun: boolean;

    if (i < 10) {
      baseX = 0.62 + rand() * 0.34;
      baseY = 0.06 + rand() * 0.38;
      isWarmSun = rand() < 0.72;
    } else if (i < 18) {
      baseX = 0.04 + rand() * 0.28;
      baseY = 0.16 + rand() * 0.56;
      isWarmSun = rand() < 0.38;
    } else {
      baseX = 0.70 + rand() * 0.26;
      baseY = 0.38 + rand() * 0.38;
      isWarmSun = rand() < 0.48;
    }

    const colorPoolWarm = [
      '242, 201, 125', // #F2C97D sunlit amber
      '232, 184, 90', // #E8B85A warm gold
    ];
    const colorPoolMist = [
      '221, 233, 223', // #DDE9DF misty cool-white
      '158, 209, 123', // #9ED17B botanical sage
    ];
    const palette = isWarmSun ? colorPoolWarm : colorPoolMist;
    const color = palette[Math.floor(rand() * palette.length)];

    const depth = rand(); // 0 = far/small, 1 = close/large soft bokeh
    const radiusPx = 14 + depth * 46;
    const baseAlpha = isWarmSun ? 0.075 + (1 - depth) * 0.085 : 0.06 + (1 - depth) * 0.07;

    orbs.push({
      baseX,
      baseY,
      driftX: 0.012 + rand() * 0.022,
      driftY: 0.018 + rand() * 0.032,
      speedX: 0.14 + rand() * 0.18,
      speedY: 0.16 + rand() * 0.22,
      phase: rand() * Math.PI * 2,
      shimmerSpeed: 0.45 + rand() * 0.65,
      shimmerPhase: rand() * Math.PI * 2,
      radiusPx,
      baseAlpha,
      color,
    });
  }

  return orbs;
}

const BOKEH_ORBS = createBokehOrbs();

/**
 * Lightweight, pure-code <canvas> warm-sunlit mist bokeh layer isolated inside #summer-motion-stage:
 * - Zero image/video assets; 26 deterministic translucent radial orbs blending misty cool-white /
 *   botanical sage (#DDE9DF, #9ED17B) with warm summer sunlight accents (#F2C97D, #E8B85A).
 * - Biased gently toward the upper-right sunlit canopy and left/right flanks so center callouts
 *   and lower caption text remain effortless to read.
 * - Cleans up rAF & ResizeObserver automatically on SeasonalChamber unmount.
 * - Freezes cleanly into a calm static frame under prefers-reduced-motion: reduce.
 */
export function SummerBokehLayer() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reducedMotion = Boolean(useReducedMotion());

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let rafId = 0;
    const startTime = performance.now();

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawFrame = (elapsedSec: number) => {
      ctx.clearRect(0, 0, width, height);
      ctx.globalCompositeOperation = 'screen';
      const vpScale = width < 640 ? 0.68 : 1;

      for (let i = 0; i < BOKEH_ORBS.length; i++) {
        const orb = BOKEH_ORBS[i];
        const xNorm =
          orb.baseX +
          Math.sin(elapsedSec * orb.speedX + orb.phase) * orb.driftX +
          Math.cos(elapsedSec * orb.speedX * 0.55 + orb.phase * 1.4) * (orb.driftX * 0.35);
        // Gentle upward/diagonal float with smooth harmonic return
        const yNorm =
          orb.baseY -
          Math.sin(elapsedSec * orb.speedY + orb.phase * 0.9) * orb.driftY +
          Math.cos(elapsedSec * orb.speedY * 0.45 + orb.phase) * (orb.driftY * 0.3);

        const x = xNorm * width;
        const y = yNorm * height;

        const shimmer = reducedMotion
          ? 0.72
          : 0.48 + 0.52 * (0.5 + 0.5 * Math.sin(elapsedSec * orb.shimmerSpeed + orb.shimmerPhase));

        const r = orb.radiusPx * vpScale * (0.94 + shimmer * 0.12);
        const alpha = orb.baseAlpha * shimmer;

        const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
        grad.addColorStop(0, `rgba(${orb.color}, ${(alpha * 1.25).toFixed(3)})`);
        grad.addColorStop(0.45, `rgba(${orb.color}, ${(alpha * 0.68).toFixed(3)})`);
        grad.addColorStop(0.78, `rgba(${orb.color}, ${(alpha * 0.22).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${orb.color}, 0)`);

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalCompositeOperation = 'source-over';
    };

    resize();
    drawFrame(0);

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            resize();
            if (reducedMotion) {
              drawFrame(0);
            }
          })
        : null;
    resizeObserver?.observe(canvas);

    if (!reducedMotion) {
      const tick = (now: number) => {
        drawFrame((now - startTime) / 1000);
        rafId = window.requestAnimationFrame(tick);
      };
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
      resizeObserver?.disconnect();
    };
  }, [reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-slot="summer-bokeh-layer"
      className="pointer-events-none select-none absolute inset-0 z-[23] h-full w-full"
    />
  );
}
