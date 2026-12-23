'use client';

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useScroll,
  useTransform,
} from 'motion/react';
import { UI_COPY } from '@/data/ui-copy';
import { cn } from '@/lib/utils';
import { useEditorialStore } from '@/store/useEditorialStore';
import { BotanicalNoirTheme } from '@/theme/botanical-noir.tokens';
import type { BotanicalNoirDish, SeasonKey } from '@/types/editorial';
import { CornerBracketFrame } from '@/components/primitives/CornerBracketFrame';
import { LocalizedTitle } from '@/components/primitives/LocalizedTitle';
import { TelemetryTag } from '@/components/primitives/TelemetryTag';
import { VignetteMedia } from '@/components/primitives/VignetteMedia';

export interface SeasonalDishStripProps {
  season: SeasonKey;
  dishes: BotanicalNoirDish[];
  stripId: string;
  mastheadLabel: string;
}

function formatCapturedMonth(dateString: string): string {
  return dateString.slice(0, 7).replace('-', '.');
}

function padTwo(num: number): string {
  return String(num).padStart(2, '0');
}

function formatAngleType(type: string): string {
  switch (type) {
    case 'live_shot':
      return 'LIVE SHOT';
    case 'angle_45':
      return '45° STUDY';
    case 'macro':
      return 'MACRO';
    default:
      return 'OVERHEAD';
  }
}

export function SeasonalDishStrip({
  season,
  dishes,
  stripId,
  mastheadLabel,
}: SeasonalDishStripProps) {
  const {
    lang,
    setActiveDishId,
    setActiveAngleIndex,
    openRecipeDrawer,
  } = useEditorialStore();

  const copy = UI_COPY[lang];
  const seasonHint = copy.seasonStrips[season].hint;

  const trackRef = useRef<HTMLElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const firstCardRef = useRef<HTMLDivElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);

  const [activeIdx, setActiveIdx] = useState(0);
  const [angleIndex, setAngleIndex] = useState(0);
  const [layoutMetrics, setLayoutMetrics] = useState({
    padInline: 24,
    maxTranslatePx: 0,
  });

  const safeActiveIdx = useMemo(
    () => (dishes.length === 0 ? 0 : Math.min(dishes.length - 1, Math.max(0, activeIdx))),
    [activeIdx, dishes.length]
  );

  const activeDish = dishes[safeActiveIdx] ?? dishes[0];
  const activeDishRef = useRef(activeDish);
  activeDishRef.current = activeDish;

  // Measure horizontal track stride so card 0 and card N-1 center cleanly across viewports.
  useEffect(() => {
    const viewport = viewportRef.current;
    const card = firstCardRef.current;
    const row = rowRef.current;
    if (!viewport || !card || !row || dishes.length === 0) return;

    const measure = () => {
      const vpWidth = viewport.getBoundingClientRect().width;
      const cardWidth = card.getBoundingClientRect().width;
      const styles = window.getComputedStyle(row);
      const gapPx = Number.parseFloat(styles.columnGap || styles.gap || '32') || 32;
      const padInline = Math.max(16, (vpWidth - cardWidth) / 2);
      const maxTranslatePx = Math.max(0, (dishes.length - 1) * (cardWidth + gapPx));

      setLayoutMetrics((prev) => {
        if (
          Math.abs(prev.padInline - padInline) < 0.5 &&
          Math.abs(prev.maxTranslatePx - maxTranslatePx) < 0.5
        ) {
          return prev;
        }
        return { padInline, maxTranslatePx };
      });
    };

    const rafId = window.requestAnimationFrame(measure);
    const resizeObserver = new ResizeObserver(measure);
    resizeObserver.observe(viewport);
    resizeObserver.observe(card);

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
    };
  }, [dishes.length]);

  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ['start start', 'end end'],
  });

  const trackX = useTransform(
    scrollYProgress,
    [0, 1],
    [0, -layoutMetrics.maxTranslatePx]
  );

  // Sync active dish index strictly from scroll progress within this strip.
  useMotionValueEvent(scrollYProgress, 'change', (latest) => {
    if (dishes.length <= 1) return;
    const clamped = Math.max(0, Math.min(1, latest));
    const nextIdx = Math.round(clamped * (dishes.length - 1));
    if (nextIdx !== safeActiveIdx) {
      setActiveIdx(nextIdx);
      setAngleIndex(0);
      const nextDish = dishes[nextIdx];
      if (nextDish) {
        setActiveDishId(nextDish.id);
      }
    }
  });

  const scrollToLocalIndex = useCallback(
    (targetIdx: number) => {
      const container = trackRef.current;
      if (!container || dishes.length === 0) return;
      const clampedIdx = Math.max(0, Math.min(dishes.length - 1, targetIdx));
      const rect = container.getBoundingClientRect();
      const scrollable = Math.max(0, rect.height - window.innerHeight);
      const ratio = dishes.length > 1 ? clampedIdx / (dishes.length - 1) : 0;
      const targetY = rect.top + window.scrollY + ratio * scrollable;

      setActiveIdx(clampedIdx);
      setAngleIndex(0);
      const dish = dishes[clampedIdx];
      if (dish) {
        setActiveDishId(dish.id);
      }
      window.scrollTo({ top: targetY, behavior: 'smooth' });
    },
    [dishes, setActiveDishId]
  );

  const handleStepDish = useCallback(
    (delta: number) => {
      if (dishes.length === 0) return;
      const nextIdx = (safeActiveIdx + delta + dishes.length) % dishes.length;
      scrollToLocalIndex(nextIdx);
    },
    [dishes.length, safeActiveIdx, scrollToLocalIndex]
  );

  const handleCycleAngle = useCallback(
    (delta: number) => {
      const dish = activeDishRef.current;
      if (!dish || dish.angles.length <= 1) return;
      const total = dish.angles.length;
      const nextAngle = (angleIndex + delta + total) % total;
      setAngleIndex(nextAngle);
      setActiveDishId(dish.id);
      setActiveAngleIndex(nextAngle);
    },
    [angleIndex, setActiveAngleIndex, setActiveDishId]
  );

  const handleKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      handleStepDish(-1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      handleStepDish(1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      handleCycleAngle(1);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      handleCycleAngle(-1);
    }
  };

  if (dishes.length === 0 || !activeDish) {
    return null;
  }

  const firstId = dishes[0].id;
  const lastId = dishes[dishes.length - 1].id;
  const currentAngle = activeDish.angles[angleIndex] ?? activeDish.angles[0];
  const scrollHeightVh = Math.max(240, dishes.length * 42);

  return (
    <section
      ref={trackRef}
      id={stripId}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      data-slot="seasonal-dish-strip"
      data-season={season}
      aria-label={`${mastheadLabel} (${dishes.length} dishes)`}
      style={{ height: `${scrollHeightVh}vh` }}
      className="relative z-10 w-full glass-corridor border-b border-moss/80 overflow-x-clip focus:outline-none"
    >
      <div className="sticky top-0 h-screen w-full overflow-x-clip flex flex-col justify-between">
        {/* Top Telemetry Bar with generous clearance beneath fixed HudHeader */}
        <div className="px-gutter-md md:px-gutter-lg pt-[calc(3.5rem+20px)] pb-gutter-sm flex items-center justify-between gap-gutter-sm bg-botanical/95 backdrop-blur-[2px] border-b border-moss min-w-0 shrink-0">
          <TelemetryTag tone="sage" className="truncate min-w-0 flex-1">
            {`${mastheadLabel} // ${padTwo(dishes.length)} STUDIES`}
          </TelemetryTag>
          <div className="flex items-center gap-gutter-md shrink-0">
            <TelemetryTag tone="sage" className="hidden md:inline">
              {seasonHint}
            </TelemetryTag>
            <div className="flex items-center gap-gutter-xs">
              <button
                type="button"
                onClick={() => handleStepDish(-1)}
                aria-label={`Previous ${season} dish`}
                className="w-8 h-8 flex items-center justify-center border border-moss text-sage hover:border-chlorophyll hover:text-chlorophyll transition-colors duration-150 cursor-pointer focus-visible:outline focus-visible:outline-1 focus-visible:outline-chlorophyll"
              >
                <ChevronLeft className="w-4 h-4" strokeWidth={1.5} />
              </button>
              <button
                type="button"
                onClick={() => handleStepDish(1)}
                aria-label={`Next ${season} dish`}
                className="w-8 h-8 flex items-center justify-center border border-moss text-sage hover:border-chlorophyll hover:text-chlorophyll transition-colors duration-150 cursor-pointer focus-visible:outline focus-visible:outline-1 focus-visible:outline-chlorophyll"
              >
                <ChevronRight className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>
          </div>
        </div>

        {/* Sticky Horizontal Scrub Track */}
        <div
          ref={viewportRef}
          data-slot="dish-horizontal-track"
          className="relative flex-1 min-h-0 w-full flex items-center overflow-x-clip py-gutter-sm sm:py-gutter-md"
        >
          <motion.div
            ref={rowRef}
            style={{
              x: trackX,
              paddingLeft: `${layoutMetrics.padInline}px`,
              paddingRight: `${layoutMetrics.padInline}px`,
            }}
            className="flex items-center gap-6 sm:gap-10 md:gap-12 will-change-transform"
          >
            {dishes.map((dish, idx) => {
              const isActive = idx === safeActiveIdx;
              const angleCount = dish.angles.length;
              const safeAngleIdx = isActive
                ? Math.min(angleCount - 1, Math.max(0, angleIndex))
                : 0;
              const displayAngle = dish.angles[safeAngleIdx] ?? dish.angles[0];

              return (
                <div
                  key={dish.id}
                  ref={idx === 0 ? firstCardRef : undefined}
                  data-dish-card={dish.id}
                  className={cn(
                    'w-[86vw] sm:w-[68vw] md:w-[54vw] lg:w-[46vw] max-w-[660px] shrink-0 transition-opacity duration-200',
                    isActive ? 'opacity-100' : 'opacity-50 hover:opacity-80'
                  )}
                >
                  {!isActive ? (
                    <button
                      type="button"
                      onClick={() => scrollToLocalIndex(idx)}
                      aria-label={`Inspect dish #${dish.id}: ${dish.title[lang]}`}
                      className="dish-stage-card w-full cursor-pointer text-left focus-visible:outline focus-visible:outline-1 focus-visible:outline-chlorophyll scale-[0.9] origin-center transition-transform duration-200"
                    >
                      <div className="dish-card-media aspect-square max-h-[42vh] mx-auto w-full overflow-hidden bg-botanical border border-moss">
                        <VignetteMedia
                          posterUrl={dish.angles[0].posterUrl}
                          alt={dish.title[lang]}
                          fallbackTitle={dish.title[lang]}
                        />
                      </div>
                      <div className="mt-gutter-sm flex items-center justify-between gap-gutter-xs">
                        <TelemetryTag tone="sage">
                          {`[ #${dish.id} // ${formatCapturedMonth(dish.capturedDate)} ]`}
                        </TelemetryTag>
                        <TelemetryTag tone="sage">
                          {copy.categories[dish.category]}
                        </TelemetryTag>
                      </div>
                    </button>
                  ) : (
                    <div className="dish-stage-card is-active w-full bg-botanical">
                      <CornerBracketFrame className="p-gutter-sm lg:p-gutter-md bg-botanical">
                        {/* Top Corner Telemetry Tags */}
                        <div className="flex flex-wrap items-center justify-between gap-x-gutter-sm gap-y-gutter-xs mb-gutter-xs sm:mb-gutter-sm min-w-0">
                          <TelemetryTag tone="cream" className="shrink-0">
                            <span className="hidden sm:inline">{`[ #${dish.id} // ${formatCapturedMonth(dish.capturedDate)} ]`}</span>
                            <span className="sm:hidden">{`[ #${dish.id} ]`}</span>
                          </TelemetryTag>
                          <TelemetryTag tone="chlorophyll" className="truncate min-w-0">
                            <span className="hidden sm:inline">{`[ ANGLE ${padTwo(safeAngleIdx + 1)} / ${padTwo(angleCount)} • ${formatAngleType(displayAngle.type)} ]`}</span>
                            <span className="sm:hidden">{`[ ${padTwo(safeAngleIdx + 1)}/${padTwo(angleCount)} • ${formatAngleType(displayAngle.type)} ]`}</span>
                          </TelemetryTag>
                        </div>

                        {/* Angle Stack + Clickable Progress Ticks */}
                        <div
                          data-slot="dish-angle-stack"
                          className="relative w-full flex flex-col gap-gutter-xs"
                        >
                          <div className="relative aspect-[4/3] max-h-[42vh] sm:max-h-[44vh] w-full overflow-hidden bg-botanical group">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleCycleAngle(1);
                              }}
                              aria-label={`Cycle angle for ${dish.title[lang]}`}
                              className="block w-full h-full cursor-pointer focus-visible:outline focus-visible:outline-1 focus-visible:outline-chlorophyll"
                            >
                              <AnimatePresence mode="wait">
                                <motion.div
                                  key={`${dish.id}-${displayAngle.angleIndex}`}
                                  initial={{ opacity: 0.45, scale: 1.02 }}
                                  animate={{ opacity: 1, scale: 1 }}
                                  exit={{ opacity: 0.45 }}
                                  transition={{
                                    duration: 0.25,
                                    ease: BotanicalNoirTheme.motion.easing.corridorFocus,
                                  }}
                                  className="w-full h-full"
                                >
                                  <VignetteMedia
                                    slot="live-video-shot"
                                    posterUrl={displayAngle.posterUrl}
                                    videoWebmUrl={displayAngle.videoWebmUrl}
                                    videoMp4Url={displayAngle.videoMp4Url}
                                    alt={dish.title[lang]}
                                    fallbackTitle={dish.title[lang]}
                                  />
                                </motion.div>
                              </AnimatePresence>
                            </button>

                            {angleCount > 1 ? (
                              <div className="pointer-events-none absolute inset-x-gutter-sm top-1/2 -translate-y-1/2 flex items-center justify-between opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity duration-150">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleCycleAngle(-1);
                                  }}
                                  aria-label="Previous camera angle"
                                  className="pointer-events-auto w-9 h-9 flex items-center justify-center bg-botanical/85 border border-moss text-cream hover:border-chlorophyll hover:text-chlorophyll transition-colors duration-150 cursor-pointer"
                                >
                                  <ChevronLeft className="w-4 h-4" strokeWidth={1.5} />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleCycleAngle(1);
                                  }}
                                  aria-label="Next camera angle"
                                  className="pointer-events-auto w-9 h-9 flex items-center justify-center bg-botanical/85 border border-moss text-cream hover:border-chlorophyll hover:text-chlorophyll transition-colors duration-150 cursor-pointer"
                                >
                                  <ChevronRight className="w-4 h-4" strokeWidth={1.5} />
                                </button>
                              </div>
                            ) : null}
                          </div>

                          {/* Minimal Angle Progress Indicator Bar */}
                          <div
                            data-slot="angle-progress-ticks"
                            aria-label={`Dish angle progress ${safeAngleIdx + 1} of ${angleCount}`}
                            className="grid gap-gutter-xs"
                            style={{
                              gridTemplateColumns: `repeat(${angleCount}, minmax(0, 1fr))`,
                            }}
                          >
                            {dish.angles.map((angle, aIdx) => {
                              const isCurrent = aIdx === safeAngleIdx;
                              return (
                                <button
                                  key={angle.angleIndex}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setAngleIndex(aIdx);
                                    setActiveDishId(dish.id);
                                    setActiveAngleIndex(aIdx);
                                  }}
                                  aria-label={`View angle ${aIdx + 1}: ${formatAngleType(angle.type)}`}
                                  aria-pressed={isCurrent}
                                  className="py-1.5 flex items-center cursor-pointer focus-visible:outline focus-visible:outline-1 focus-visible:outline-chlorophyll"
                                >
                                  <span
                                    className={cn(
                                      'block w-full transition-colors duration-150',
                                      isCurrent
                                        ? 'bg-chlorophyll h-[2px]'
                                        : 'bg-moss hover:bg-sage h-[1px]'
                                    )}
                                  />
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Bottom Corner Tags: Dish Name + [ VIEW RECIPE → ] Trigger */}
                        <div className="mt-gutter-xs sm:mt-gutter-sm flex items-end justify-between gap-gutter-sm">
                          <h3
                            className="type-display-dish text-cream text-balance"
                            data-design-text-token="display-dish"
                          >
                            <LocalizedTitle
                              title={dish.title[lang]}
                              italicKeyword={dish.italicKeyword?.[lang]}
                            />
                          </h3>
                          <button
                            type="button"
                            data-slot="recipe-drawer-trigger"
                            data-dish-target={dish.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveDishId(dish.id);
                              openRecipeDrawer(dish.id);
                            }}
                            className="shrink-0 border border-moss/70 px-gutter-sm py-1 hover:border-chlorophyll transition-colors duration-150 cursor-pointer focus-visible:outline focus-visible:outline-1 focus-visible:outline-chlorophyll"
                          >
                            <TelemetryTag
                              tone="chlorophyll"
                              className="hidden sm:inline hover:text-cream transition-colors duration-150"
                            >
                              {copy.viewRecipe}
                            </TelemetryTag>
                            <TelemetryTag
                              tone="chlorophyll"
                              className="sm:hidden hover:text-cream transition-colors duration-150"
                            >
                              {copy.viewRecipeShort}
                            </TelemetryTag>
                          </button>
                        </div>
                      </CornerBracketFrame>
                    </div>
                  )}
                </div>
              );
            })}
          </motion.div>
        </div>

        {/* Bottom Timeline Ruler: full-width cleared above pill on mobile; right-cleared beside pill on sm/md+ */}
        <div className="relative z-10 px-gutter-md md:px-gutter-lg pt-gutter-sm pb-20 sm:pb-gutter-md md:pb-gutter-lg bg-botanical/95 backdrop-blur-[2px] border-t border-moss shrink-0">
          <div
            data-slot="timeline-ruler"
            aria-label={`${mastheadLabel} timeline ${firstId} to ${lastId}`}
            className="w-full sm:pr-56 md:pr-64 flex flex-col gap-gutter-xs"
          >
            <div className="flex items-end justify-between h-6 border-b border-moss">
              <div className="flex items-end gap-1.5 sm:gap-2 w-full overflow-x-clip justify-between">
                {dishes.map((dish, idx) => {
                  const isActiveTick = idx === safeActiveIdx;
                  const isEndpoint = idx === 0 || idx === dishes.length - 1;
                  const isMid = idx === Math.floor(dishes.length / 2);
                  return (
                    <button
                      key={dish.id}
                      type="button"
                      aria-label={`Jump to ${dish.title[lang]}`}
                      onClick={() => scrollToLocalIndex(idx)}
                      className="h-6 flex items-end px-0.5 cursor-pointer group focus-visible:outline focus-visible:outline-1 focus-visible:outline-chlorophyll"
                    >
                      <span
                        className={cn(
                          'w-px transition-colors duration-150',
                          isActiveTick
                            ? 'h-6 bg-chlorophyll'
                            : isEndpoint || isMid
                              ? 'h-4 bg-sage group-hover:bg-cream'
                              : 'h-2.5 bg-moss group-hover:bg-sage'
                        )}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between gap-gutter-xs type-telemetry-tag text-sage">
              <span>{`01 · #${firstId}`}</span>
              <span className="text-chlorophyll truncate">
                {`[ ${copy.activeLabel}: #${activeDish.id} ]`}
              </span>
              <span>{`${padTwo(dishes.length)} · #${lastId}`}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Screen-reader live region announcing active dish & angle */}
      <span className="sr-only" aria-live="polite">
        {`${activeDish.title[lang]}, angle ${angleIndex + 1} of ${activeDish.angles.length}, ${formatAngleType(currentAngle.type)}`}
      </span>
    </section>
  );
}
