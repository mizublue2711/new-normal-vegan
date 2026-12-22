'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'motion/react';
import summerManifest from '@/public/frames/summer_manifest.json';
import { AlphaSequenceCanvas } from '@/components/capital';
import { SeasonalChamber } from '@/components/primitives/SeasonalChamber';
import { SeasonalDishStrip } from '@/components/primitives/SeasonalDishStrip';
import { ScrollPartingHeadline } from '@/components/primitives/ScrollPartingHeadline';
import { TelemetryTag } from '@/components/primitives/TelemetryTag';
import { SummerBokehLayer } from '@/components/seasons/summer/SummerBokehLayer';
import { SummerCalloutOverlay } from '@/components/seasons/summer/SummerCalloutOverlay';
import { SummerPedestalDebugOverlay } from '@/components/seasons/summer/SummerPedestalDebugOverlay';
import { solveSummerPedestal } from '@/data/summer-calibration';
import { UI_COPY } from '@/data/ui-copy';
import { SEASON_STRIP_IDS } from '@/lib/season-resolver';
import { useEditorialStore } from '@/store/useEditorialStore';

const HERO_ISLAND_FRAMES = ['/frames/mossy_rock_island/frame_0001.webp'];
const TURNTABLE_FRAMES = summerManifest.sequences.vegan_bowl_turntable.frames; // 63
const DROPPING_FRAMES = summerManifest.sequences.ingredients_dropping.frames; // 63
const FOREGROUND_BRANCH_SRC = '/images/tree-foreground-summer.webp';
const FOREGROUND_BRANCH_LEFT_FEATHER_MASK =
  'linear-gradient(to right, rgba(0, 0, 0, 0) 0%, rgba(0, 0, 0, 0.72) 6%, rgba(0, 0, 0, 1) 11%, rgba(0, 0, 0, 1) 100%)';

const TURNTABLE_COUNT = TURNTABLE_FRAMES.length; // 63
const DROPPING_COUNT = DROPPING_FRAMES.length; // 63
const UNIFIED_BOWL_COUNT = TURNTABLE_COUNT + DROPPING_COUNT; // 126

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / Math.max(0.0001, edge1 - edge0));
  return t * t * (3 - 2 * t);
}

const SUMMER_COPY = {
  en: {
    seasonTag: '[ SEASON 02 // SUMMER ]',
    phase1Tag: '[ 01 // SOLO ORBIT ]',
    phase2Tag: '[ 02 // ISLAND LANDING ]',
    phase3Tag: '[ 03 // FINAL ASCENT ]',
    title: 'Summer botanical bowl',
    italicKeyword: 'botanical',
    subtitle:
      'Golden mango, creamy hummus, red & white beans, purple & green kale, cherry tomatoes, crisp tortilla & lime descending onto a mossy stone island.',
    ingredientsTelemetry: 'MANGO · HUMMUS · BEANS · KALE · TOMATO · TORTILLA · LIME',
  },
  vi: {
    seasonTag: '[ MÙA 02 // HẠ ]',
    phase1Tag: '[ 01 // QUỸ ĐẠO ĐƠN ]',
    phase2Tag: '[ 02 // ĐÁP ĐẢO RÊU ]',
    phase3Tag: '[ 03 // NÂNG BÁT HOÀN THIỆN ]',
    title: 'Bát thảo mộc mùa hạ',
    italicKeyword: 'thảo mộc',
    subtitle:
      'Xoài vàng, hummus mịn, đậu đỏ & trắng, cải xoăn tím & xanh, cà chua bi, bánh tortilla giòn và chanh tươi hạ cánh xuống đảo đá rêu.',
    ingredientsTelemetry: 'XOÀI · HUMMUS · ĐẬU · KALE · CÀ CHUA · TORTILLA · CHANH',
  },
  ko: {
    seasonTag: '[ 계절 02 // 여름 ]',
    phase1Tag: '[ 01 // 솔로 오빗 ]',
    phase2Tag: '[ 02 // 이끼 섬 착륙 ]',
    phase3Tag: '[ 03 // 파이널 리프트 ]',
    title: '여름 보태니컬 보울',
    italicKeyword: '보태니컬',
    subtitle:
      '황금 망고, 크리미 후무스, 강낭콩·흰콩, 보라·초록 케일, 방울토마토, 바삭한 토르티야와 라임이 이끼 낀 바위 섬 위로 내려앉습니다.',
    ingredientsTelemetry: '망고 · 후무스 · 콩 · 케일 · 토마토 · 토르티야 · 라임',
  },
} as const;

function SummerSeasonContent() {
  const { dishesBySeason, lang } = useEditorialStore();
  const copy = SUMMER_COPY[lang];
  const stageRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const reducedMotion = Boolean(useReducedMotion());

  const [scrollProgress, setScrollProgress] = useState(0);
  const [viewport, setViewport] = useState({ w: 1280, h: 800 });

  // Query-gated ?debug=summer-pedestal sandbox (SSR/static-safe via useEffect).
  const [debugMode, setDebugMode] = useState(false);
  const [debugProgress, setDebugProgress] = useState(0.25);
  const [debugShowMarks, setDebugShowMarks] = useState(true);

  // Layer 2: one unified array ([...vegan_bowl_turntable, ...ingredients_dropping])
  // so Phase 1 -> Phase 2 has zero cache reset or blank flash.
  const unifiedBowlFrames = useMemo<string[]>(() => {
    const turntableUrls = TURNTABLE_FRAMES.map((name) => `/frames/vegan_bowl_turntable/${name}`);
    const droppingUrls = DROPPING_FRAMES.map((name) => `/frames/ingredients_dropping/${name}`);
    return [...turntableUrls, ...droppingUrls];
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('debug') === 'summer-pedestal') {
      setDebugMode(true);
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

  const { scrollYProgress } = useScroll({
    target: stageRef,
    offset: ['start start', 'end end'],
  });

  useMotionValueEvent(scrollYProgress, 'change', (latest) => {
    if (!debugMode) {
      setScrollProgress(clamp01(latest));
    }
  });

  const activeProgress = debugMode ? debugProgress : scrollProgress;

  // Sync waterfall video playback with prefers-reduced-motion.
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    if (reducedMotion) {
      vid.pause();
    } else {
      const playPromise = vid.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          // Autoplay may be blocked by browser policy; silent fallback to first frame.
        });
      }
    }
  }, [reducedMotion]);

  // 2-phase dark frosted scrim over waterfall video (z-0 -> z-[5]):
  // Phase 1 (0.00 -> 0.42): veil 0.48 & video blur 1.5px for sharp bowl + callouts.
  // Phase 2 (0.42 -> 0.82): veil 0.26 & crisp 0px water behind rising mossy island.
  // Phase 3 (0.82 -> 1.00) & #season-summer-strip: veil 0.46 & blur 1.5px.
  const easeToPhase2 = smoothstep(0.36, 0.54, activeProgress);
  const easeToPhase3 = smoothstep(0.78, 0.94, activeProgress);
  const scrimAlpha = 0.48 - 0.22 * easeToPhase2 + 0.2 * easeToPhase3;
  const videoBlurPx = reducedMotion ? 0 : 1.5 - 1.5 * easeToPhase2 + 1.5 * easeToPhase3;

  // 9:16 Waterfall vertical pan (0.00 -> 0.68, locked permanently at base for Phase 3 & #season-summer-strip):
  // - Desktop (1280×800): h-[180vh], y: 0% -> -40% glides crest -> cascade -> pool base (watermark cropped).
  // - Mobile  (390×844):  h-[180vh], y: 0% -> -32% keeps pool base behind island & watermark below viewport.
  const waterfallPanT = reducedMotion ? 1 : smoothstep(0.0, 0.68, activeProgress);
  const waterfallMaxPanPct = viewport.w < 640 ? -32 : -40;
  const waterfallPanY = `${(waterfallPanT * waterfallMaxPanPct).toFixed(3)}%`;

  // Phase 2 pedestal solution (exact Δ = 0.00px on islandMossCenter 0.51, 0.525).
  const solution = useMemo(
    () => solveSummerPedestal(viewport.w, viewport.h, activeProgress),
    [viewport.w, viewport.h, activeProgress]
  );

  const bowlUnifiedProgress =
    UNIFIED_BOWL_COUNT > 1 ? solution.anchor.unifiedIndex / (UNIFIED_BOWL_COUNT - 1) : 0;

  // Phase 2 island physical upward rise (+42vh -> 0px across 0.34 -> 0.56);
  // Phase 3 (0.82 -> 1.00): pinned completely stationary at z-0, softly dimming 1.0 -> 0.72 as strip approaches.
  const islandReveal = smoothstep(0.32, 0.48, activeProgress);
  const islandRiseT = smoothstep(0.34, 0.56, activeProgress);
  const islandRiseOffsetPx = (1 - islandRiseT) * Math.round(viewport.h * 0.42);
  const liftT = smoothstep(0.82, 1, activeProgress);
  const islandOpacity = islandReveal * (1 - 0.28 * liftT);

  // Contact shadow fades in as the bowl lands (0.48 -> 0.62), then fades out as the bowl lifts (0.82 -> 0.96).
  const shadowFadeIn = smoothstep(0.48, 0.62, activeProgress);
  const shadowFadeOut = 1 - smoothstep(0.82, 0.96, activeProgress);
  const shadowOpacity = shadowFadeIn * shadowFadeOut * 0.65;

  // Phase 1 -> Phase 2: ease bowl from solo orbit into solveSummerPedestal (0.36 -> 0.56)
  // so it lands flush on lowered mossCenter (0.51, 0.578) before the main cascade completes at p=0.82.
  const pedestalBlend = smoothstep(0.36, 0.56, activeProgress);
  const isMobile = viewport.w < 640;
  const maxSoloScaleByHeight = Math.max(
    1,
    ((viewport.h - 220) / Math.max(1, solution.bowlDrawH * 0.92))
  );
  const soloHeroScale = Math.min(isMobile ? 1.25 : 1.32, maxSoloScaleByHeight);
  const soloTranslateX = 0;
  const soloTranslateY = isMobile ? -44 : -56;

  const baseBowlScale = soloHeroScale + (solution.bowlScale - soloHeroScale) * pedestalBlend;
  const baseBowlTx =
    soloTranslateX + (solution.bowlTranslateX - soloTranslateX) * pedestalBlend;
  const baseBowlTy =
    soloTranslateY + (solution.bowlTranslateY - soloTranslateY) * pedestalBlend;

  // Phase 3 (0.82 -> 1.00): pin island & smoothly scale up + lift the completed bowl (frame_0063.webp) upward.
  const liftTargetScale = isMobile ? 1.25 : 1.3;
  const liftTargetYOffset = Math.round(viewport.h * (isMobile ? -0.16 : -0.18));
  const activeBowlScale = baseBowlScale + (liftTargetScale - baseBowlScale) * liftT;
  const activeBowlTx = baseBowlTx;
  const activeBowlTy = baseBowlTy + liftTargetYOffset * liftT;

  // Parting mossy-branch curtain (p = 0.00 -> 0.58):
  // Crisp smaller inward arch (0.82x, 0px blur) -> larger (1.32x) retreating strongly top-right (+X, -Y)
  // with bokeh blur (5px), leaving a soft blurred fern & vine peek at top-right across 0.58 -> 1.00.
  const branchT = smoothstep(0, 0.58, activeProgress);
  const branchScale = reducedMotion ? 1 : 0.82 + 0.5 * branchT;
  const branchTxPct = reducedMotion ? 22 : (isMobile ? 38 : 34) * branchT;
  const branchTyPct = reducedMotion ? -18 : (isMobile ? -26 : -30) * branchT;
  const branchBlurPx = reducedMotion ? 2 : 5 * branchT;

  const phaseBarScaleX = useTransform(scrollYProgress, [0, 1], [0.02, 1]);
  const captionOpacity = debugMode ? 0.92 : undefined;
  const captionScrollOpacity = useTransform(scrollYProgress, [0, 0.08, 0.92, 1], [0.85, 1, 1, 0.72]);
  const activePhaseTag =
    activeProgress >= 0.82
      ? copy.phase3Tag
      : activeProgress > 0.46
        ? copy.phase2Tag
        : copy.phase1Tag;

  return (
    <div className="relative w-full overflow-x-clip bg-abyss">
      {/* SHARED SUMMER BACKDROP (z-0): spans BOTH #summer-motion-stage AND <SeasonalDishStrip season="summer" /> */}
      <div
        aria-hidden="true"
        data-slot="summer-shared-island-backdrop"
        className={
          debugMode
            ? 'fixed inset-0 z-0 h-screen w-full overflow-x-clip pointer-events-none bg-abyss'
            : 'sticky top-0 z-0 h-screen w-full overflow-x-clip pointer-events-none bg-abyss'
        }
      >
        {/* Waterfall video layer (z-0): 9:16 vertical pan crest -> cascade -> locked pool base */}
        <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden bg-abyss">
          <motion.div
            data-slot="summer-waterfall-pan"
            style={{
              transform: `translate3d(0, ${waterfallPanY}, 0)`,
              willChange: 'transform',
            }}
            className="relative h-[180vh] w-full bg-abyss"
          >
            <video
              ref={videoRef}
              autoPlay={!reducedMotion}
              muted
              loop
              playsInline
              preload="metadata"
              style={{
                transform: 'scale(1.03)',
                filter: `blur(${videoBlurPx.toFixed(2)}px)`,
                willChange: 'filter',
              }}
              className="h-full w-full object-cover object-center bg-abyss"
            >
              <source src="/video/water-flowing-black-cliff.webm" type="video/webm" />
              <source src="/video/water-flowing-black-cliff.mp4" type="video/mp4" />
            </video>
          </motion.div>
        </div>

        {/* 2-phase dark scrim (z-[5]): strictly between <video> and summer-island-layer */}
        <div
          aria-hidden="true"
          data-slot="summer-frosted-scrim"
          className="pointer-events-none absolute inset-0 z-[5]"
          style={{
            backgroundColor: `rgba(4, 10, 7, ${scrimAlpha.toFixed(3)})`,
            backdropFilter: 'none',
            WebkitBackdropFilter: 'none',
          }}
        />

        {/* Ambient botanical abyss vignette */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[6]"
          style={{
            background:
              'radial-gradient(ellipse 68% 54% at 50% 58%, rgba(104, 163, 87, 0.09) 0%, rgba(4, 10, 7, 0.25) 48%, rgba(4, 10, 7, 0.68) 100%)',
          }}
        />

        {/* LAYER 1 (z-0): Front-facing Mossy Rock Island (rises from below, locks pinned underneath strip) */}
        <div
          data-slot="summer-island-layer"
          className="pointer-events-none absolute left-1/2 top-1/2 z-10"
          style={{
            width: `${solution.islandDrawW}px`,
            height: `${solution.islandDrawH}px`,
            opacity: islandOpacity,
            transform: `translate(-50%, -50%) translate3d(${solution.islandTranslateX}px, ${
              solution.islandTranslateY + islandRiseOffsetPx
            }px, 0)`,
            willChange: 'transform, opacity',
          }}
        >
          <AlphaSequenceCanvas
            frames={HERO_ISLAND_FRAMES}
            progress={1}
            useImageBitmap={false}
            priorityCount={1}
            objectFit="contain"
            className="w-full h-full"
          />
        </div>
      </div>

      {/* Pull #summer-motion-stage flush up over the shared sticky z-0 backdrop (0px top gap) */}
      <section
        ref={stageRef}
        id="summer-motion-stage"
        aria-label="Summer Botanical Bowl 3-phase scroll showcase"
        className="relative z-10 -mt-[100vh] min-h-[380vh] md:min-h-[420vh] w-full overflow-x-clip bg-transparent border-b border-moss/80"
      >
        <div
          className={
            debugMode
              ? 'fixed inset-0 z-30 w-full h-screen overflow-x-clip bg-transparent'
              : 'sticky top-0 h-screen w-full overflow-x-clip'
          }
        >

          {/* CONTACT SHADOW (z-[15]): Fades in beneath bowl base inside the root arch */}
          <div
            aria-hidden="true"
            data-slot="summer-bowl-shadow"
            className="pointer-events-none absolute z-[15]"
            style={{
              left: `${solution.mossScreenX}px`,
              top: `${solution.mossScreenY}px`,
              width: `${solution.shadowWidthPx}px`,
              height: `${solution.shadowHeightPx}px`,
              transform: 'translate(-50%, -48%)',
              opacity: shadowOpacity,
              background:
                'radial-gradient(ellipse at center, #040A07 0%, rgba(4, 10, 7, 0.72) 48%, rgba(4, 10, 7, 0) 78%)',
            }}
          />

          {/* LAYER 2 (z-20): Solo Bowl Orbit (P1) -> Smooth ease into Island Drop (P2) */}
          <div
            data-slot="summer-bowl-layer"
            className="pointer-events-none absolute left-1/2 top-1/2 z-20"
            style={{
              width: `${solution.bowlDrawW}px`,
              height: `${solution.bowlDrawH}px`,
              transform: `translate(-50%, -50%) translate3d(${activeBowlTx}px, ${activeBowlTy}px, 0) scale(${activeBowlScale})`,
              clipPath: 'inset(0 0 2.5% 0)',
              willChange: 'transform',
            }}
          >
            <AlphaSequenceCanvas
              frames={unifiedBowlFrames}
              progress={bowlUnifiedProgress}
              useImageBitmap={false}
              priorityCount={24}
              objectFit="contain"
              className="w-full h-full"
            />
          </div>

          {/* WARM SUNLIT MIST BOKEH (z-[23]): pure-code <canvas> orbs biased to upper-right canopy & flanks */}
          <SummerBokehLayer />

          {/* PARTING MOSSY BRANCH CURTAIN (z-[24]): clipped to h-screen so upward retreat never bleeds above stage */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-[24] overflow-hidden"
          >
            <img
              src={FOREGROUND_BRANCH_SRC}
              alt=""
              decoding="async"
              data-slot="summer-foreground-branch"
              style={{
                transformOrigin: 'top right',
                transform: `translate3d(${branchTxPct.toFixed(2)}%, ${branchTyPct.toFixed(2)}%, 0) scale(${branchScale.toFixed(3)})`,
                filter: `blur(${branchBlurPx.toFixed(2)}px)`,
                maskImage: FOREGROUND_BRANCH_LEFT_FEATHER_MASK,
                WebkitMaskImage: FOREGROUND_BRANCH_LEFT_FEATHER_MASK,
                willChange: 'transform, filter',
              }}
              className="pointer-events-none select-none absolute -right-[12vw] -top-[4vh] sm:-right-[10vw] sm:-top-[5vh] w-[116vw] sm:w-[88vw] md:w-[82vw] max-w-[1120px] h-auto"
            />
          </div>

          {/* CALLOUT LAYER (z-[25]): Full-viewport unclipped SVG leader lines + JetBrains Mono tags */}
          <SummerCalloutOverlay
            frameIndex={solution.anchor.phase === 1 ? solution.anchor.localIndex : -1}
            progress={activeProgress}
            bowlDrawW={solution.bowlDrawW}
            bowlDrawH={solution.bowlDrawH}
            bowlTx={activeBowlTx}
            bowlTy={activeBowlTy}
            bowlScale={activeBowlScale}
          />

          {/* Top phase telemetry tags */}
          <div className="pointer-events-none absolute inset-x-0 top-16 md:top-20 z-30 flex flex-col items-center px-gutter-md md:px-gutter-lg">
            <div className="w-full max-w-6xl flex flex-wrap items-center justify-between gap-gutter-xs mb-gutter-xs">
              <TelemetryTag tone="chlorophyll">{copy.seasonTag}</TelemetryTag>
              <TelemetryTag tone="sage">{activePhaseTag}</TelemetryTag>
            </div>
          </div>

          {/* Bottom editorial caption with subtle abyss gradient scrim */}
          <motion.div
            style={{ opacity: captionOpacity ?? captionScrollOpacity }}
            className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex flex-col items-center gap-gutter-sm px-gutter-md md:px-gutter-lg pt-14 pb-5 md:pb-7"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 -z-10"
              style={{
                background:
                  'linear-gradient(to top, rgba(4, 10, 7, 0.96) 0%, rgba(4, 10, 7, 0.78) 52%, rgba(4, 10, 7, 0) 100%)',
              }}
            />
            <ScrollPartingHeadline
              title={copy.title}
              italicKeyword={copy.italicKeyword}
              targetRef={stageRef}
              maxPushPx={72}
              className="text-[clamp(1.55rem,3.6vw,3.35rem)] drop-shadow-[0_2px_18px_rgba(4,10,7,0.95)]"
            />
            <p className="type-body-narrative text-cream/90 text-center max-w-2xl text-[12px] sm:text-[13px] md:text-[14px] leading-snug drop-shadow-[0_2px_14px_rgba(4,10,7,0.95)]">
              {copy.subtitle}
            </p>
            <div className="w-full max-w-xl flex flex-col items-center gap-1.5 pt-0.5">
              <TelemetryTag tone="sage" className="text-[10px] tracking-[0.14em] text-center">
                {copy.ingredientsTelemetry}
              </TelemetryTag>
              <div className="w-full h-px bg-moss/80 overflow-x-clip">
                <motion.div
                  style={{
                    scaleX: debugMode ? activeProgress : phaseBarScaleX,
                    transformOrigin: '0% 50%',
                  }}
                  className="h-full w-full bg-chlorophyll"
                />
              </div>
            </div>
          </motion.div>
        </div>

        {/* Query-gated ?debug=summer-pedestal calibration overlay */}
        {debugMode ? (
          <SummerPedestalDebugOverlay
            progress={debugProgress}
            onProgressChange={setDebugProgress}
            showCrosshairs={debugShowMarks}
            onToggleCrosshairs={() => setDebugShowMarks((prev) => !prev)}
            viewport={viewport}
            solution={solution}
            islandOpacity={islandOpacity}
            pedestalBlend={pedestalBlend}
            activeBowlScale={activeBowlScale}
          />
        ) : null}
      </section>

      {/* Frosted glass dish strip (z-10, .glass-corridor) slides smoothly over the pinned mossy rock island */}
      <div className="relative z-10 w-full overflow-x-clip">
        <SeasonalDishStrip
          season="summer"
          stripId={SEASON_STRIP_IDS.summer}
          dishes={dishesBySeason.summer}
          mastheadLabel={UI_COPY[lang].seasonStrips.summer.masthead}
        />
      </div>
    </div>
  );
}

export function SummerSeason() {
  return (
    <SeasonalChamber
      id="season-summer"
      ariaLabel="Season 02: Summer"
      defaultMinHeight="1000vh"
      rootMargin="120% 0px"
    >
      <SummerSeasonContent />
    </SeasonalChamber>
  );
}
