'use client';

import React, { useRef, useState } from 'react';
import {
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'motion/react';
import { SeasonalChamber } from '@/components/primitives/SeasonalChamber';
import { SeasonalDishStrip } from '@/components/primitives/SeasonalDishStrip';
import { ScrollPartingHeadline } from '@/components/primitives/ScrollPartingHeadline';
import { TelemetryTag } from '@/components/primitives/TelemetryTag';
import { UI_COPY } from '@/data/ui-copy';
import { SEASON_STRIP_IDS } from '@/lib/season-resolver';
import { useEditorialStore } from '@/store/useEditorialStore';
import { AutumnFireflies } from './AutumnFireflies';
import { AutumnMistLayer } from './AutumnMistLayer';

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

const AUTUMN_COPY = {
  en: {
    seasonTag: '[ SEASON 03 // AUTUMN ]',
    phase1Tag: '[ 01 // PERSIMMON CANOPY ]',
    phase2Tag: '[ 02 // MOONLIT MEADOW ]',
    phase3Tag: '[ 03 // MEADOW HEARTH ]',
    title: 'Under the autumn moon',
    italicKeyword: 'autumn',
    subtitle:
      'Charred cedar pedestal, ripe persimmons, and fragrant wild herbs beneath the full moon.',
  },
  vi: {
    seasonTag: '[ MÙA 03 // THU ]',
    phase1Tag: '[ 01 // TÁN HỒNG ĐÊM TRĂNG ]',
    phase2Tag: '[ 02 // ĐỒNG CỎ ÁNH TRĂNG ]',
    phase3Tag: '[ 03 // BÀN TIỆC ĐỒNG CỎ ]',
    title: 'Bàn tiệc mùa thu',
    italicKeyword: 'mùa thu',
    subtitle:
      'Đế gỗ trầm, hồng chín mọng và vườn thảo mộc tỏa hương dưới ánh trăng rằm.',
  },
  ko: {
    seasonTag: '[ 계절 03 // 가을 ]',
    phase1Tag: '[ 01 // 감나무 하늘 ]',
    phase2Tag: '[ 02 // 달빛 들판 ]',
    phase3Tag: '[ 03 // 달빛 들판 식탁 ]',
    title: '달빛 아래 가을 식탁',
    italicKeyword: '가을',
    subtitle:
      '그을린 나무 받침과 잘 익은 감, 향긋한 야생 허브가 보름달 아래 어우러집니다.',
  },
} as const;

const TABLE_SRC = '/images/full-table-autumn.webp';
const TABLE_CRISP_MASK =
  'linear-gradient(to bottom, rgba(0, 0, 0, 1) 0%, rgba(0, 0, 0, 1) 56%, rgba(0, 0, 0, 0.45) 66%, rgba(0, 0, 0, 0) 74%)';
const TABLE_BLUR_FOOT_MASK =
  'linear-gradient(to bottom, rgba(0, 0, 0, 0) 0%, rgba(0, 0, 0, 0) 50%, rgba(0, 0, 0, 0.9) 60%, rgba(0, 0, 0, 0.6) 69%, rgba(0, 0, 0, 0) 80%)';

function AutumnSeasonContent() {
  const { dishesBySeason, lang } = useEditorialStore();
  const copy = AUTUMN_COPY[lang];
  const stageRef = useRef<HTMLElement>(null);
  const reducedMotion = Boolean(useReducedMotion());

  const [scrollProgress, setScrollProgress] = useState(0);

  const { scrollYProgress } = useScroll({
    target: stageRef,
    offset: ['start start', 'end end'],
  });

  useMotionValueEvent(scrollYProgress, 'change', (latest) => {
    setScrollProgress(clamp01(latest));
  });

  // Coordinated shared ground-contact zoom around meadow floor anchor (50% 76%):
  // Video backdrop (1.00 -> 1.14) and static table (0.84 -> 1.08) advance in lockstep
  // with zero upward lift so the table stays firmly planted on the herbal meadow.
  const videoScale = useTransform(
    scrollYProgress,
    [0, 1],
    reducedMotion ? [1, 1] : [1, 1.14]
  );
  // Compute dim deterministically from clamped scrollProgress so backdrop holds at 0.72 over #season-autumn-strip
  const videoOpacity =
    scrollProgress <= 0.8 ? 1 : 1 - clamp01((scrollProgress - 0.8) / 0.2) * 0.28;

  const tableScale = useTransform(
    scrollYProgress,
    [0, 1],
    reducedMotion ? [1, 1] : [0.84, 1.08]
  );

  // Layer 3 (z-[25]): Deeper botanical curtain lower herbs — taller/larger inward at p=0,
  // growing larger while translating strongly outward faster than scale expansion + bokeh.
  const herbLeftX = useTransform(
    scrollYProgress,
    [0, 1],
    reducedMotion ? ['0%', '0%'] : ['0%', '-72%']
  );
  const herbRightX = useTransform(
    scrollYProgress,
    [0, 1],
    reducedMotion ? ['0%', '0%'] : ['0%', '72%']
  );
  const herbY = useTransform(
    scrollYProgress,
    [0, 1],
    reducedMotion ? ['0%', '0%'] : ['0%', '8%']
  );
  const herbScale = useTransform(
    scrollYProgress,
    [0, 1],
    reducedMotion ? [1, 1] : [0.84, 1.4]
  );
  const herbFilter = useTransform(
    scrollYProgress,
    [0, 1],
    reducedMotion ? ['blur(0px)', 'blur(0px)'] : ['blur(0px)', 'blur(6.5px)']
  );

  // Layer 4 (z-[26]): Deeper upper-left persimmon curtain — larger & closer inward at p=0,
  // growing larger while sweeping strongly up-left faster than scale expansion + soft blur peek at p=1.
  const persimmonX = useTransform(
    scrollYProgress,
    [0, 1],
    reducedMotion ? ['0%', '0%'] : ['0%', '-72%']
  );
  const persimmonY = useTransform(
    scrollYProgress,
    [0, 1],
    reducedMotion ? ['0%', '0%'] : ['0%', '-70%']
  );
  const persimmonScale = useTransform(
    scrollYProgress,
    [0, 1],
    reducedMotion ? [1, 1] : [0.84, 1.42]
  );
  const persimmonFilter = useTransform(
    scrollYProgress,
    [0, 1],
    reducedMotion ? ['blur(0px)', 'blur(0px)'] : ['blur(0px)', 'blur(4.5px)']
  );

  // Layer 5 (z-30): Lower safe-area telemetry & editorial headline
  const phaseBarScaleX = useTransform(scrollYProgress, [0, 1], [0.02, 1]);
  const captionOpacity = useTransform(scrollYProgress, [0, 0.08, 0.92, 1], [0.9, 1, 1, 0.82]);
  const activePhaseTag =
    scrollProgress >= 0.68
      ? copy.phase3Tag
      : scrollProgress >= 0.34
        ? copy.phase2Tag
        : copy.phase1Tag;

  return (
    <div className="relative w-full overflow-x-clip bg-abyss">
      {/* SHARED AUTUMN MOONLIT BACKDROP (z-0): fixed-frame 16:9 landscape video spanning stage + dish strip */}
      <div
        aria-hidden="true"
        data-slot="autumn-shared-moon-backdrop"
        className="sticky top-0 z-0 h-screen w-full overflow-hidden pointer-events-none bg-abyss"
      >
        <motion.div
          style={{
            scale: videoScale,
            opacity: videoOpacity,
            transformOrigin: '50% 76%',
          }}
          className="h-full w-full will-change-[transform,opacity]"
        >
          <video
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            className="h-full w-full object-cover object-[55%_50%] sm:object-center bg-abyss"
          >
            <source src="/video/full-moon-night.webm" type="video/webm" />
            <source src="/video/full-moon-night.mp4" type="video/mp4" />
          </video>
        </motion.div>

        {/* Soft bottom meadow scrim (#040A07) + subtle top vignette for HudHeader legibility */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(to bottom, rgba(4, 10, 7, 0.44) 0%, rgba(4, 10, 7, 0) 18%, rgba(4, 10, 7, 0.06) 54%, rgba(4, 10, 7, 0.62) 78%, rgba(4, 10, 7, 0.96) 100%)',
          }}
        />
      </div>

      {/* Pull #autumn-motion-stage flush up over the shared sticky z-0 backdrop (0px gap) */}
      <section
        ref={stageRef}
        id="autumn-motion-stage"
        aria-label="Autumn moonlit meadow scroll showcase"
        className="relative z-10 -mt-[100vh] min-h-[280vh] md:min-h-[300vh] w-full overflow-x-clip bg-transparent border-b border-moss/80"
      >
        <div className="sticky top-0 h-screen w-full overflow-hidden">
          {/* LAYER 2 (z-20): Static Autumn Table anchored to the herbal meadow with lockstep focal zoom */}
          <motion.div
            data-slot="autumn-table-layer"
            style={{
              scale: tableScale,
              transformOrigin: '50% 76%',
            }}
            className="pointer-events-none absolute inset-0 z-20 flex items-start justify-center will-change-transform"
          >
            <div className="relative self-start top-[41vh] sm:top-[36vh] w-[88vw] sm:w-auto sm:h-[50vh] sm:max-h-[460px] max-w-[540px] aspect-[1727/1534] shrink-0">
              {/* Soft blurred lower pedestal leg overlay blending smoothly into the herbal meadow */}
              <img
                src={TABLE_SRC}
                alt=""
                aria-hidden="true"
                decoding="async"
                style={{
                  filter: reducedMotion ? 'none' : 'blur(8px)',
                  maskImage: TABLE_BLUR_FOOT_MASK,
                  WebkitMaskImage: TABLE_BLUR_FOOT_MASK,
                }}
                className="pointer-events-none select-none absolute inset-0 h-full w-full object-contain opacity-75"
              />
              {/* Crisp primary tabletop, bowl, persimmons & herbs with smooth bottom foot fade */}
              <img
                src={TABLE_SRC}
                alt="Charred cedar autumn table set with purple noodle bowl, ripe persimmons, star anise, cinnamon, and tied herbs"
                decoding="async"
                style={{
                  maskImage: TABLE_CRISP_MASK,
                  WebkitMaskImage: TABLE_CRISP_MASK,
                }}
                className="pointer-events-none select-none relative h-full w-full object-contain"
              />
            </div>
          </motion.div>

          {/* LAYER 2.2 (z-[22]): Procedural side-flank mist / smoke (center bowl & moon stay crisp) */}
          <AutumnMistLayer scrollYProgress={scrollYProgress} />

          {/* LAYER 2.3 (z-[23]): Code-driven drifting fireflies biased to the herbal meadow flanks */}
          <AutumnFireflies />

          {/* LAYER 3 (z-[25]): Lower Foreground Herbal Garden Curtain (L & R) parting outward with bokeh */}
          <motion.img
            src="/images/herbal-garden-l.webp"
            alt=""
            aria-hidden="true"
            decoding="async"
            data-slot="autumn-herbal-left"
            style={{
              x: herbLeftX,
              y: herbY,
              scale: herbScale,
              filter: herbFilter,
            }}
            className="pointer-events-none select-none absolute -bottom-[8vh] -left-[2vw] z-[25] w-[72vw] sm:w-[54vw] md:w-[52vw] max-w-[680px] h-auto origin-bottom-left will-change-transform"
          />

          <motion.img
            src="/images/herbal-garden-r.webp"
            alt=""
            aria-hidden="true"
            decoding="async"
            data-slot="autumn-herbal-right"
            style={{
              x: herbRightX,
              y: herbY,
              scale: herbScale,
              filter: herbFilter,
            }}
            className="pointer-events-none select-none absolute -bottom-[8vh] -right-[2vw] z-[25] w-[74vw] sm:w-[56vw] md:w-[54vw] max-w-[700px] h-auto origin-bottom-right will-change-transform"
          />

          {/* LAYER 4 (z-[26]): Upper-Left Persimmon Curtain — negative off-screen anchor hides cut edges & clears moon */}
          <motion.img
            src="/images/persimmon.webp"
            alt=""
            aria-hidden="true"
            decoding="async"
            data-slot="autumn-persimmon-branch"
            style={{
              x: persimmonX,
              y: persimmonY,
              scale: persimmonScale,
              filter: persimmonFilter,
            }}
            className="pointer-events-none select-none absolute -left-[12vw] -top-[4vh] sm:-left-[10vw] sm:-top-[4vh] z-[26] w-[108vw] sm:w-[86vw] md:w-[82vw] max-w-[1060px] h-auto origin-top-left will-change-transform"
          />

          {/* LAYER 5 (z-30): Clean Lower Safe-Area Telemetry, Headline & Progress Bar */}
          <motion.div
            style={{ opacity: captionOpacity }}
            className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex flex-col items-center gap-1 sm:gap-gutter-xs px-gutter-md md:px-gutter-lg pt-10 pb-16 sm:pb-10 md:pb-5"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 -z-10"
              style={{
                background:
                  'linear-gradient(to top, rgba(4, 10, 7, 0.98) 0%, rgba(4, 10, 7, 0.82) 56%, rgba(4, 10, 7, 0) 100%)',
              }}
            />
            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
              <TelemetryTag tone="chlorophyll">{copy.seasonTag}</TelemetryTag>
              <TelemetryTag tone="sage">{activePhaseTag}</TelemetryTag>
            </div>
            <ScrollPartingHeadline
              title={copy.title}
              italicKeyword={copy.italicKeyword}
              targetRef={stageRef}
              maxPushPx={20}
              className="text-[clamp(1.4rem,3vw,2.75rem)] drop-shadow-[0_2px_18px_rgba(4,10,7,0.95)]"
            />
            <p className="type-body-narrative text-cream/90 text-center max-w-xl text-[12px] sm:text-[13px] leading-snug drop-shadow-[0_2px_14px_rgba(4,10,7,0.95)]">
              {copy.subtitle}
            </p>
            <div className="w-full max-w-md pt-0.5">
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

      {/* Frosted glass Autumn dish strip (z-10, .glass-corridor) glides over the dimmed (0.72) moonlit meadow backdrop */}
      <div className="relative z-10 w-full overflow-x-clip">
        <SeasonalDishStrip
          season="autumn"
          stripId={SEASON_STRIP_IDS.autumn}
          dishes={dishesBySeason.autumn}
          mastheadLabel={UI_COPY[lang].seasonStrips.autumn.masthead}
        />
      </div>
    </div>
  );
}

export function AutumnSeason() {
  return (
    <SeasonalChamber
      id="season-autumn"
      ariaLabel="Season 03: Autumn"
      defaultMinHeight="540vh"
      rootMargin="120% 0px"
    >
      <AutumnSeasonContent />
    </SeasonalChamber>
  );
}
