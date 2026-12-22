'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'motion/react';
import winterManifest from '@/public/frames/winter_manifest.json';
import { AlphaSequenceCanvas } from '@/components/capital';
import { SeasonalChamber } from '@/components/primitives/SeasonalChamber';
import { SeasonalDishStrip } from '@/components/primitives/SeasonalDishStrip';
import { ScrollPartingHeadline } from '@/components/primitives/ScrollPartingHeadline';
import { TelemetryTag } from '@/components/primitives/TelemetryTag';
import { WinterEmbersLayer } from '@/components/seasons/winter/WinterEmbersLayer';
import { solveWinterLanding } from '@/data/winter-calibration';
import { UI_COPY } from '@/data/ui-copy';
import { SEASON_STRIP_IDS } from '@/lib/season-resolver';
import { useEditorialStore } from '@/store/useEditorialStore';

const POURING_FRAMES = winterManifest.sequences.wine_pouring_pot.frames; // 79
const DROPPING_FRAMES = winterManifest.sequences.ingredients_dropping_wine.frames; // 79
const TURNTABLE_FRAMES = winterManifest.sequences.cooking_pot_turntable.frames; // 79
const UNIFIED_POT_COUNT =
  POURING_FRAMES.length + DROPPING_FRAMES.length + TURNTABLE_FRAMES.length; // 237

const TABLE_LAYERS = {
  emptyTable: '/images/winter-table/0-empty-table.webp',
  linenCloth: '/images/winter-table/1-linen-cloth.webp',
  wineBottle: '/images/winter-table/2-red-wine-bottle.webp',
  fruit: '/images/winter-table/3-fruit.webp',
  spices: '/images/winter-table/4-spices.webp',
  wineGlass: '/images/winter-table/5-wine-glass.webp',
} as const;

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / Math.max(0.0001, edge1 - edge0));
  return t * t * (3 - 2 * t);
}

const WINTER_COPY = {
  en: {
    seasonTag: '[ SEASON 04 // WINTER ]',
    phase1Tag: '[ 01 // MULLED INFUSION ]',
    phase2Tag: '[ 02 // HEARTH LANDING ]',
    phase3Tag: '[ 03 // WINTER TABLE ]',
    title: 'Warmth, spice & mulled wine',
    italicKeyword: 'mulled',
    subtitle:
      'Red wine poured over orange slices, crisp apples, cinnamon bark, star anise, cloves & rosemary beside the rainy window and burning hearth.',
    ingredientsTelemetry: 'RED WINE · ORANGE · APPLE · CINNAMON · STAR ANISE · ROSEMARY',
  },
  vi: {
    seasonTag: '[ MÙA 04 // ĐÔNG ]',
    phase1Tag: '[ 01 // RÓT RƯỢU & THẢO MỘC ]',
    phase2Tag: '[ 02 // HẠ CÁNH BÊN LÒ SƯỞI ]',
    phase3Tag: '[ 03 // BÀN TIỆC MÙA ĐÔNG ]',
    title: 'Hơi ấm, gia vị & rượu vang nóng',
    italicKeyword: 'vang nóng',
    subtitle:
      'Rượu vang đỏ rót vào nồi cùng cam vàng, táo giòn, vỏ quế, hoa hồi, đinh hương và hương thảo bên khung cửa mưa và bếp lửa ấm.',
    ingredientsTelemetry: 'VANG ĐỎ · CAM · TÁO · QUẾ · HOA HỒI · HƯƠNG THẢO',
  },
  ko: {
    seasonTag: '[ 계절 04 // 겨울 ]',
    phase1Tag: '[ 01 // 멀드 인퓨전 ]',
    phase2Tag: '[ 02 // 벽난로 착륙 ]',
    phase3Tag: '[ 03 // 겨울 식탁 ]',
    title: '온기, 향신료 그리고 뱅쇼',
    italicKeyword: '뱅쇼',
    subtitle:
      '비 내리는 창가와 타오르는 벽난로 곁에서 레드 와인에 오렌지, 사과, 시나몬, 팔각, 정향과 로즈마리를 천천히 우려냅니다.',
    ingredientsTelemetry: '레드 와인 · 오렌지 · 사과 · 시나몬 · 팔각 · 로즈마리',
  },
} as const;

function WinterSeasonContent() {
  const { dishesBySeason, lang } = useEditorialStore();
  const copy = WINTER_COPY[lang];
  const stageRef = useRef<HTMLElement>(null);
  const stripWrapperRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const reducedMotion = Boolean(useReducedMotion());

  const [scrollProgress, setScrollProgress] = useState(0);
  const [stripGlide, setStripGlide] = useState(0);
  const [viewport, setViewport] = useState({ w: 1280, h: 800 });

  // Single unified 237-frame array: [...wine_pouring_pot, ...ingredients_dropping_wine, ...cooking_pot_turntable]
  // Guarantees zero cache reset or blank flash across Act 1 -> Act 2 -> Act 3.
  const unifiedPotFrames = useMemo<string[]>(() => {
    const pouringUrls = POURING_FRAMES.map((name) => `/frames/wine_pouring_pot/${name}`);
    const droppingUrls = DROPPING_FRAMES.map(
      (name) => `/frames/ingredients_dropping_wine/${name}`
    );
    const turntableUrls = TURNTABLE_FRAMES.map(
      (name) => `/frames/cooking_pot_turntable/${name}`
    );
    return [...pouringUrls, ...droppingUrls, ...turntableUrls];
  }, []);

  useEffect(() => {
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

  const { scrollYProgress: stripScrollProgress } = useScroll({
    target: stripWrapperRef,
    offset: ['start end', 'start start'],
  });

  useMotionValueEvent(scrollYProgress, 'change', (latest) => {
    setScrollProgress(clamp01(latest));
  });

  useMotionValueEvent(stripScrollProgress, 'change', (latest) => {
    setStripGlide(clamp01(latest));
  });

  // Respect prefers-reduced-motion for the looping rain & fireplace video.
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    if (reducedMotion) {
      vid.pause();
    } else {
      const playPromise = vid.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          // Silent fallback to first frame if autoplay is blocked.
        });
      }
    }
  }, [reducedMotion]);

  const solution = useMemo(
    () => solveWinterLanding(viewport.w, viewport.h, scrollProgress),
    [viewport.w, viewport.h, scrollProgress]
  );

  const potUnifiedProgress =
    UNIFIED_POT_COUNT > 1 ? solution.anchor.unifiedIndex / (UNIFIED_POT_COUNT - 1) : 0;

  // Backdrop scrim (zero per-frame <video> CSS blur to eliminate GPU shimmer):
  // Act 1 (0.00 -> 0.36): darker translucent scrim (0.62) so pouring wine & spices pop cleanly.
  // Act 2 -> 3 (0.36 -> 1.00): brighten softly (0.34) revealing the rainy forest window & warm fireplace.
  // Strip glide (stripGlide 0 -> 1): smoothly dim entire tableau to 0.70 behind frosted .glass-corridor.
  const easeToAct2 = smoothstep(0.32, 0.56, scrollProgress);
  const videoScrimAlpha = 0.62 - 0.28 * easeToAct2;
  const backdropDimOpacity = 1 - 0.3 * stripGlide; // 1.00 -> 0.70

  // 9:16 Rooftop-to-Fireplace vertical pan (locked permanently at bottom for Act 3 & SeasonalDishStrip):
  // - Desktop (1280×800): h-[180vh], pan 0% -> -42% reveals firebox (v≈0.57) & floor while cropping watermark (v≈0.90).
  // - Mobile  (390×844):  h-[180vh], pan 0% -> -32% keeps firebox behind table & watermark below viewport bottom.
  const videoPanT = smoothstep(0.0, 0.64, scrollProgress);
  const maxPanPct = viewport.w < 640 ? -32 : -42;
  const videoPanY = `${(videoPanT * maxPanPct).toFixed(3)}%`;

  // Act 1a pouring bottle alpha feather mask (0.00 -> 0.19, easing strictly back to 'none' before ingredients_dropping_wine).
  const pourMaskStrength = 1 - smoothstep(0.15, 0.19, scrollProgress);
  const pourMaskImage =
    pourMaskStrength > 0.005
      ? `linear-gradient(to right, rgba(0,0,0,${(1 - pourMaskStrength).toFixed(3)}) 0%, rgba(0,0,0,1) ${(14 * pourMaskStrength).toFixed(2)}%, rgba(0,0,0,1) 100%)`
      : 'none';

  // Act 2 Table Prep (0.36 -> 0.50): reveal 0-empty-table & 1-linen-cloth BEFORE the pot lands at 0.62!
  const tablePrepT = smoothstep(0.36, 0.5, scrollProgress);
  const tablePrepY = reducedMotion ? 0 : (1 - tablePrepT) * 24;

  // Elliptical contact shadow beneath the pot base on the linen cloth (fades in during touchdown 0.52 -> 0.64)
  const shadowOpacity = smoothstep(0.52, 0.64, scrollProgress) * 0.68;

  // Act 3 Sequential Table Assembly (strictly numbered order: 2 -> 3 -> 4 -> 5)
  const bottleT = smoothstep(0.66, 0.74, scrollProgress);
  const fruitT = smoothstep(0.74, 0.82, scrollProgress);
  const spicesT = smoothstep(0.82, 0.9, scrollProgress);
  const glassT = smoothstep(0.9, 0.98, scrollProgress);

  const layerOffsetY = (t: number, px = 16) => (reducedMotion ? 0 : (1 - t) * px);

  // Act 3 wispy steam rises from pot rim once seated (0.64 -> 0.78)
  const steamOpacity = smoothstep(0.64, 0.78, scrollProgress);

  // Editorial overlay phase tag & progress bar
  const phaseBarScaleX = useTransform(scrollYProgress, [0, 1], [0.02, 1]);
  const captionOpacity = useTransform(scrollYProgress, [0, 0.06, 0.92, 1], [0.9, 1, 1, 0.78]);
  const activePhaseTag =
    scrollProgress >= 0.64
      ? copy.phase3Tag
      : scrollProgress >= 0.36
        ? copy.phase2Tag
        : copy.phase1Tag;

  const tableBoxStyle: React.CSSProperties = {
    left: `${solution.table.offsetX}px`,
    top: `${solution.table.offsetY}px`,
    width: `${solution.table.drawW}px`,
    height: `${solution.table.drawH}px`,
  };

  return (
    <div className="relative w-full overflow-x-clip bg-abyss">
      {/* SHARED STICKY z-0 WINTER BACKDROP: spans BOTH #winter-motion-stage AND <SeasonalDishStrip season="winter" /> */}
      <div
        aria-hidden="true"
        data-slot="winter-shared-backdrop"
        className="sticky top-0 z-0 h-screen w-full overflow-hidden pointer-events-none bg-abyss"
      >
        <div
          style={{ opacity: backdropDimOpacity }}
          className="relative h-full w-full will-change-[opacity]"
        >
          {/* Rain & Fireplace looping 9:16 video backdrop (panned rooftop -> fireplace/floor & locked at bottom) */}
          <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden bg-abyss">
            <motion.div
              data-slot="winter-video-pan"
              style={{
                transform: `translate3d(0, ${videoPanY}, 0)`,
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
                  transform: 'scale(1.02)',
                }}
                className="h-full w-full object-cover object-center bg-abyss"
              >
                <source src="/video/rain-falling-fire-burning.webm" type="video/webm" />
                <source src="/video/rain-falling-fire-burning.mp4" type="video/mp4" />
              </video>
            </motion.div>
          </div>

          {/* Atmospheric dark #040A07 scrim */}
          <div
            data-slot="winter-video-scrim"
            className="pointer-events-none absolute inset-0 z-[5]"
            style={{ backgroundColor: `rgba(4, 10, 7, ${videoScrimAlpha.toFixed(3)})` }}
          />

          {/* Subtle warm hearth vignette */}
          <div
            className="pointer-events-none absolute inset-0 z-[6]"
            style={{
              background:
                'radial-gradient(ellipse 72% 58% at 50% 56%, rgba(232, 168, 90, 0.08) 0%, rgba(4, 10, 7, 0.18) 52%, rgba(4, 10, 7, 0.72) 100%)',
            }}
          />

          {/* TABLE PREP (z-[12]): 0-empty-table & 1-linen-cloth settle in BEFORE pot touchdown */}
          <div
            data-slot="winter-table-prep"
            style={{
              ...tableBoxStyle,
              opacity: tablePrepT,
              transform: `translate3d(0, ${tablePrepY.toFixed(1)}px, 0)`,
              willChange: 'transform, opacity',
            }}
            className="pointer-events-none absolute z-[12]"
          >
            <img
              src={TABLE_LAYERS.emptyTable}
              alt=""
              decoding="async"
              className="absolute inset-0 h-full w-full object-fill select-none"
            />
            <img
              src={TABLE_LAYERS.linenCloth}
              alt=""
              decoding="async"
              className="absolute inset-0 h-full w-full object-fill select-none"
            />
          </div>

          {/* CONTACT SHADOW (z-[14]): soft elliptical shadow beneath pot base on linen cloth */}
          <div
            data-slot="winter-pot-shadow"
            style={{
              left: `${solution.linenScreenX}px`,
              top: `${solution.linenScreenY}px`,
              width: `${solution.shadowWidthPx}px`,
              height: `${solution.shadowHeightPx}px`,
              transform: 'translate(-50%, -48%)',
              opacity: shadowOpacity,
              background:
                'radial-gradient(ellipse at center, rgba(4, 10, 7, 0.92) 0%, rgba(4, 10, 7, 0.56) 46%, rgba(4, 10, 7, 0) 78%)',
            }}
            className="pointer-events-none absolute z-[14]"
          />

          {/* UNIFIED POT ALPHA SEQUENCE (z-[16]): 237 frames (pour -> spice drop -> turntable -> rest) */}
          <div
            data-slot="winter-pot-layer"
            style={{
              width: `${solution.potDrawW}px`,
              height: `${solution.potDrawH}px`,
              transform: `translate(-50%, -50%) translate3d(${solution.activeTx.toFixed(2)}px, ${solution.activeTy.toFixed(2)}px, 0) scale(${solution.activeScale.toFixed(4)})`,
              maskImage: pourMaskImage,
              WebkitMaskImage: pourMaskImage,
              willChange: 'transform',
            }}
            className="pointer-events-none absolute left-1/2 top-1/2 z-[16]"
          >
            <AlphaSequenceCanvas
              frames={unifiedPotFrames}
              progress={potUnifiedProgress}
              useImageBitmap={false}
              priorityCount={24}
              objectFit="contain"
              className="h-full w-full"
            />
          </div>

          {/* ACT 3 SEQUENTIAL TABLE ASSEMBLY (z-[18]): strictly numbered order 2 -> 3 -> 4 -> 5 */}
          <div style={tableBoxStyle} className="pointer-events-none absolute z-[18]">
            <img
              src={TABLE_LAYERS.wineBottle}
              alt=""
              decoding="async"
              data-slot="winter-layer-2-bottle"
              style={{
                opacity: bottleT,
                transform: `translate3d(0, ${layerOffsetY(bottleT, 18).toFixed(1)}px, 0)`,
              }}
              className="absolute inset-0 h-full w-full object-fill select-none will-change-[transform,opacity]"
            />
            <img
              src={TABLE_LAYERS.fruit}
              alt=""
              decoding="async"
              data-slot="winter-layer-3-fruit"
              style={{
                opacity: fruitT,
                transform: `translate3d(0, ${layerOffsetY(fruitT, 16).toFixed(1)}px, 0)`,
              }}
              className="absolute inset-0 h-full w-full object-fill select-none will-change-[transform,opacity]"
            />
            <img
              src={TABLE_LAYERS.spices}
              alt=""
              decoding="async"
              data-slot="winter-layer-4-spices"
              style={{
                opacity: spicesT,
                transform: `translate3d(0, ${layerOffsetY(spicesT, 14).toFixed(1)}px, 0)`,
              }}
              className="absolute inset-0 h-full w-full object-fill select-none will-change-[transform,opacity]"
            />
            <img
              src={TABLE_LAYERS.wineGlass}
              alt=""
              decoding="async"
              data-slot="winter-layer-5-glass"
              style={{
                opacity: glassT,
                transform: `translate3d(0, ${layerOffsetY(glassT, 16).toFixed(1)}px, 0)`,
              }}
              className="absolute inset-0 h-full w-full object-fill select-none will-change-[transform,opacity]"
            />
          </div>

          {/* CODE-DRIVEN ATMOSPHERE (z-[22]): warm rising embers, dust & Act 3 pot steam */}
          <WinterEmbersLayer
            rimScreenX={solution.rimScreenX}
            rimScreenY={solution.rimScreenY}
            rimWidthPx={solution.rimWidthPx}
            steamOpacity={steamOpacity}
          />
        </div>
      </div>

      {/* Pull #winter-motion-stage flush up over shared sticky z-0 backdrop (0px top gap) */}
      <section
        ref={stageRef}
        id="winter-motion-stage"
        aria-label="Winter Mulled Wine 3-act scroll showcase"
        className="relative z-10 -mt-[100vh] min-h-[420vh] md:min-h-[460vh] w-full overflow-x-clip bg-transparent border-b border-moss/80"
      >
        <div className="sticky top-0 h-screen w-full overflow-x-clip">
          {/* Top phase telemetry tags clear of HudHeader (56px) */}
          <div className="pointer-events-none absolute inset-x-0 top-16 md:top-20 z-30 flex flex-col items-center px-gutter-md md:px-gutter-lg">
            <div className="w-full max-w-6xl flex flex-wrap items-center justify-between gap-gutter-xs">
              <TelemetryTag tone="chlorophyll">{copy.seasonTag}</TelemetryTag>
              <TelemetryTag tone="sage">{activePhaseTag}</TelemetryTag>
            </div>
          </div>

          {/* Bottom editorial caption clear of Act 1 pouring pot & mobile [ INDEX ] */}
          <motion.div
            style={{ opacity: captionOpacity }}
            className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex flex-col items-center gap-1 sm:gap-gutter-xs px-gutter-md md:px-gutter-lg pt-12 pb-16 sm:pb-10 md:pb-6"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 -z-10"
              style={{
                background:
                  'linear-gradient(to top, rgba(4, 10, 7, 0.96) 0%, rgba(4, 10, 7, 0.78) 54%, rgba(4, 10, 7, 0) 100%)',
              }}
            />
            <ScrollPartingHeadline
              title={copy.title}
              italicKeyword={copy.italicKeyword}
              targetRef={stageRef}
              maxPushPx={52}
              className="text-[clamp(1.45rem,3.3vw,3.1rem)] drop-shadow-[0_2px_18px_rgba(4,10,7,0.95)]"
            />
            <p className="type-body-narrative text-cream/90 text-center max-w-2xl text-[12px] sm:text-[13px] md:text-[14px] leading-snug drop-shadow-[0_2px_14px_rgba(4,10,7,0.95)]">
              {copy.subtitle}
            </p>
            <div className="w-full max-w-xl flex flex-col items-center gap-1.5 pt-0.5">
              <TelemetryTag
                tone="sage"
                className="!whitespace-normal text-[9.5px] sm:text-[10px] tracking-[0.12em] sm:tracking-[0.14em] leading-relaxed text-center max-w-full"
              >
                {copy.ingredientsTelemetry}
              </TelemetryTag>
              <div className="w-full h-px bg-moss/80 overflow-x-clip">
                <motion.div
                  style={{
                    scaleX: phaseBarScaleX,
                    transformOrigin: '0% 50%',
                  }}
                  className="h-full w-full bg-chlorophyll"
                />
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Frosted glass dish strip (z-10, .glass-corridor) glides seamlessly over the pinned completed mulled-wine tableau */}
      <div ref={stripWrapperRef} className="relative z-10 w-full overflow-x-clip">
        <SeasonalDishStrip
          season="winter"
          stripId={SEASON_STRIP_IDS.winter}
          dishes={dishesBySeason.winter}
          mastheadLabel={UI_COPY[lang].seasonStrips.winter.masthead}
        />
      </div>
    </div>
  );
}

export function WinterSeason() {
  return (
    <SeasonalChamber
      id="season-winter"
      ariaLabel="Season 04: Winter"
      defaultMinHeight="960vh"
      rootMargin="120% 0px"
    >
      <WinterSeasonContent />
    </SeasonalChamber>
  );
}
