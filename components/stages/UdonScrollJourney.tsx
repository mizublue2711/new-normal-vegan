'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { motion, type MotionStyle, useMotionValueEvent, useScroll, useTransform } from 'motion/react';
import framesManifest from '@/public/frames/frames_manifest.json';
import { AlphaSequenceCanvas } from '@/components/capital';
import { UdonCalloutOverlay } from '@/components/stages/UdonCalloutOverlay';
import { BotanicParallaxBackdrop } from '@/components/stages/BotanicParallaxBackdrop';
import { CanopyGateIntro } from '@/components/seasons/spring/CanopyGateIntro';
import { CanopyMistLayer } from '@/components/seasons/spring/CanopyMistLayer';

const CanopyGlassLogoOverlay = dynamic(
  () =>
    import('@/components/seasons/spring/CanopyGlassLogoOverlay').then(
      (mod) => mod.CanopyGlassLogoOverlay
    ),
  { ssr: false }
);
import { UdonIntroRevealContext } from '@/components/stages/UdonIntroRevealContext';
import { PedestalDebugOverlay } from '@/components/debug/PedestalDebugOverlay';
import { TelemetryTag } from '@/components/primitives/TelemetryTag';
import { EnsoIcon } from '@/components/primitives/BotanicalIcons';
import { UI_COPY } from '@/data/ui-copy';
import { useEditorialStore } from '@/store/useEditorialStore';
import {
  computeBackdropLayout,
  computeCanvasBoxSize,
  PEDESTAL_CALIBRATION,
  solvePedestalLanding,
} from '@/data/pedestal-calibration';

const LOOP_FRAMES = framesManifest.sequences.loop_360.frames; // 159 (0..158)
const FOOD_DROPPING_FRAMES = framesManifest.sequences.food_dropping.frames; // 63 (0..62)

const LOOP_COUNT = LOOP_FRAMES.length; // 159
const DROP_COUNT = FOOD_DROPPING_FRAMES.length; // 63
const TOTAL_FRAMES = LOOP_COUNT + DROP_COUNT; // 222

interface PhaseBreakpoints {
  b1: number; // end of #hero-scrollytelling / start of #plating-stage
  b2: number; // end of #plating-stage / start of #lifestyle-stories
  b3: number; // end of #lifestyle-stories / start of #udon-finale
}

const DEFAULT_BREAKPOINTS: PhaseBreakpoints = {
  b1: 0.30,
  b2: 0.56,
  b3: 0.78,
};

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

const LOOP_INTRO_END = 18; // Gently advance loop_360 frames 0..18 during #canopy-intro

/**
 * 222-frame scroll mapping ([...loop_360 (159), ...food_dropping (63)]):
 * - #canopy-intro (introProgress 0..1): loop_360 (0..18)
 * - Section 1 (#hero-scrollytelling):   loop_360 (18..158)
 * - Section 2 (#plating-stage):         food_dropping (0..22)
 * - Section 3 (#lifestyle-stories):     food_dropping (23..48)
 * - Section 4 (#udon-finale):           food_dropping (49..62, resting on frame_0063.webp)
 */
function mapProgressToUnifiedSequence(
  introP: number,
  stageP: number,
  bp: PhaseBreakpoints
): number {
  const clampedIntro = clamp01(introP);
  const clamped = clamp01(stageP);
  const maxIndex = Math.max(1, TOTAL_FRAMES - 1);

  // While still inside #canopy-intro (before #hero-scrollytelling reaches top), advance frames 0..18
  if (clamped <= 0.0005 && clampedIntro < 0.999) {
    return (clampedIntro * LOOP_INTRO_END) / maxIndex;
  }

  if (clamped <= bp.b1) {
    const t = bp.b1 > 0 ? clamped / bp.b1 : 0;
    const frameIndex = LOOP_INTRO_END + t * (LOOP_COUNT - 1 - LOOP_INTRO_END);
    return frameIndex / maxIndex;
  }

  if (clamped <= bp.b2) {
    const span = Math.max(0.0001, bp.b2 - bp.b1);
    const t = (clamped - bp.b1) / span;
    const dropFrame = t * Math.min(22, DROP_COUNT - 1);
    return (LOOP_COUNT + dropFrame) / maxIndex;
  }

  if (clamped <= bp.b3) {
    const span = Math.max(0.0001, bp.b3 - bp.b2);
    const t = (clamped - bp.b2) / span;
    const startDrop = Math.min(23, DROP_COUNT - 1);
    const endDrop = Math.min(48, DROP_COUNT - 1);
    const dropFrame = startDrop + t * Math.max(0, endDrop - startDrop);
    return (LOOP_COUNT + dropFrame) / maxIndex;
  }

  const span = Math.max(0.0001, 1 - bp.b3);
  const t = (clamped - bp.b3) / span;
  const startDrop = Math.min(49, DROP_COUNT - 1);
  const dropFrame = startDrop + t * (DROP_COUNT - 1 - startDrop);
  return (LOOP_COUNT + dropFrame) / maxIndex;
}

export function UdonScrollJourney({ children }: { children: React.ReactNode }) {
  const { lang } = useEditorialStore();
  const copy = UI_COPY[lang];
  const wrapperRef = useRef<HTMLDivElement>(null);
  const introRef = useRef<HTMLElement>(null);
  const stageTrackRef = useRef<HTMLDivElement>(null);
  const canvasWrapRef = useRef<HTMLDivElement>(null);

  const [sequenceProgress, setSequenceProgress] = useState(0);
  const [breakpoints, setBreakpoints] = useState<PhaseBreakpoints>(DEFAULT_BREAKPOINTS);
  const [viewport, setViewport] = useState({ w: 1280, h: 800 });
  const [showEntryCue, setShowEntryCue] = useState(true);

  // Query-gated ?debug=pedestal sandbox (SSR/static-safe via useEffect).
  const [debugPedestal, setDebugPedestal] = useState(false);
  const [debugProgress, setDebugProgress] = useState(1);
  const [debugShowMarks, setDebugShowMarks] = useState(true);

  const combinedFrames = useMemo<string[]>(() => {
    const loopUrls = LOOP_FRAMES.map((name) => `/frames/loop_360/${name}`);
    const dropUrls = FOOD_DROPPING_FRAMES.map((name) => `/frames/food_dropping/${name}`);
    return [...loopUrls, ...dropUrls];
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('debug') === 'pedestal') {
      setDebugPedestal(true);
      const rawP = params.get('p');
      if (rawP !== null) {
        const parsed = parseFloat(rawP);
        if (Number.isFinite(parsed)) {
          setDebugProgress(clamp01(parsed));
        }
      }
    }

    const updateVp = () => {
      setViewport({
        w: window.innerWidth || 1280,
        h: window.innerHeight || 800,
      });
    };
    updateVp();
    window.addEventListener('resize', updateVp);
    return () => window.removeEventListener('resize', updateVp);
  }, []);

  // Measure section breakpoints strictly against stageTrackRef (isolated from #canopy-intro).
  useEffect(() => {
    const measureLayout = () => {
      const track = stageTrackRef.current;
      if (!track) return;

      const vh = window.innerHeight || 800;
      const trackRect = track.getBoundingClientRect();
      const totalScrollable = Math.max(1, trackRect.height - vh);

      const getRelTop = (selector: string): number | null => {
        const el = track.querySelector<HTMLElement>(selector);
        if (!el) return null;
        return el.getBoundingClientRect().top - trackRect.top;
      };

      const platingTop = getRelTop('#plating-stage');
      const storiesTop = getRelTop('#lifestyle-stories');
      const finaleTop = getRelTop('#udon-finale');

      if (platingTop !== null && storiesTop !== null && finaleTop !== null) {
        const rawB1 = clamp01(platingTop / totalScrollable);
        const rawB2 = clamp01(storiesTop / totalScrollable);
        const rawB3 = clamp01(finaleTop / totalScrollable);

        const b1 = Math.max(0.08, Math.min(0.75, rawB1));
        const b2 = Math.max(b1 + 0.06, Math.min(0.84, rawB2));
        const b3 = Math.max(b2 + 0.06, Math.min(0.92, rawB3));

        setBreakpoints((prev) => {
          if (
            Math.abs(prev.b1 - b1) < 0.002 &&
            Math.abs(prev.b2 - b2) < 0.002 &&
            Math.abs(prev.b3 - b3) < 0.002
          ) {
            return prev;
          }
          return { b1, b2, b3 };
        });
      }
    };

    const rafId = window.requestAnimationFrame(measureLayout);
    window.addEventListener('resize', measureLayout);

    let observer: ResizeObserver | undefined;
    if (stageTrackRef.current && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(measureLayout);
      observer.observe(stageTrackRef.current);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', measureLayout);
      observer?.disconnect();
    };
  }, []);

  // Isolated Local Phase Driver 1: #canopy-intro -> Neutral Multipliers
  const { scrollYProgress: introProgress } = useScroll({
    target: introRef,
    offset: ['start start', 'end end'],
  });

  // Isolated Local Phase Driver 2: #hero-scrollytelling -> #udon-finale (unchanged [0, b1, b2, b3, 1] stops)
  const { scrollYProgress } = useScroll({
    target: stageTrackRef,
    offset: ['start start', 'end end'],
  });

  const introBowlScaleMultiplier = useTransform(introProgress, [0, 0.25, 1], [0.78, 0.78, 1]);
  const introBgZoomOffset = useTransform(introProgress, [0, 0.25, 1], [0, 0, 0.08]);
  const introHeroReveal = useTransform(introProgress, [0, 0.72, 1], [0, 0, 1]);
  const entryCueOpacity = useTransform(introProgress, [0, 0.18], [1, 0]);
  // Softly conceal and dim the Udon bowl behind the closed foliage gate & mist (0.00 -> 0.35),
  // then smoothly clarify across 0.35 -> 0.85 so Hero sees full native sharpness with zero idle filter cost.
  const introBowlFilter = useTransform(introProgress, (intro) => {
    const i = clamp01(intro);
    if (i >= 0.85) return 'none';
    if (i <= 0.35) return 'blur(8px) brightness(0.38)';
    const t = (i - 0.35) / 0.5;
    const eased = t * t * (3 - 2 * t);
    const blurPx = 8 * (1 - eased);
    const bright = 0.38 + 0.62 * eased;
    return `blur(${blurPx.toFixed(2)}px) brightness(${bright.toFixed(3)})`;
  });

  useMotionValueEvent(introProgress, 'change', (latestIntro) => {
    setSequenceProgress(
      mapProgressToUnifiedSequence(latestIntro, scrollYProgress.get(), breakpoints)
    );
    const shouldShow = latestIntro < 0.25;
    setShowEntryCue((prev) => (prev === shouldShow ? prev : shouldShow));
  });

  useMotionValueEvent(scrollYProgress, 'change', (latestStage) => {
    setSequenceProgress(
      mapProgressToUnifiedSequence(introProgress.get(), latestStage, breakpoints)
    );
  });

  const { b1, b2, b3 } = breakpoints;
  const stops = [0, b1, b2, b3, 1];

  const layout = computeBackdropLayout(viewport.w, viewport.h);
  const canvasBox = computeCanvasBoxSize(viewport.w, viewport.h);
  const landing = solvePedestalLanding(
    viewport.w,
    viewport.h,
    layout.endParallaxY,
    canvasBox.boxW,
    canvasBox.boxH
  );

  // Slow vertical parallax: forest canopy (0) through Sections 1–2, then rising to reveal pedestal in #udon-finale.
  const parallaxY = useTransform(scrollYProgress, stops, [
    0,
    layout.endParallaxY * 0.16,
    layout.endParallaxY * 0.38,
    layout.endParallaxY * 0.82,
    layout.endParallaxY,
  ]);

  // Darker frosted glass scrim across Sections 1–3, easing lighter into #udon-finale to reveal the basalt pedestal.
  const scrimOpacity = useTransform(scrollYProgress, stops, [0.7, 0.72, 0.66, 0.56, 0.42]);

  // Enlarged Hero/mid-scroll bowl scale easing cleanly to exact solvePedestalLanding() scale at finale.
  const isDesktop = viewport.w >= 1024;
  const canvasX = useTransform(scrollYProgress, stops, [0, 0, 0, 0, landing.targetX]);
  const canvasY = useTransform(scrollYProgress, stops, [0, 0, 0, -12, landing.targetY]);
  const stageBowlScale = useTransform(
    scrollYProgress,
    stops,
    isDesktop
      ? [1.48, 1.42, 1.32, 1.22, landing.targetScale]
      : [1.24, 1.19, 1.15, 1.08, landing.targetScale]
  );

  // Neutral multiplier composition: 0.78 -> 1.00 during #canopy-intro, strictly 1.00 across Hero -> Finale.
  const canvasScale = useTransform(
    [stageBowlScale, introBowlScaleMultiplier],
    ([stageS, introM]: number[]) => (stageS ?? 1) * (introM ?? 1)
  );

  // Depth zoom on forest BG: 1.00 -> 1.08 during #canopy-intro, easing cleanly back to 1.00 before #udon-finale
  // so solvePedestalLanding() rockTopCenter alignment stays exact (Delta: 0.00px).
  const bgScale = useTransform(
    [introBgZoomOffset, scrollYProgress],
    ([zoomOffset, stageP]: number[]) => {
      const z = zoomOffset ?? 0;
      const p = stageP ?? 0;
      if (p <= b1) return 1 + z;
      if (p >= b3) return 1;
      const easeOut = 1 - (p - b1) / Math.max(0.0001, b3 - b1);
      return 1 + z * easeOut;
    }
  );

  // Subtle vertical edge mask fade (~9% top/bottom) hides loop_360 crop artifacts, easing cleanly to 0% before finale.
  const edgeFadePct = useTransform(
    scrollYProgress,
    [0, b1, b2, b3, 1],
    [9, 9, 4, 0, 0]
  );

  useMotionValueEvent(edgeFadePct, 'change', (pct) => {
    const el = canvasWrapRef.current;
    if (el) {
      el.style.setProperty('--edge-fade', `${pct.toFixed(2)}%`);
    }
  });

  // Elliptical contact shadow fades in softly beneath the bowl foot during the final 20% of Phase 4.
  const shadowStart = b3 + (1 - b3) * 0.8;
  const shadowOpacity = useTransform(scrollYProgress, [0, shadowStart, 1], [0, 0, 0.72]);

  // Query-gated ?debug=pedestal sandbox branch for Checkpoint 1 calibration QA.
  if (debugPedestal) {
    const parallaxStartY = layout.endParallaxY * 0.55;
    const currentParallaxY =
      parallaxStartY + (layout.endParallaxY - parallaxStartY) * debugProgress;
    const debugLanding = solvePedestalLanding(
      viewport.w,
      viewport.h,
      currentParallaxY,
      canvasBox.boxW,
      canvasBox.boxH
    );

    const dropIdx = Math.min(
      DROP_COUNT - 1,
      Math.max(0, Math.round(debugProgress * (DROP_COUNT - 1)))
    );
    const frameSrc = `/frames/food_dropping/${FOOD_DROPPING_FRAMES[dropIdx]}`;

    const ease = debugProgress * debugProgress * (3 - 2 * debugProgress);
    const interpX = debugLanding.targetX * ease;
    const interpY = debugLanding.targetY * ease;
    const interpScale = 0.92 + (debugLanding.targetScale - 0.92) * ease;
    const debugShadowOpacity =
      debugProgress <= 0.8 ? 0 : Math.min(0.72, ((debugProgress - 0.8) / 0.2) * 0.72);

    const fitScale = Math.min(
      canvasBox.boxW / PEDESTAL_CALIBRATION.frame.width,
      canvasBox.boxH / PEDESTAL_CALIBRATION.frame.height
    );
    const containW = PEDESTAL_CALIBRATION.frame.width * fitScale;
    const containH = PEDESTAL_CALIBRATION.frame.height * fitScale;
    const containLeft = (canvasBox.boxW - containW) * 0.5;
    const containTop = (canvasBox.boxH - containH) * 0.5;

    return (
      <div
        data-slot="pedestal-debug-sandbox"
        className="relative min-h-screen w-full overflow-x-clip bg-[#040A07]"
      >
        <BotanicParallaxBackdrop
          debugMode={debugShowMarks}
          debugParallaxY={currentParallaxY}
        />

        {/* Soft elliptical contact shadow seated snugly under bowl foot ring */}
        <div
          aria-hidden="true"
          style={{
            left: `${debugLanding.rockScreenX}px`,
            top: `${debugLanding.rockScreenY}px`,
            width: `${debugLanding.shadowWidthPx}px`,
            height: `${debugLanding.shadowHeightPx}px`,
            opacity: debugShadowOpacity,
            background:
              'radial-gradient(ellipse at center, rgba(4, 10, 7, 0.92) 0%, rgba(4, 10, 7, 0.52) 48%, transparent 78%)',
          }}
          className="fixed -translate-x-1/2 -translate-y-1/2 pointer-events-none z-[19]"
        />

        <div className="fixed inset-0 z-20 flex items-center justify-center pointer-events-none">
          <div
            style={{
              width: `${canvasBox.boxW}px`,
              height: `${canvasBox.boxH}px`,
              transform: `translate3d(${interpX}px, ${interpY}px, 0) scale(${interpScale})`,
              transformOrigin: '50% 50%',
            }}
            className="relative will-change-transform"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={frameSrc}
              alt="Vegetable udon resting bowl debug preview"
              draggable={false}
              className="block w-full h-full object-contain select-none"
            />

            {debugShowMarks ? (
              <div
                data-slot="debug-bowl-marker"
                style={{
                  left: `${containLeft + PEDESTAL_CALIBRATION.frame.bowlBottom.u * containW}px`,
                  top: `${containTop + PEDESTAL_CALIBRATION.frame.bowlBottom.v * containH}px`,
                }}
                className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none"
              >
                <div className="w-8 h-px bg-red-500" />
                <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-px h-8 bg-red-500" />
                <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-2 h-2 border border-red-400 bg-transparent" />
              </div>
            ) : null}
          </div>
        </div>

        <PedestalDebugOverlay
          progress={debugProgress}
          onProgressChange={setDebugProgress}
          showCrosshairs={debugShowMarks}
          onToggleCrosshairs={() => setDebugShowMarks((prev) => !prev)}
          viewport={viewport}
          layout={layout}
          parallaxY={currentParallaxY}
          landing={debugLanding}
        />
      </div>
    );
  }

  return (
    <UdonIntroRevealContext.Provider value={introHeroReveal}>
      <div
        ref={wrapperRef}
        data-slot="udon-scroll-journey"
        className="relative w-full overflow-x-clip bg-transparent"
      >
        {/* z-0: Infinite #040A07 backdrop + slow vertical botanic_garden_BG parallax + scroll-eased dark glass scrim + neutral depth zoom */}
        <BotanicParallaxBackdrop
          parallaxY={parallaxY}
          scrimOpacity={scrimOpacity}
          bgScale={bgScale}
        />

        {/* z-20: Unified sticky 222-frame transparent WebP sequence — always opacity: 1 */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20"
        >
          <div
            data-slot="scroll-alpha-canvas"
            className="sticky top-0 h-screen w-full flex items-center justify-center overflow-x-clip"
          >
            {/* Elliptical contact shadow directly beneath the resting ceramic bowl foot */}
            <motion.div
              style={{
                left: `${landing.rockScreenX}px`,
                top: `${landing.rockScreenY}px`,
                width: `${landing.shadowWidthPx}px`,
                height: `${landing.shadowHeightPx}px`,
                opacity: shadowOpacity,
                background:
                  'radial-gradient(ellipse at center, rgba(4, 10, 7, 0.92) 0%, rgba(4, 10, 7, 0.52) 48%, transparent 78%)',
              }}
              className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none"
            />

            <motion.div
              ref={canvasWrapRef}
              style={
                {
                  x: canvasX,
                  y: canvasY,
                  scale: canvasScale,
                  filter: introBowlFilter,
                  width: `${canvasBox.boxW}px`,
                  height: `${canvasBox.boxH}px`,
                  '--edge-fade': '9%',
                } as MotionStyle & { '--edge-fade': string }
              }
              className="relative overflow-hidden will-change-transform select-none"
            >
              <AlphaSequenceCanvas
                frames={combinedFrames}
                progress={sequenceProgress}
                priorityCount={36}
                concurrency={4}
                useImageBitmap={false}
                objectFit="contain"
                maxDpr={2}
                style={{ backgroundColor: 'transparent' }}
                canvasStyle={{
                  WebkitMaskImage:
                    'linear-gradient(to bottom, transparent 0%, black var(--edge-fade), black calc(100% - var(--edge-fade)), transparent 100%)',
                  maskImage:
                    'linear-gradient(to bottom, transparent 0%, black var(--edge-fade), black calc(100% - var(--edge-fade)), transparent 100%)',
                }}
                overlaySlot={(frameIndex) => (
                  <UdonCalloutOverlay frameIndex={frameIndex} />
                )}
              />
            </motion.div>
          </div>
        </div>

        {/* z-[22]: Procedural atmospheric mist layer (between z-20 bowl and z-[25] foliage wings) */}
        <CanopyMistLayer introProgress={introProgress} />

        {/* z-[25]: Tropical canopy foreground gate (above z-[22] mist & z-20 bowl, below z-30 headlines & z-40 HudHeader) */}
        <CanopyGateIntro
          introProgress={introProgress}
          stageProgress={scrollYProgress}
          heroEndBreakpoint={b1}
        />

        {/* z-[28]: Interactive refractive VeganGlassLogo3D (unmounts cleanly at introProgress >= 0.70) */}
        <CanopyGlassLogoOverlay introProgress={introProgress} />

        {/* z-[29]: Scroll-only canopy gate indicator (fades 1 -> 0 across introProgress 0.00 -> 0.18; unmounts >= 0.25) */}
        {showEntryCue ? (
          <motion.div
            id="canopy-entry-cue"
            data-slot="canopy-entry-cue"
            aria-hidden="true"
            style={{ opacity: entryCueOpacity }}
            className="fixed inset-x-0 bottom-0 z-[29] flex justify-center px-gutter-md pb-16 sm:pb-10 pointer-events-none select-none"
          >
            <div className="bg-abyss/40 backdrop-blur-sm border-b border-moss/40 px-gutter-md py-gutter-xs flex items-center gap-2 whitespace-nowrap">
              <EnsoIcon size={13} className="text-chlorophyll/80 shrink-0" />
              <TelemetryTag tone="sage" className="motion-safe:animate-pulse">
                {copy.canopyEntryCue}
              </TelemetryTag>
            </div>
          </motion.div>
        ) : null}

        {/* Isolated #canopy-intro scroll track */}
        <section
          ref={introRef}
          id="canopy-intro"
          aria-label="Botanical canopy gate intro"
          className="relative min-h-[120vh] md:min-h-[140vh] w-full overflow-x-clip bg-transparent pointer-events-none"
        />

        {/* Isolated main stage track (#hero-scrollytelling -> #plating-stage -> #lifestyle-stories -> #udon-finale) */}
        <div
          ref={stageTrackRef}
          data-slot="udon-stage-track"
          className="relative w-full overflow-x-clip bg-transparent"
        >
          {children}
        </div>
      </div>
    </UdonIntroRevealContext.Provider>
  );
}
