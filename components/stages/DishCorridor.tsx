'use client';

import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { UI_COPY } from '@/data/ui-copy';
import { useEditorialStore } from '@/store/useEditorialStore';
import { BotanicalNoirTheme } from '@/theme/botanical-noir.tokens';
import { cn } from '@/lib/utils';
import type { BotanicalNoirDish } from '@/types/editorial';
import {
  HorizontalSpotlightTrack,
  type SpotlightTrackItem,
} from '@/components/capital';
import { CornerBracketFrame } from '@/components/primitives/CornerBracketFrame';
import { TelemetryTag } from '@/components/primitives/TelemetryTag';
import { LocalizedTitle } from '@/components/primitives/LocalizedTitle';
import { VignetteMedia } from '@/components/primitives/VignetteMedia';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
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

export function DishCorridor() {
  const {
    dishes,
    lang,
    activeDish,
    activeDishId,
    setActiveDishId,
    activeAngleIndex,
    setActiveAngleIndex,
    openRecipeDrawer,
    scrollToDish,
  } = useEditorialStore();

  const copy = UI_COPY[lang];
  const totalCount = dishes.length || BotanicalNoirTheme.archive.corridorTotal;

  const activeDishIdRef = useRef(activeDishId);
  const activeAngleIndexRef = useRef(activeAngleIndex);
  activeDishIdRef.current = activeDishId;
  activeAngleIndexRef.current = activeAngleIndex;

  const activeIdx = useMemo(() => {
    const found = dishes.findIndex((d) => d.id === activeDishId);
    return found === -1 ? 0 : found;
  }, [dishes, activeDishId]);

  const dishById = useMemo(() => {
    const map = new Map<string, BotanicalNoirDish>();
    for (const dish of dishes) {
      map.set(dish.id, dish);
    }
    return map;
  }, [dishes]);

  const trackItems = useMemo<SpotlightTrackItem[]>(
    () =>
      dishes.map((dish) => ({
        id: dish.id,
        code: dish.id,
        title: dish.title[lang],
        subtitle: copy.categories[dish.category],
        imageUrl: dish.angles[0]?.posterUrl,
      })),
    [dishes, lang, copy.categories]
  );

  // Keep ScrollTrigger start/end offsets synced after mount, resize, language change, or dataset count change.
  useEffect(() => {
    let resizeTimer: number | undefined;
    const refresh = () => {
      window.requestAnimationFrame(() => {
        ScrollTrigger.refresh();
      });
    };

    refresh();
    const delayedRefreshId = window.setTimeout(refresh, 350);

    const onResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(refresh, 150);
    };
    window.addEventListener('resize', onResize);

    return () => {
      window.clearTimeout(delayedRefreshId);
      window.clearTimeout(resizeTimer);
      window.removeEventListener('resize', onResize);
    };
  }, [lang, dishes.length]);

  // Refresh ScrollTrigger once custom webfonts finish loading.
  useEffect(() => {
    if (typeof document === 'undefined' || !document.fonts?.ready) {
      return;
    }
    let cancelled = false;
    void document.fonts.ready.then(() => {
      if (!cancelled) {
        ScrollTrigger.refresh();
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const currentAngle =
    activeDish.angles[activeAngleIndex] ?? activeDish.angles[0];

  const handleCycleAngle = useCallback(
    (delta: number) => {
      const total = activeDish.angles.length;
      if (total <= 1) return;
      setActiveAngleIndex((activeAngleIndex + delta + total) % total);
    },
    [activeDish.angles.length, activeAngleIndex, setActiveAngleIndex]
  );

  const handleStepDish = useCallback(
    (delta: number) => {
      const count = dishes.length;
      if (count === 0) return;
      const nextIdx = (activeIdx + delta + count) % count;
      scrollToDish(dishes[nextIdx].id);
    },
    [dishes, activeIdx, scrollToDish]
  );

  const handleActiveTrackChange = useCallback(
    (_index: number, item: SpotlightTrackItem) => {
      if (item.id !== activeDishIdRef.current) {
        setActiveDishId(item.id);
      }
    },
    [setActiveDishId]
  );

  // Only fires when ScrollTrigger progress actually changes so manual idle cycling stays intact.
  const handleScrollProgress = useCallback(
    (_progress: number, index: number, localProgress: number) => {
      const dish = dishes[index];
      if (!dish || dish.angles.length <= 1) return;

      const mappedAngle = Math.min(
        dish.angles.length - 1,
        Math.max(0, Math.floor(localProgress * dish.angles.length))
      );

      if (
        dish.id === activeDishIdRef.current &&
        mappedAngle !== activeAngleIndexRef.current
      ) {
        setActiveAngleIndex(mappedAngle);
      }
    },
    [dishes, setActiveAngleIndex]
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

  const tickCount = 21;
  const activeTickIndex = Math.min(
    tickCount - 1,
    Math.max(
      0,
      Math.round(
        ((activeIdx + 1) / Math.max(1, dishes.length)) * (tickCount - 1)
      )
    )
  );

  const renderDishCard = useCallback(
    (item: SpotlightTrackItem, isActive: boolean) => {
      const dish = dishById.get(item.id);
      if (!dish) return null;

      if (!isActive) {
        return (
          <button
            type="button"
            onClick={() => scrollToDish(dish.id)}
            aria-label={`Inspect dish #${dish.id}: ${dish.title[lang]}`}
            className="dish-stage-card w-full cursor-pointer text-left focus-visible:outline focus-visible:outline-1 focus-visible:outline-chlorophyll"
          >
            <div className="dish-card-media aspect-square w-full overflow-hidden bg-botanical border border-moss">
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
        );
      }

      const angleCount = dish.angles.length;
      const safeAngleIdx = Math.min(angleCount - 1, Math.max(0, activeAngleIndex));
      const displayAngle = dish.angles[safeAngleIdx] ?? dish.angles[0];

      return (
        <div className="dish-stage-card is-active w-full bg-botanical">
          <CornerBracketFrame className="p-gutter-sm lg:p-gutter-md bg-botanical overflow-hidden">
            {/* Top Corner Telemetry Tags */}
            <div className="flex flex-wrap items-center justify-between gap-x-gutter-sm gap-y-gutter-xs mb-gutter-sm lg:mb-gutter-md min-w-0">
              <TelemetryTag tone="cream" className="shrink-0">
                <span className="hidden sm:inline">{`[ #${dish.id} // ${formatCapturedMonth(dish.capturedDate)} ]`}</span>
                <span className="sm:hidden">{`[ #${dish.id} ]`}</span>
              </TelemetryTag>
              <TelemetryTag tone="chlorophyll" className="truncate min-w-0">
                <span className="hidden sm:inline">{`[ ANGLE ${padTwo(safeAngleIdx + 1)} / ${padTwo(angleCount)} • ${formatAngleType(displayAngle.type)} ]`}</span>
                <span className="sm:hidden">{`[ ${padTwo(safeAngleIdx + 1)}/${padTwo(angleCount)} • ${formatAngleType(displayAngle.type)} ]`}</span>
              </TelemetryTag>
            </div>

            {/* Angle Stack + Live Video Shot + Clickable Progress Ticks */}
            <div
              data-slot="dish-angle-stack"
              className="relative w-full flex flex-col gap-gutter-xs"
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-botanical group">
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
                className="grid gap-gutter-xs pt-gutter-xs"
                style={{
                  gridTemplateColumns: `repeat(${angleCount}, minmax(0, 1fr))`,
                }}
              >
                {dish.angles.map((angle, idx) => {
                  const isCurrent = idx === safeAngleIdx;
                  return (
                    <button
                      key={angle.angleIndex}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveAngleIndex(idx);
                      }}
                      aria-label={`View angle ${idx + 1}: ${formatAngleType(angle.type)}`}
                      aria-pressed={isCurrent}
                      className="py-2 flex items-center cursor-pointer focus-visible:outline focus-visible:outline-1 focus-visible:outline-chlorophyll"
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
            <div className="mt-gutter-sm lg:mt-gutter-md flex items-end justify-between gap-gutter-sm">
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
                  openRecipeDrawer(dish.id);
                }}
                className="shrink-0 pb-1 cursor-pointer focus-visible:outline focus-visible:outline-1 focus-visible:outline-chlorophyll"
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
      );
    },
    [
      dishById,
      lang,
      copy.categories,
      copy.viewRecipe,
      copy.viewRecipeShort,
      activeAngleIndex,
      handleCycleAngle,
      setActiveAngleIndex,
      openRecipeDrawer,
      scrollToDish,
    ]
  );

  const topTelemetryBar = (
    <div className="px-gutter-md md:px-gutter-lg pt-[calc(3.5rem+12px)] pb-gutter-sm flex items-center justify-between gap-gutter-sm bg-botanical/95 backdrop-blur-[2px] border-b border-moss min-w-0 overflow-hidden">
      <TelemetryTag tone="sage" className="truncate min-w-0 flex-1">
        {copy.corridorMasthead}
      </TelemetryTag>
      <div className="flex items-center gap-gutter-md shrink-0">
        <TelemetryTag tone="sage" className="hidden md:inline">
          {copy.corridorHint}
        </TelemetryTag>
        <div className="flex items-center gap-gutter-xs">
          <button
            type="button"
            onClick={() => handleStepDish(-1)}
            aria-label="Previous dish"
            className="w-8 h-8 flex items-center justify-center border border-moss text-sage hover:border-chlorophyll hover:text-chlorophyll transition-colors duration-150 cursor-pointer focus-visible:outline focus-visible:outline-1 focus-visible:outline-chlorophyll"
          >
            <ChevronLeft className="w-4 h-4" strokeWidth={1.5} />
          </button>
          <button
            type="button"
            onClick={() => handleStepDish(1)}
            aria-label="Next dish"
            className="w-8 h-8 flex items-center justify-center border border-moss text-sage hover:border-chlorophyll hover:text-chlorophyll transition-colors duration-150 cursor-pointer focus-visible:outline focus-visible:outline-1 focus-visible:outline-chlorophyll"
          >
            <ChevronRight className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>
      </div>
    </div>
  );

  const bottomTimelineRuler = (
    <div className="px-gutter-md md:px-gutter-lg py-gutter-md bg-botanical/90 backdrop-blur-[2px] border-t border-moss">
      <div
        data-slot="timeline-ruler"
        aria-label={`Dish Archive Timeline 001 to ${totalCount}`}
        className="w-full flex flex-col gap-gutter-xs"
      >
        <div className="flex items-end justify-between h-6 border-b border-moss">
          <div className="flex items-end gap-2 w-full overflow-x-clip justify-between">
            {Array.from({ length: tickCount }).map((_, idx) => {
              const isMajor = idx === 3 || idx === 10 || idx === 17;
              const isMid = idx === 0 || idx === 7 || idx === 13 || idx === 20;
              const isActiveTick = idx === activeTickIndex;
              const mappedDishIdx = Math.min(
                dishes.length - 1,
                Math.floor((idx / tickCount) * dishes.length)
              );
              const mappedDish = dishes[mappedDishIdx];

              return (
                <button
                  key={idx}
                  type="button"
                  aria-label={`Jump to ${mappedDish.title[lang]}`}
                  onClick={() => scrollToDish(mappedDish.id)}
                  className="h-6 flex items-end px-0.5 cursor-pointer group focus-visible:outline focus-visible:outline-1 focus-visible:outline-chlorophyll"
                >
                  <span
                    className={cn(
                      'w-px transition-colors duration-150',
                      isActiveTick
                        ? 'h-6 bg-chlorophyll'
                        : isMajor
                          ? 'h-4 bg-sage group-hover:bg-cream'
                          : isMid
                            ? 'h-3 bg-moss group-hover:bg-sage'
                            : 'h-2 bg-moss group-hover:bg-sage'
                    )}
                  />
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-between type-telemetry-tag text-sage">
          <span>{dishes[0]?.id ?? '001'}</span>
          <span className="text-chlorophyll">
            {`[ ${copy.activeLabel}: ${activeDish.id} ]`}
          </span>
          <span className="hidden sm:inline">
            {dishes[Math.floor(dishes.length / 2)]?.id ??
              String(Math.ceil(totalCount / 2)).padStart(3, '0')}
          </span>
          <span>{dishes[dishes.length - 1]?.id ?? String(totalCount).padStart(3, '0')}</span>
        </div>
      </div>
    </div>
  );

  return (
    <section
      id="dish-corridor"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      aria-label="Interactive dish corridor"
      className="relative z-10 w-full glass-corridor border-b border-moss/80 overflow-x-clip focus:outline-none"
    >
      <div data-slot="dish-horizontal-track" className="w-full">
        <HorizontalSpotlightTrack
          items={trackItems}
          scrollTriggerId="dish-corridor-pin"
          scrub={0.6}
          liftOffsetPx={28}
          activeScale={1.05}
          itemGapPx={48}
          hideDefaultChrome
          style={{ backgroundColor: 'transparent' }}
          onActiveChange={handleActiveTrackChange}
          onScrollProgress={handleScrollProgress}
          renderItem={renderDishCard}
          topOverlay={topTelemetryBar}
          bottomOverlay={bottomTimelineRuler}
        />
      </div>

      {/* Screen-reader live region announcing active dish & angle */}
      <span className="sr-only" aria-live="polite">
        {`${activeDish.title[lang]}, angle ${activeAngleIndex + 1} of ${activeDish.angles.length}, ${formatAngleType(currentAngle.type)}`}
      </span>
    </section>
  );
}
