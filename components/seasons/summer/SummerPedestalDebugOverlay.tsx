'use client';

import React from 'react';
import type { SummerPedestalSolution } from '@/data/summer-calibration';
import { SUMMER_CALIBRATION } from '@/data/summer-calibration';

interface SummerPedestalDebugOverlayProps {
  progress: number;
  onProgressChange: (value: number) => void;
  showCrosshairs: boolean;
  onToggleCrosshairs: () => void;
  viewport: { w: number; h: number };
  solution: SummerPedestalSolution;
  islandOpacity?: number;
  pedestalBlend?: number;
  activeBowlScale?: number;
}

const PRESET_STOPS = [
  { label: '0.25', value: 0.25 },
  { label: '0.65', value: 0.65 },
  { label: '0.82', value: 0.82 },
  { label: '1.00', value: 1 },
] as const;

export function SummerPedestalDebugOverlay({
  progress,
  onProgressChange,
  showCrosshairs,
  onToggleCrosshairs,
  viewport,
  solution,
  islandOpacity = 1,
  pedestalBlend = 1,
  activeBowlScale = 1,
}: SummerPedestalDebugOverlayProps) {
  const { anchor } = solution;
  const clearanceOk = solution.headerClearancePx >= 0;
  const deltaOk = solution.deltaPx < 1;

  return (
    <>
      {/* Full-viewport crosshairs & clearance guides */}
      {showCrosshairs ? (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-[45] pointer-events-none"
        >
          {/* HudHeader bottom line (56px) */}
          <div
            style={{ top: `${SUMMER_CALIBRATION.hudHeaderHeightPx}px` }}
            className="absolute inset-x-0 border-t border-dashed border-amber-400/75"
          >
            <span className="absolute right-2 top-0.5 bg-black/80 px-1 font-mono text-[9px] text-amber-300 tabular-nums">
              {`HudHeader ${SUMMER_CALIBRATION.hudHeaderHeightPx}px`}
            </span>
          </div>

          {/* Top-most floating ingredient crown guide */}
          <div
            style={{ top: `${solution.topIngredientScreenY}px` }}
            className={`absolute inset-x-0 border-t border-dotted ${
              clearanceOk ? 'border-emerald-400/75' : 'border-red-500'
            }`}
          >
            <span
              className={`absolute left-2 -top-4 bg-black/80 px-1 font-mono text-[9px] tabular-nums ${
                clearanceOk ? 'text-emerald-300' : 'text-red-400'
              }`}
            >
              {`topIngredient y=${solution.topIngredientScreenY.toFixed(0)}px (clr=${solution.headerClearancePx.toFixed(0)}px)`}
            </span>
          </div>

          {/* Inner arch width bracket at moss plateau height */}
          <div
            style={{
              left: `${solution.mossScreenX - solution.archInnerWidthPx * 0.5}px`,
              top: `${solution.mossScreenY - 10}px`,
              width: `${solution.archInnerWidthPx}px`,
              height: '20px',
            }}
            className="absolute border-x border-emerald-400/80"
          />

          {/* islandMossCenter crosshair (emerald) */}
          <div
            style={{
              left: `${solution.mossScreenX}px`,
              top: `${solution.mossScreenY}px`,
            }}
            className="absolute -translate-x-1/2 -translate-y-1/2"
          >
            <div className="w-10 h-px bg-emerald-400" />
            <div className="h-10 w-px bg-emerald-400 absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" />
            <span className="absolute left-4 top-2 whitespace-nowrap bg-black/85 px-1 font-mono text-[9px] text-emerald-300 tabular-nums">
              {`moss (${solution.mossScreenX.toFixed(0)}, ${solution.mossScreenY.toFixed(0)})`}
            </span>
          </div>

          {/* bowlBottom crosshair (red) */}
          <div
            style={{
              left: `${solution.bowlBottomScreenX}px`,
              top: `${solution.bowlBottomScreenY}px`,
            }}
            className="absolute -translate-x-1/2 -translate-y-1/2"
          >
            <div className="w-6 h-px bg-red-500" />
            <div className="h-6 w-px bg-red-500 absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" />
          </div>
        </div>
      ) : null}

      {/* Floating scrubber & telemetry HUD */}
      <div
        data-slot="summer-pedestal-debug-hud"
        className="fixed bottom-16 sm:bottom-4 left-4 z-50 w-[300px] sm:w-[340px] bg-black/90 backdrop-blur-md border border-emerald-500/80 p-3 font-mono text-[10px] leading-snug text-neutral-100 pointer-events-auto"
      >
        <div className="flex items-center justify-between gap-2 border-b border-emerald-500/40 pb-2 mb-2">
          <span className="text-emerald-400 tracking-wider uppercase font-medium">
            [ DEBUG // SUMMER-PEDESTAL ]
          </span>
          <button
            type="button"
            onClick={onToggleCrosshairs}
            className="px-1.5 py-0.5 border border-emerald-500/60 text-emerald-300 hover:bg-emerald-500/20 cursor-pointer"
          >
            {showCrosshairs ? 'MARKS: ON' : 'MARKS: OFF'}
          </button>
        </div>

        <label className="block mb-2">
          <div className="flex items-center justify-between text-[10px] mb-1">
            <span className="text-neutral-400">
              {`P${anchor.phase} // ${anchor.phaseLabel}`}
            </span>
            <span className="text-emerald-300 tabular-nums">
              {`p=${progress.toFixed(2)}  i=${String(anchor.islandIndex + 1).padStart(2, '0')}  b=${String(anchor.localIndex + 1).padStart(2, '0')}/63`}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={progress}
            onChange={(e) => onProgressChange(parseFloat(e.target.value))}
            className="w-full accent-emerald-500 cursor-pointer"
          />
        </label>

        <div className="flex items-center gap-1 mb-2">
          {PRESET_STOPS.map((stop) => (
            <button
              key={stop.label}
              type="button"
              onClick={() => onProgressChange(stop.value)}
              className={`flex-1 py-0.5 border text-[9px] tabular-nums cursor-pointer ${
                Math.abs(progress - stop.value) < 0.015
                  ? 'border-emerald-400 bg-emerald-500/25 text-emerald-200'
                  : 'border-neutral-600 text-neutral-300 hover:border-emerald-400'
              }`}
            >
              {stop.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-[9px] text-neutral-300 tabular-nums border-t border-neutral-800 pt-2">
          <span>{`vp: ${viewport.w}×${viewport.h}`}</span>
          <span>{`island α: ${islandOpacity.toFixed(2)}`}</span>
          <span>{`blend: ${pedestalBlend.toFixed(2)}`}</span>
          <span>{`scale: ${activeBowlScale.toFixed(2)}×`}</span>
          <span>{`moss: (${solution.mossScreenX.toFixed(0)}, ${solution.mossScreenY.toFixed(0)})`}</span>
          <span>{`anchor: (${anchor.bowlU.toFixed(3)}, ${anchor.bowlV.toFixed(3)})`}</span>
          <span className={clearanceOk ? 'text-emerald-400' : 'text-red-400'}>
            {`hdrClr: ${solution.headerClearancePx.toFixed(0)}px`}
          </span>
          <span className={deltaOk ? 'text-emerald-400' : 'text-red-400'}>
            {`Δ: ${solution.deltaPx.toFixed(2)}px`}
          </span>
        </div>
      </div>
    </>
  );
}
