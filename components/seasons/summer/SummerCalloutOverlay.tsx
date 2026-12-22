'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import summerCalloutsData from '@/public/frames/summer_callouts.json';
import { useEditorialStore } from '@/store/useEditorialStore';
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

const CALLOUTS = summerCalloutsData as unknown as CalloutDataset;

const CALLOUT_ORDER: Record<string, string> = {
  tortilla: '01',
  lime: '02',
  mango: '03',
  tomato: '04',
  hummus: '05',
  kale: '06',
};

const SIDE_PREFERENCE: Record<string, 'left' | 'right'> = {
  tortilla: 'right',
  lime: 'left',
  mango: 'right',
  tomato: 'left',
  hummus: 'right',
  kale: 'left',
};

const TURNTABLE_FRAME_END = CALLOUTS.frameCount - 1; // 62
const FADE_OUT_START_P = 0.34;
const FADE_OUT_END_P = 0.44;

export interface SummerCalloutOverlayProps {
  frameIndex: number;
  progress: number;
  bowlDrawW: number;
  bowlDrawH: number;
  bowlTx: number;
  bowlTy: number;
  bowlScale: number;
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

export function SummerCalloutOverlay({
  frameIndex,
  progress,
  bowlDrawW,
  bowlDrawH,
  bowlTx,
  bowlTy,
  bowlScale,
}: SummerCalloutOverlayProps) {
  const { lang } = useEditorialStore();
  const containerRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const measure = () => {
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

  // Visible strictly during Phase 1 (0.00 -> 0.48), fading out cleanly before Phase 2.
  const phaseOpacity = useMemo(() => {
    if (frameIndex < 0 || frameIndex > TURNTABLE_FRAME_END || progress >= FADE_OUT_END_P) {
      return 0;
    }
    if (progress <= FADE_OUT_START_P) return 1;
    const t = (progress - FADE_OUT_START_P) / Math.max(0.001, FADE_OUT_END_P - FADE_OUT_START_P);
    return clamp(1 - t, 0, 1);
  }, [frameIndex, progress]);

  const callouts = useMemo<ResolvedCallout[]>(() => {
    if (
      phaseOpacity <= 0.01 ||
      size.width <= 0 ||
      size.height <= 0 ||
      bowlDrawW <= 0 ||
      bowlDrawH <= 0
    ) {
      return [];
    }

    const safeFrame = clamp(Math.round(frameIndex), 0, TURNTABLE_FRAME_END);

    // Map normalized [u, v] directly into full-viewport screen coordinates matching
    // summer-bowl-layer's CSS transform (left: 50%, top: 50%, translate(-50%,-50%) translate3d(tx,ty,0) scale(s)).
    const scaledW = bowlDrawW * bowlScale;
    const scaledH = bowlDrawH * bowlScale;
    const bowlCenterX = size.width * 0.5 + bowlTx;
    const bowlCenterY = size.height * 0.5 + bowlTy;
    const bowlLeft = bowlCenterX - scaledW * 0.5;
    const bowlTop = bowlCenterY - scaledH * 0.5;

    const items: ResolvedCallout[] = [];
    for (const ing of CALLOUTS.ingredients) {
      const track = CALLOUTS.tracks[ing.id];
      const point = track?.[safeFrame];
      if (!point) continue;

      const [u, v, rawVis] = point;
      const px = bowlLeft + u * scaledW;
      const py = bowlTop + v * scaledH;
      const side: 'left' | 'right' = SIDE_PREFERENCE[ing.id] ?? (u >= 0.5 ? 'right' : 'left');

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

    // Cap mobile (< 640px) simultaneous labels to 3 to prevent crowding at 390×844.
    let activeItems = items;
    if (isMobile) {
      activeItems = [...items]
        .sort((a, b) => b.vis - a.vis)
        .slice(0, 3);
    }

    // Resolve same-side vertical collisions with viewport-aware bounds (clearing HudHeader 56px & bottom caption).
    const minGap = isMobile ? 44 : 48;
    const topBound = 84;
    const bottomBound = Math.max(topBound + minGap, size.height - (isMobile ? 168 : 156));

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

      for (let i = group.length - 2; i >= 0; i -= 1) {
        if (group[i + 1].labelY - group[i].labelY < minGap) {
          group[i].labelY = Math.max(topBound, group[i + 1].labelY - minGap);
        }
      }
    });

    return activeItems;
  }, [
    bowlDrawH,
    bowlDrawW,
    bowlScale,
    bowlTx,
    bowlTy,
    frameIndex,
    isMobile,
    lang,
    phaseOpacity,
    size.height,
    size.width,
  ]);

  if (phaseOpacity <= 0.01) {
    return (
      <div
        ref={containerRef}
        className="pointer-events-none absolute inset-0 z-[25]"
        aria-hidden="true"
      />
    );
  }

  const leaderLen = isMobile ? 22 : 76;
  const maxBoxWidth = isMobile ? 132 : 210;
  const safeMargin = isMobile ? 8 : 20;

  return (
    <div
      ref={containerRef}
      data-slot="summer-callout-overlay"
      aria-hidden="true"
      style={{ opacity: phaseOpacity }}
      className="pointer-events-none absolute inset-0 z-[25] transition-opacity duration-150"
    >
      {/* Crisp 1px SVG leader lines */}
      <svg
        width={size.width || 1}
        height={size.height || 1}
        className="absolute inset-0 overflow-visible"
      >
        {callouts.map((c) => {
          const dir = c.side === 'right' ? 1 : -1;
          const elbowX = clamp(
            c.px + dir * (leaderLen * 0.52),
            safeMargin,
            Math.max(safeMargin, size.width - safeMargin)
          );
          const rawEndX = c.px + dir * leaderLen;
          const endX = isRightClampedEndX(c.side, rawEndX, size.width, maxBoxWidth, safeMargin);
          const lineOpacity = clamp(c.vis * 0.92, 0.35, 0.95);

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

      {/* Square 4x4px 0px-radius anchor dots + unclipped JetBrains Mono telemetry tags */}
      {callouts.map((c) => {
        const dir = c.side === 'right' ? 1 : -1;
        const isRight = c.side === 'right';
        const rawEndX = c.px + dir * leaderLen;
        const endX = isRightClampedEndX(c.side, rawEndX, size.width, maxBoxWidth, safeMargin);

        const rightBoxLeft = clamp(
          endX + 6,
          safeMargin,
          Math.max(safeMargin, size.width - maxBoxWidth - safeMargin)
        );
        const leftBoxRight = clamp(
          size.width - endX + 6,
          safeMargin,
          Math.max(safeMargin, size.width - maxBoxWidth - safeMargin)
        );

        return (
          <React.Fragment key={c.id}>
            <div
              style={{
                left: `${c.px}px`,
                top: `${c.py}px`,
                opacity: clamp(c.vis, 0.35, 1),
                transform: 'translate(-50%, -50%)',
              }}
              className="absolute w-1 h-1 bg-chlorophyll"
            />
            <div
              style={{
                left: isRight ? `${rightBoxLeft}px` : undefined,
                right: !isRight ? `${leftBoxRight}px` : undefined,
                top: `${c.labelY}px`,
                maxWidth: `${maxBoxWidth}px`,
                opacity: clamp(c.vis, 0.3, 1),
                transform: 'translateY(-50%)',
              }}
              className={`absolute bg-botanical/92 border border-moss px-2 py-1 whitespace-nowrap ${
                isRight ? 'text-left' : 'text-right'
              }`}
            >
              <div className="font-mono text-[8px] sm:text-[9px] leading-none tracking-[0.1em] uppercase text-chlorophyll">
                {`[ ${c.indexCode} // ${c.id.toUpperCase()} ]`}
              </div>
              <div className="font-mono text-[9px] sm:text-[10px] leading-tight tracking-[0.02em] text-cream mt-0.5">
                {c.label}
              </div>
            </div>
          </React.Fragment>
        );
      })}
    </div>
  );
}

function isRightClampedEndX(
  side: 'left' | 'right',
  rawEndX: number,
  viewportW: number,
  maxBoxWidth: number,
  safeMargin: number
): number {
  if (side === 'right') {
    const maxEnd = Math.max(safeMargin, viewportW - maxBoxWidth - safeMargin - 6);
    return clamp(rawEndX, safeMargin, maxEnd);
  }
  const minEnd = Math.min(viewportW - safeMargin, maxBoxWidth + safeMargin + 6);
  return clamp(rawEndX, minEnd, Math.max(minEnd, viewportW - safeMargin));
}
