'use client';

import React, { useEffect, useRef } from 'react';
import { useReducedMotion } from 'motion/react';

interface EmberSeed {
  baseX: number;
  baseY: number;
  riseSpeed: number;
  swayAmp: number;
  swaySpeed: number;
  phase: number;
  pulseSpeed: number;
  radius: number;
  color: string;
  alpha: number;
}

interface SteamSeed {
  xOffset: number; // -0.5 .. 0.5 of rimWidthPx
  speed: number;
  phase: number;
  driftAmp: number;
  widthScale: number;
  heightScale: number;
}

const EMBER_COUNT = 26;
const STEAM_COUNT = 9;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a += 0x6d2b79f5;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createEmbers(): EmberSeed[] {
  const rand = mulberry32(20261221);
  const items: EmberSeed[] = [];

  for (let i = 0; i < EMBER_COUNT; i++) {
    const isDust = i % 4 === 0;
    const isLeftFlank = i % 3 === 0;
    const baseX = isLeftFlank ? 0.04 + rand() * 0.28 : 0.64 + rand() * 0.32;
    const baseY = rand();

    items.push({
      baseX,
      baseY,
      riseSpeed: isDust ? 0.018 + rand() * 0.02 : 0.032 + rand() * 0.038,
      swayAmp: 0.012 + rand() * 0.022,
      swaySpeed: 0.35 + rand() * 0.45,
      phase: rand() * Math.PI * 2,
      pulseSpeed: 0.9 + rand() * 1.4,
      radius: isDust ? 1.2 + rand() * 1.4 : 1.4 + rand() * 2.1,
      color: isDust ? '242, 239, 233' : i % 2 === 0 ? '232, 168, 90' : '242, 198, 130',
      alpha: isDust ? 0.24 : 0.58,
    });
  }

  return items;
}

function createSteam(): SteamSeed[] {
  const rand = mulberry32(98172635);
  const items: SteamSeed[] = [];

  for (let i = 0; i < STEAM_COUNT; i++) {
    items.push({
      xOffset: -0.36 + (i / Math.max(1, STEAM_COUNT - 1)) * 0.72 + (rand() - 0.5) * 0.1,
      speed: 0.16 + rand() * 0.11,
      phase: rand(),
      driftAmp: 12 + rand() * 20,
      widthScale: 0.28 + rand() * 0.22,
      heightScale: 0.75 + rand() * 0.55,
    });
  }

  return items;
}

const EMBERS = createEmbers();
const STEAM = createSteam();

export interface WinterEmbersLayerProps {
  /** Pot rim center X in viewport px for Act 3 steam origin. */
  rimScreenX: number;
  /** Pot rim top Y in viewport px for Act 3 steam origin. */
  rimScreenY: number;
  /** Pot rim width in viewport px. */
  rimWidthPx: number;
  /** 0..1 opacity for wispy rising steam (fades in during Act 3, p >= 0.64). */
  steamOpacity: number;
  /** 0..1 opacity for overall ember/dust field. */
  emberOpacity?: number;
}

/**
 * Lightweight, code-driven <canvas> atmosphere layer for Winter:
 * - Warm rising embers & soft winter light dust drifting around the table and fireplace glow.
 * - Soft wispy warm steam rising gently from the calibrated mulled-wine pot rim in Act 3.
 * - Cleans up rAF & ResizeObserver automatically on SeasonalChamber unmount.
 * - Renders a calm static frame under prefers-reduced-motion: reduce.
 */
export function WinterEmbersLayer({
  rimScreenX,
  rimScreenY,
  rimWidthPx,
  steamOpacity,
  emberOpacity = 1,
}: WinterEmbersLayerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reducedMotion = Boolean(useReducedMotion());
  const stateRef = useRef({
    rimScreenX,
    rimScreenY,
    rimWidthPx,
    steamOpacity,
    emberOpacity,
  });

  stateRef.current = {
    rimScreenX,
    rimScreenY,
    rimWidthPx,
    steamOpacity,
    emberOpacity,
  };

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
      const {
        rimScreenX: rx,
        rimScreenY: ry,
        rimWidthPx: rw,
        steamOpacity: sOp,
        emberOpacity: eOp,
      } = stateRef.current;

      ctx.clearRect(0, 0, width, height);

      // 1. Wispy warm steam rising softly from the mulled-wine pot rim (Act 3)
      if (sOp > 0.01 && rw > 10) {
        const steamHeight = Math.max(120, Math.min(220, rw * 1.15));
        for (let i = 0; i < STEAM.length; i++) {
          const st = STEAM[i];
          const life = reducedMotion
            ? st.phase
            : (st.phase + elapsedSec * st.speed) % 1;
          // Smooth bell fade: 0 -> peak -> 0
          const envelope = Math.sin(life * Math.PI);
          const alpha = sOp * envelope * 0.14;
          if (alpha <= 0.002) continue;

          const curl = reducedMotion
            ? 0
            : Math.sin(life * Math.PI * 2 + elapsedSec * 0.7 + i * 1.1) * st.driftAmp * life;
          const x = rx + st.xOffset * rw + curl;
          const y = ry - life * steamHeight;
          const r = rw * st.widthScale * (0.45 + life * 0.85);

          ctx.save();
          ctx.translate(x, y);
          ctx.scale(0.85, st.heightScale);
          const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
          grad.addColorStop(0, `rgba(242, 236, 224, ${alpha.toFixed(3)})`);
          grad.addColorStop(0.45, `rgba(232, 222, 206, ${(alpha * 0.45).toFixed(3)})`);
          grad.addColorStop(1, 'rgba(232, 222, 206, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // 2. Warm rising embers & soft winter light dust
      if (eOp > 0.01) {
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < EMBERS.length; i++) {
          const em = EMBERS[i];
          const cycleY = reducedMotion
            ? em.baseY
            : (em.baseY - elapsedSec * em.riseSpeed) % 1;
          const yNorm = cycleY < 0 ? cycleY + 1 : cycleY;
          const edgeFade = Math.min(1, yNorm / 0.12) * Math.min(1, (1 - yNorm) / 0.12);

          const xNorm =
            em.baseX +
            Math.sin((reducedMotion ? 0 : elapsedSec) * em.swaySpeed + em.phase) * em.swayAmp;
          const twinkle = reducedMotion
            ? 0.6
            : 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(elapsedSec * em.pulseSpeed + em.phase));

          const alpha = em.alpha * eOp * edgeFade * twinkle;
          if (alpha <= 0.004) continue;

          const x = xNorm * width;
          const y = yNorm * height;
          const haloR = em.radius * (5.2 + twinkle * 1.8);

          const grad = ctx.createRadialGradient(x, y, 0, x, y, haloR);
          grad.addColorStop(0, `rgba(${em.color}, ${(alpha * 0.9).toFixed(3)})`);
          grad.addColorStop(0.32, `rgba(${em.color}, ${(alpha * 0.32).toFixed(3)})`);
          grad.addColorStop(1, `rgba(${em.color}, 0)`);

          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(x, y, haloR, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = `rgba(255, 245, 224, ${(alpha * 0.95).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(x, y, em.radius * 0.58, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalCompositeOperation = 'source-over';
      }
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
      data-slot="winter-embers-layer"
      className="pointer-events-none select-none absolute inset-0 z-[22] h-full w-full"
    />
  );
}
