'use client';

import React from 'react';
import type { BackdropLayout, PedestalLandingSolution } from '@/data/pedestal-calibration';

interface PedestalDebugOverlayProps {
  progress: number;
  onProgressChange: (value: number) => void;
  showCrosshairs: boolean;
  onToggleCrosshairs: () => void;
  viewport: { w: number; h: number };
  layout: BackdropLayout;
  parallaxY: number;
  landing: PedestalLandingSolution;
}

export function PedestalDebugOverlay({
  progress,
  onProgressChange,
  showCrosshairs,
  onToggleCrosshairs,
  viewport,
  layout,
  parallaxY,
  landing,
}: PedestalDebugOverlayProps) {
  const frameIdx = Math.min(62, Math.max(0, Math.round(progress * 62)));

  return (
    <div
      data-slot="pedestal-debug-hud"
      className="fixed bottom-4 left-4 z-50 w-[290px] sm:w-[320px] bg-black/88 backdrop-blur-md border border-red-500/80 p-3 font-mono text-[10px] leading-snug text-neutral-100 pointer-events-auto"
    >
      <div className="flex items-center justify-between gap-2 border-b border-red-500/40 pb-2 mb-2">
        <span className="text-red-400 tracking-wider uppercase font-medium">
          [ DEBUG // PEDESTAL ]
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleCrosshairs}
            className="px-1.5 py-0.5 border border-red-500/60 text-red-300 hover:bg-red-500/20 cursor-pointer"
          >
            {showCrosshairs ? 'MARKS: ON' : 'MARKS: OFF'}
          </button>
          <button
            type="button"
            onClick={() => onProgressChange(1)}
            className="px-1.5 py-0.5 border border-neutral-500 text-neutral-200 hover:border-red-400 cursor-pointer"
          >
            P=1.0
          </button>
        </div>
      </div>

      <label className="block mb-2">
        <div className="flex items-center justify-between text-[10px] mb-1">
          <span className="text-neutral-400">food_dropping scrub</span>
          <span className="text-red-300 tabular-nums">
            {`p=${progress.toFixed(2)}  f=${String(frameIdx + 1).padStart(4, '0')}/0063`}
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={progress}
          onChange={(e) => onProgressChange(parseFloat(e.target.value))}
          className="w-full accent-red-500 cursor-pointer"
        />
      </label>

      <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-[9px] text-neutral-300 tabular-nums border-t border-neutral-800 pt-2">
        <span>{`vp: ${viewport.w}×${viewport.h}`}</span>
        <span>{`bg: ${Math.round(layout.drawW)}×${Math.round(layout.drawH)}`}</span>
        <span>{`pY: ${parallaxY.toFixed(1)}px`}</span>
        <span>{`endY: ${layout.endParallaxY.toFixed(1)}px`}</span>
        <span>{`rock: (${landing.rockScreenX.toFixed(1)}, ${landing.rockScreenY.toFixed(1)})`}</span>
        <span>{`land: (${landing.landedX.toFixed(1)}, ${landing.landedY.toFixed(1)})`}</span>
        <span>{`tx/ty: ${landing.targetX.toFixed(1)}, ${landing.targetY.toFixed(1)}`}</span>
        <span>{`scale: ${landing.targetScale.toFixed(3)}`}</span>
        <span>{`bowlW: ${landing.bowlScreenW.toFixed(0)}px`}</span>
        <span className={landing.deltaPx < 1 ? 'text-emerald-400' : 'text-red-400'}>
          {`Δ: ${landing.deltaPx.toFixed(2)}px`}
        </span>
      </div>
    </div>
  );
}
