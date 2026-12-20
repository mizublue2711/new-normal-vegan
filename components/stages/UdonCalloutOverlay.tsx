'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import udonCalloutsData from '@/public/frames/udon_callouts.json';
import { useEditorialStore } from '@/store/useEditorialStore';
import { useUdonIntroReveal } from '@/components/stages/UdonIntroRevealContext';
import type { Locale } from '@/types/editorial';

interface CalloutIngredient {
  id: string;
  labels: Record<Locale, string>;
  color: string;
}

interface CalloutDataset {
  width: number;
  height: number;
  frameCount: number;
  ingredients: CalloutIngredient[];
  tracks: Record<string, [number, number, number][]>;
}

const CALLOUTS = udonCalloutsData as unknown as CalloutDataset;

const CALLOUT_ORDER: Record<string, string> = {
  shiitake: '01',
  udon: '02',
  carrot: '03',
  okra: '04',
  broth: '05',
};

const LOOP_FRAME_END = CALLOUTS.frameCount - 1; // 158
const FADE_OUT_START = LOOP_FRAME_END - 16; // 142 -> smoothly fades to 0 by 158

interface UdonCalloutOverlayProps {
  frameIndex: number;
}

interface ResolvedCallout {
  id: string;
  indexCode: string;
  label: string;
  color: string;
  px: number;
  py: number;
  vis: number;
  side: 'left' | 'right';
  labelY: number;
}

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

export function UdonCalloutOverlay({ frameIndex }: UdonCalloutOverlayProps) {
  const { lang } = useEditorialStore();
  const introHeroReveal = useUdonIntroReveal();
  const containerRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const measure = () => {
      // Use unscaled layout dimensions (offsetWidth/offsetHeight) instead of
      // getBoundingClientRect() so parent CSS transform: scale(...) never causes
      // double-scaling coordinate drift on the callout anchors.
      setSize({ width: el.offsetWidth, height: el.offsetHeight });
      setIsMobile(window.innerWidth < 640);
    };

    measure();
    window.addEventListener('resize', measure);

    let observer: ResizeObserver | undefined;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(measure);
      observer.observe(el);
    }

    return () => {
      window.removeEventListener('resize', measure);
      observer?.disconnect();
    };
  }, []);

  // Only render during Phase 1 (loop_360: 0..158), fading out cleanly before PlatingStage.
  const phaseOpacity = useMemo(() => {
    if (frameIndex < 0 || frameIndex > LOOP_FRAME_END) return 0;
    if (frameIndex <= FADE_OUT_START) return 1;
    const t = (frameIndex - FADE_OUT_START) / Math.max(1, LOOP_FRAME_END - FADE_OUT_START);
    return clamp(1 - t, 0, 1);
  }, [frameIndex]);

  const callouts = useMemo<ResolvedCallout[]>(() => {
    if (phaseOpacity <= 0.01 || size.width <= 0 || size.height <= 0) {
      return [];
    }

    const safeFrame = clamp(Math.round(frameIndex), 0, LOOP_FRAME_END);

    // Compute exact rendered box for objectFit="contain" inside container
    const scale = Math.min(size.width / CALLOUTS.width, size.height / CALLOUTS.height);
    const drawW = CALLOUTS.width * scale;
    const drawH = CALLOUTS.height * scale;
    const offsetX = (size.width - drawW) * 0.5;
    const offsetY = (size.height - drawH) * 0.5;

    const items: ResolvedCallout[] = [];
    for (const ing of CALLOUTS.ingredients) {
      const track = CALLOUTS.tracks[ing.id];
      const point = track?.[safeFrame];
      if (!point) continue;

      const [u, v, rawVis] = point;
      const px = offsetX + u * drawW;
      const py = offsetY + v * drawH;
      const side: 'left' | 'right' = u >= 0.5 ? 'right' : 'left';

      items.push({
        id: ing.id,
        indexCode: CALLOUT_ORDER[ing.id] ?? '00',
        label: ing.labels[lang] ?? ing.labels.en,
        color: ing.color,
        px,
        py,
        vis: clamp(rawVis, 0, 1),
        side,
        labelY: py,
      });
    }

    // On mobile (< 640px), keep at most the 3 clearest front-facing callouts to avoid crowding.
    let activeItems = items;
    if (isMobile) {
      activeItems = [...items]
        .sort((a, b) => b.vis - a.vis)
        .slice(0, 3);
    }

    // Resolve same-side vertical collisions with a minimal downward/upward spread pass.
    const minGap = isMobile ? 38 : 42;
    const topBound = 24;
    const bottomBound = Math.max(topBound + minGap, size.height - 28);

    (['left', 'right'] as const).forEach((sideKey) => {
      const group = activeItems
        .filter((item) => item.side === sideKey)
        .sort((a, b) => a.py - b.py);

      for (let i = 0; i < group.length; i += 1) {
        if (i === 0) {
          group[i].labelY = clamp(group[i].py, topBound, bottomBound);
        } else {
          const prevY = group[i - 1].labelY;
          group[i].labelY = clamp(
            Math.max(group[i].py, prevY + minGap),
            topBound,
            bottomBound
          );
        }
      }

      // Back-propagate upward if the last item hit the bottom bound.
      for (let i = group.length - 2; i >= 0; i -= 1) {
        if (group[i + 1].labelY - group[i].labelY < minGap) {
          group[i].labelY = Math.max(topBound, group[i + 1].labelY - minGap);
        }
      }
    });

    return activeItems;
  }, [frameIndex, lang, isMobile, phaseOpacity, size.height, size.width]);

  if (phaseOpacity <= 0.01) {
    return (
      <div
        ref={containerRef}
        className="pointer-events-none absolute inset-0"
        aria-hidden="true"
      />
    );
  }

  const leaderLen = isMobile ? 16 : 42;
  const maxBoxWidth = isMobile ? 112 : 180;

  return (
    <motion.div
      data-slot="udon-callout-reveal"
      aria-hidden="true"
      style={{ opacity: introHeroReveal ?? 1 }}
      className="pointer-events-none absolute inset-0 z-20"
    >
      <div
        ref={containerRef}
        data-slot="udon-callout-overlay"
        style={{ opacity: phaseOpacity }}
        className="pointer-events-none absolute inset-0 transition-opacity duration-150"
      >
      {/* Crisp 1px SVG leader lines */}
      <svg
        width={size.width || 1}
        height={size.height || 1}
        className="absolute inset-0 overflow-visible"
      >
        {callouts.map((c) => {
          const dir = c.side === 'right' ? 1 : -1;
          const safeMargin = isMobile ? 6 : 8;
          const elbowX = clamp(
            c.px + dir * (leaderLen * 0.55),
            safeMargin,
            Math.max(safeMargin, size.width - safeMargin)
          );
          const endX = clamp(
            c.px + dir * leaderLen,
            isMobile ? maxBoxWidth + 6 : safeMargin,
            isMobile
              ? Math.max(maxBoxWidth + 6, size.width - maxBoxWidth - 6)
              : Math.max(safeMargin, size.width - safeMargin)
          );
          const lineOpacity = clamp(c.vis * 0.9, 0.25, 0.95);

          return (
            <g key={c.id} opacity={lineOpacity}>
              <polyline
                points={`${c.px},${c.py} ${elbowX},${c.labelY} ${endX},${c.labelY}`}
                fill="none"
                stroke="#68A357"
                strokeWidth="1"
              />
            </g>
          );
        })}
      </svg>

      {/* Square 4x4px anchor dots + JetBrains Mono 2-line telemetry labels */}
      {callouts.map((c) => {
        const dir = c.side === 'right' ? 1 : -1;
        const isRight = c.side === 'right';
        const safeMargin = isMobile ? 6 : 8;
        const rawEndX = c.px + dir * leaderLen;
        const clampedEndX = clamp(
          rawEndX,
          isMobile ? maxBoxWidth + safeMargin : safeMargin,
          isMobile
            ? Math.max(maxBoxWidth + safeMargin, size.width - maxBoxWidth - safeMargin)
            : Math.max(safeMargin, size.width - safeMargin)
        );
        const rightBoxLeft = clamp(
          clampedEndX + 4,
          safeMargin,
          Math.max(safeMargin, size.width - maxBoxWidth - safeMargin)
        );
        const leftBoxRight = clamp(
          size.width - clampedEndX + 4,
          safeMargin,
          Math.max(safeMargin, size.width - maxBoxWidth - safeMargin)
        );

        return (
          <React.Fragment key={c.id}>
            {/* 4x4px 0px-radius square anchor dot */}
            <div
              style={{
                left: `${c.px}px`,
                top: `${c.py}px`,
                opacity: clamp(c.vis, 0.25, 1),
                transform: 'translate(-50%, -50%)',
              }}
              className="absolute w-1 h-1 bg-chlorophyll"
            />

            {/* 2-line Botanical Noir telemetry tag */}
            <div
              style={{
                left: isRight ? `${rightBoxLeft}px` : undefined,
                right: !isRight ? `${leftBoxRight}px` : undefined,
                top: `${c.labelY}px`,
                maxWidth: `${maxBoxWidth}px`,
                opacity: clamp(c.vis, 0.22, 1),
                transform: 'translateY(-50%)',
              }}
              className={`absolute bg-botanical/90 border border-moss px-1.5 py-0.5 ${
                isRight ? 'text-left' : 'text-right'
              }`}
            >
              <div className="font-mono text-[8px] sm:text-[9px] leading-none tracking-[0.1em] uppercase text-chlorophyll truncate">
                {`[ ${c.indexCode} // ${c.id.toUpperCase()} ]`}
              </div>
              <div className="font-mono text-[9px] sm:text-[10px] leading-tight tracking-[0.02em] text-cream mt-0.5 truncate">
                {c.label}
              </div>
            </div>
          </React.Fragment>
        );
      })}
      </div>
    </motion.div>
  );
}
