'use client';

import React, { useEffect, useRef } from 'react';
import { useReducedMotion } from 'motion/react';

interface FireflySeed {
  baseX: number;
  baseY: number;
  driftX: number;
  driftY: number;
  speedX: number;
  speedY: number;
  phase: number;
  pulseSpeed: number;
  pulsePhase: number;
  radius: number;
  color: string;
}

const FIREFLY_COUNT = 24;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a += 0x6d2b79f5;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createFireflies(): FireflySeed[] {
  const rand = mulberry32(20260921);
  const flies: FireflySeed[] = [];

  for (let i = 0; i < FIREFLY_COUNT; i++) {
    const isLeft = i % 2 === 0;
    const isUpperSky = i >= FIREFLY_COUNT - 4;
    const isAmber = i % 3 !== 0;

    // Bias strongly to left/right herbal meadow flanks, avoiding center noodle bowl & caption text.
    const baseX = isLeft
      ? 0.05 + rand() * 0.33
      : 0.62 + rand() * 0.33;
    const baseY = isUpperSky
      ? 0.22 + rand() * 0.22
      : 0.42 + rand() * 0.4;

    flies.push({
      baseX,
      baseY,
      driftX: 0.014 + rand() * 0.022,
      driftY: 0.012 + rand() * 0.02,
      speedX: 0.22 + rand() * 0.26,
      speedY: 0.18 + rand() * 0.24,
      phase: rand() * Math.PI * 2,
      pulseSpeed: 0.75 + rand() * 1.15,
      pulsePhase: rand() * Math.PI * 2,
      radius: 1.5 + rand() * 1.8,
      color: isAmber ? '232, 197, 110' : '158, 209, 123', // #E8C56E / #9ED17B
    });
  }

  return flies;
}

const FIREFLIES = createFireflies();

/**
 * Lightweight, code-driven <canvas> firefly layer isolated inside #autumn-motion-stage:
 * - Zero image/video assets; 24 deterministic warm-amber (#E8C56E) & pale-botanical (#9ED17B) glows.
 * - Concentrated around the herbal meadow and table flanks (avoiding center caption text).
 * - Cleans up rAF & ResizeObserver automatically when SeasonalChamber unmounts Autumn.
 * - Freezes cleanly into a calm static frame under prefers-reduced-motion: reduce.
 */
export function AutumnFireflies() {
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
      ctx.globalCompositeOperation = 'lighter';

      for (let i = 0; i < FIREFLIES.length; i++) {
        const f = FIREFLIES[i];
        const xNorm =
          f.baseX +
          Math.sin(elapsedSec * f.speedX + f.phase) * f.driftX +
          Math.cos(elapsedSec * f.speedX * 0.5 + f.phase * 1.3) * (f.driftX * 0.45);
        const yNorm =
          f.baseY +
          Math.cos(elapsedSec * f.speedY + f.phase * 0.8) * f.driftY +
          Math.sin(elapsedSec * f.speedY * 0.6 + f.phase) * (f.driftY * 0.35);

        const x = xNorm * width;
        const y = yNorm * height;

        const twinkle = reducedMotion
          ? 0.55
          : 0.22 + 0.78 * Math.pow(0.5 + 0.5 * Math.sin(elapsedSec * f.pulseSpeed + f.pulsePhase), 1.8);

        const haloRadius = f.radius * (6.5 + twinkle * 2.5);
        const grad = ctx.createRadialGradient(x, y, 0, x, y, haloRadius);
        grad.addColorStop(0, `rgba(${f.color}, ${(0.88 * twinkle).toFixed(3)})`);
        grad.addColorStop(0.28, `rgba(${f.color}, ${(0.36 * twinkle).toFixed(3)})`);
        grad.addColorStop(0.62, `rgba(${f.color}, ${(0.1 * twinkle).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${f.color}, 0)`);

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, haloRadius, 0, Math.PI * 2);
        ctx.fill();

        // Crisp inner core spark
        ctx.fillStyle = `rgba(255, 248, 224, ${(0.92 * twinkle).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(x, y, f.radius * 0.62, 0, Math.PI * 2);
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
      data-slot="autumn-fireflies"
      className="pointer-events-none select-none absolute inset-0 z-[23] h-full w-full"
    />
  );
}
