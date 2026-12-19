'use client';

import React, { useMemo } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { UI_COPY } from '@/data/ui-copy';
import { useEditorialStore } from '@/store/useEditorialStore';
import { BotanicalNoirTheme } from '@/theme/botanical-noir.tokens';
import { cn } from '@/lib/utils';
import type { BotanicalNoirDish } from '@/types/editorial';
import { CornerBracketFrame } from '@/components/primitives/CornerBracketFrame';
import { TelemetryTag } from '@/components/primitives/TelemetryTag';
import { LocalizedTitle } from '@/components/primitives/LocalizedTitle';
import { VignetteMedia } from '@/components/primitives/VignetteMedia';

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
  } = useEditorialStore();

  const copy = UI_COPY[lang];
  const totalCount = BotanicalNoirTheme.archive.corridorTotal;

  const activeIdx = useMemo(() => {
    const found = dishes.findIndex((d) => d.id === activeDishId);
    return found === -1 ? 0 : found;
  }, [dishes, activeDishId]);

  // Build 5-card centered window around active dish for desktop fan
  const corridorWindow = useMemo(() => {
    const count = dishes.length;
    if (count === 0) return [];
    const offsets = [-2, -1, 0, 1, 2];
    return offsets.map((offset) => {
      const idx = (activeIdx + offset + count) % count;
      return {
        dish: dishes[idx],
        offset,
      };
    });
  }, [dishes, activeIdx]);

  const currentAngle =
    activeDish.angles[activeAngleIndex] ?? activeDish.angles[0];

  const handleCycleAngle = (delta: number) => {
    const total = activeDish.angles.length;
    if (total <= 1) return;
    setActiveAngleIndex((activeAngleIndex + delta + total) % total);
  };

  const handleStepDish = (delta: number) => {
    const count = dishes.length;
    const nextIdx = (activeIdx + delta + count) % count;
    setActiveDishId(dishes[nextIdx].id);
  };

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

  const renderActiveCard = (dish: BotanicalNoirDish, mobileOnly = false) => {
    const angleCount = dish.angles.length;
    const displayAngle = dish.angles[activeAngleIndex] ?? dish.angles[0];

    return (
      <article
        key={`${dish.id}-active-${mobileOnly ? 'mobile' : 'desktop'}`}
        data-dish-id={dish.id}
        className={cn(
          'dish-stage-card is-active shrink-0 bg-botanical',
          mobileOnly
            ? 'snap-center w-full p-gutter-md flex flex-col gap-gutter-sm'
            : 'w-[340px] sm:w-[420px] lg:w-[480px] p-gutter-md lg:p-gutter-lg'
        )}
      >
        <CornerBracketFrame className="p-gutter-sm lg:p-gutter-md">
          {/* Top Corner Telemetry Tags */}
          <div className="flex items-center justify-between gap-gutter-xs mb-gutter-sm lg:mb-gutter-md">
            <TelemetryTag tone="cream">
              {`[ #${dish.id} // ${formatCapturedMonth(dish.capturedDate)} ]`}
            </TelemetryTag>
            <TelemetryTag tone="chlorophyll" className="truncate">
              {`[ ANGLE ${padTwo(activeAngleIndex + 1)} / ${padTwo(angleCount)} • ${formatAngleType(displayAngle.type)} ]`}
            </TelemetryTag>
          </div>

          {/* Angle Stack + Live Video Shot + Clickable 5–7 Tick Progress */}
          <div
            data-slot="dish-angle-stack"
            className="relative w-full flex flex-col gap-gutter-xs"
          >
            <div className="relative aspect-[4/3] w-full overflow-hidden bg-botanical group">
              <button
                type="button"
                onClick={() => handleCycleAngle(1)}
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
                    onClick={() => handleCycleAngle(-1)}
                    aria-label="Previous camera angle"
                    className="pointer-events-auto w-9 h-9 flex items-center justify-center bg-botanical/85 border border-moss text-cream hover:border-chlorophyll hover:text-chlorophyll transition-colors duration-150 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" strokeWidth={1.5} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCycleAngle(1)}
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
              aria-label={`Dish angle progress ${activeAngleIndex + 1} of ${angleCount}`}
              className="grid gap-gutter-xs pt-gutter-xs"
              style={{
                gridTemplateColumns: `repeat(${angleCount}, minmax(0, 1fr))`,
              }}
            >
              {dish.angles.map((angle, idx) => {
                const isCurrent = idx === activeAngleIndex;
                return (
                  <button
                    key={angle.angleIndex}
                    type="button"
                    onClick={() => setActiveAngleIndex(idx)}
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
              onClick={() => openRecipeDrawer(dish.id)}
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
      </article>
    );
  };

  return (
    <section
      id="dish-corridor"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      aria-label="Interactive dish corridor"
      className="relative z-10 min-h-screen bg-botanical flex flex-col justify-between pt-gutter-lg lg:pt-gutter-xl pb-gutter-lg border-b border-moss overflow-hidden focus:outline-none"
    >
      {/* Corridor Top Telemetry Bar */}
      <div className="px-gutter-md md:px-gutter-lg flex items-center justify-between gap-gutter-sm mb-gutter-md lg:mb-0">
        <TelemetryTag tone="sage" className="truncate">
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

      {/* Desktop Horizontal Dish Track (5-Card Centered Fan) */}
      <div
        data-slot="dish-horizontal-track"
        className="hidden lg:flex relative w-full py-gutter-xl px-gutter-lg items-center justify-center gap-gutter-lg xl:gap-gutter-xl overflow-hidden"
      >
        {corridorWindow.map(({ dish, offset }) => {
          if (offset === 0) {
            return renderActiveCard(dish, false);
          }

          const isOuter = Math.abs(offset) === 2;
          return (
            <button
              key={`${dish.id}-${offset}`}
              type="button"
              data-dish-id={dish.id}
              onClick={() => setActiveDishId(dish.id)}
              aria-label={`Inspect dish #${dish.id}: ${dish.title[lang]}`}
              className={cn(
                'dish-stage-card shrink-0 cursor-pointer text-left focus-visible:outline focus-visible:outline-1 focus-visible:outline-chlorophyll',
                isOuter ? 'w-[240px] xl:w-[290px]' : 'w-[260px] xl:w-[320px]'
              )}
            >
              <div className="dish-card-media aspect-square w-full overflow-hidden bg-botanical">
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
        })}
      </div>

      {/* Mobile Swipe / Single-Card Corridor */}
      <div className="flex lg:hidden w-full px-gutter-md items-stretch gap-gutter-md overflow-x-auto snap-x snap-mandatory no-scrollbar">
        {renderActiveCard(activeDish, true)}
        {corridorWindow
          .filter((item) => item.offset > 0)
          .slice(0, 2)
          .map(({ dish }) => (
            <article
              key={`mobile-preview-${dish.id}`}
              data-dish-id={dish.id}
              className="dish-stage-card snap-center shrink-0 w-[86%] p-gutter-md bg-botanical border border-moss flex flex-col justify-between gap-gutter-sm"
            >
              <div className="flex items-center justify-between gap-gutter-xs">
                <TelemetryTag tone="sage">
                  {`[ #${dish.id} // ${formatCapturedMonth(dish.capturedDate)} ]`}
                </TelemetryTag>
                <TelemetryTag tone="sage">
                  {copy.categories[dish.category]}
                </TelemetryTag>
              </div>
              <button
                type="button"
                onClick={() => setActiveDishId(dish.id)}
                className="aspect-[4/3] w-full overflow-hidden bg-botanical cursor-pointer"
              >
                <VignetteMedia
                  posterUrl={dish.angles[0].posterUrl}
                  alt={dish.title[lang]}
                  fallbackTitle={dish.title[lang]}
                />
              </button>
              <div className="flex items-end justify-between gap-gutter-sm">
                <h3 className="type-display-dish text-cream">
                  <LocalizedTitle
                    title={dish.title[lang]}
                    italicKeyword={dish.italicKeyword?.[lang]}
                  />
                </h3>
                <button
                  type="button"
                  data-slot="recipe-drawer-trigger"
                  data-dish-target={dish.id}
                  onClick={() => openRecipeDrawer(dish.id)}
                  className="pb-1 cursor-pointer"
                >
                  <TelemetryTag
                    tone="sage"
                    className="hover:text-chlorophyll transition-colors"
                  >
                    {copy.viewRecipeShort}
                  </TelemetryTag>
                </button>
              </div>
            </article>
          ))}
      </div>

      {/* Bottom of Pinned Viewport: Interactive 1px Horizontal Timeline Ruler (001 to 180) */}
      <div className="px-gutter-md md:px-gutter-lg pt-gutter-md mt-gutter-md lg:mt-0 border-t border-moss">
        <div
          data-slot="timeline-ruler"
          aria-label={`Dish Archive Timeline 001 to ${totalCount}`}
          className="w-full flex flex-col gap-gutter-xs"
        >
          <div className="flex items-end justify-between h-6 border-b border-moss">
            <div className="flex items-end gap-2 w-full overflow-hidden justify-between">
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
                    onClick={() => setActiveDishId(mappedDish.id)}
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
            <span>001</span>
            <span className="text-chlorophyll">
              {`[ ${copy.activeLabel}: ${activeDish.id} ]`}
            </span>
            <span className="hidden sm:inline">090</span>
            <span>{String(totalCount).padStart(3, '0')}</span>
          </div>
        </div>
      </div>

      {/* Screen-reader live region announcing active dish & angle */}
      <span className="sr-only" aria-live="polite">
        {`${activeDish.title[lang]}, angle ${activeAngleIndex + 1} of ${activeDish.angles.length}, ${formatAngleType(currentAngle.type)}`}
      </span>
    </section>
  );
}
