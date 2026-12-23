'use client';

import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { UI_COPY } from '@/data/ui-copy';
import { useEditorialStore } from '@/store/useEditorialStore';
import { BotanicalNoirTheme } from '@/theme/botanical-noir.tokens';
import { cn } from '@/lib/utils';
import type { ServingMultiplier } from '@/types/editorial';
import { TelemetryTag } from '@/components/primitives/TelemetryTag';
import { LocalizedTitle } from '@/components/primitives/LocalizedTitle';
import { VignetteMedia } from '@/components/primitives/VignetteMedia';

const MULTIPLIERS: ServingMultiplier[] = [1, 2, 4];

function formatQuantity(qty: number, unit: string): string {
  const formatted = Number.isInteger(qty) ? String(qty) : qty.toFixed(1);
  return `${formatted}${unit}`;
}

export function RecipeQuickDrawer() {
  const {
    lang,
    activeDish,
    activeAngleIndex,
    setActiveAngleIndex,
    openDrawer,
    closeDrawers,
    servingMultiplier,
    setServingMultiplier,
  } = useEditorialStore();

  const copy = UI_COPY[lang];
  const isOpen = openDrawer === 'recipe';
  const currentAngle =
    activeDish.angles[activeAngleIndex] ?? activeDish.angles[0];

  return (
    <AnimatePresence>
      {isOpen ? (
        <motion.aside
          id="recipe-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Recipe Quick View"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 8 }}
          transition={{
            duration: BotanicalNoirTheme.motion.duration.drawerEnter,
            ease: BotanicalNoirTheme.motion.easing.drawerEnter,
          }}
          className="fixed inset-0 z-50 bg-abyss/95 backdrop-blur-md flex flex-col overflow-hidden"
        >
          {/* Drawer Top Bar */}
          <div className="h-14 bg-abyss border-b border-moss px-gutter-md md:px-gutter-lg flex items-center justify-between gap-gutter-sm shrink-0">
            <TelemetryTag tone="chlorophyll">
              {`[ ${copy.recipePrefix} // #${activeDish.id} • ${copy.plantBasedBadge} ]`}
            </TelemetryTag>
            <button
              type="button"
              id="close-recipe-drawer"
              onClick={closeDrawers}
              className="border border-moss px-gutter-sm py-gutter-xs hover:border-chlorophyll transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline focus-visible:outline-1 focus-visible:outline-chlorophyll"
            >
              <TelemetryTag
                tone="sage"
                className="hover:text-chlorophyll transition-colors"
              >
                {copy.closeEsc}
              </TelemetryTag>
            </button>
          </div>

          {/* Mobile Sticky Compact Dish Header (< lg) */}
          <div className="flex lg:hidden items-center gap-gutter-md border-b border-moss p-gutter-md bg-botanical/95 shrink-0">
            <div className="w-16 h-16 shrink-0 overflow-hidden bg-botanical">
              <VignetteMedia
                posterUrl={currentAngle.posterUrl}
                alt={activeDish.title[lang]}
                fallbackTitle={activeDish.id}
              />
            </div>
            <div className="flex flex-col gap-1 min-w-0">
              <h2 className="type-display-dish text-cream truncate">
                <LocalizedTitle
                  title={activeDish.title[lang]}
                  italicKeyword={activeDish.italicKeyword?.[lang]}
                />
              </h2>
              <TelemetryTag tone="sage">
                {`[ ${copy.prepLabel}: ${activeDish.telemetry.prepMinutes}M • ${copy.cookLabel}: ${activeDish.telemetry.cookMinutes}M ]`}
              </TelemetryTag>
            </div>
          </div>

          {/* Split-Screen 50/50 Body on Desktop, Stacked Scroll on Mobile */}
          <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 overflow-y-auto">
            {/* Left 50%: Sticky Dish Photo + Telemetry (Desktop) */}
            <div className="hidden lg:flex lg:sticky lg:top-0 p-gutter-xl border-r border-moss flex-col justify-between bg-botanical min-h-[calc(100vh-3.5rem)]">
              <div className="flex items-center justify-between mb-gutter-md">
                <TelemetryTag tone="sage">
                  {`[ ${copy.prepLabel}: ${activeDish.telemetry.prepMinutes}M • ${copy.cookLabel}: ${activeDish.telemetry.cookMinutes}M ]`}
                </TelemetryTag>
                <TelemetryTag tone="sage">
                  {`${activeDish.telemetry.kcal} ${copy.kcalUnit}`}
                </TelemetryTag>
              </div>

              <div className="flex flex-col gap-gutter-sm my-auto">
                <div className="aspect-[4/3] w-full overflow-hidden bg-botanical">
                  <VignetteMedia
                    posterUrl={currentAngle.posterUrl}
                    videoWebmUrl={currentAngle.videoWebmUrl}
                    videoMp4Url={currentAngle.videoMp4Url}
                    alt={activeDish.title[lang]}
                    fallbackTitle={activeDish.title[lang]}
                  />
                </div>
                {activeDish.angles.length > 1 ? (
                  <div
                    className="grid gap-gutter-xs"
                    style={{
                      gridTemplateColumns: `repeat(${activeDish.angles.length}, minmax(0, 1fr))`,
                    }}
                  >
                    {activeDish.angles.map((angle, idx) => (
                      <button
                        key={angle.angleIndex}
                        type="button"
                        onClick={() => setActiveAngleIndex(idx)}
                        aria-label={`Select angle ${idx + 1}`}
                        className="py-2 flex items-center cursor-pointer"
                      >
                        <span
                          className={cn(
                            'block w-full transition-colors duration-150',
                            idx === activeAngleIndex
                              ? 'bg-chlorophyll h-[2px]'
                              : 'bg-moss hover:bg-sage h-[1px]'
                          )}
                        />
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>

              <div className="pt-gutter-md border-t border-moss mt-gutter-md flex items-end justify-between gap-gutter-md">
                <h2 className="type-display-dish text-cream">
                  <LocalizedTitle
                    title={activeDish.title[lang]}
                    italicKeyword={activeDish.italicKeyword?.[lang]}
                  />
                </h2>
                {activeDish.telemetry.tempCelsius ? (
                  <TelemetryTag tone="sage">
                    {`TEMP: ${activeDish.telemetry.tempCelsius}°C`}
                  </TelemetryTag>
                ) : null}
              </div>
            </div>

            {/* Right 50%: Culinary Note, Ingredients Panel (1X / 2X / 4X) & Steps */}
            <div className="p-gutter-md md:p-gutter-xl flex flex-col gap-gutter-lg md:gap-gutter-xl">
              {/* Culinary Note */}
              <div className="flex flex-col gap-gutter-sm">
                <TelemetryTag tone="sage">{copy.culinaryNoteLabel}</TelemetryTag>
                <p className="type-body-narrative text-pretty">
                  {activeDish.culinaryNote[lang]}
                </p>
              </div>

              {/* Ingredients Panel (bg-leaf) with Serving Multiplier */}
              <div className="bg-leaf border border-moss p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-md">
                <div className="flex items-center justify-between gap-gutter-sm border-b border-moss pb-gutter-sm">
                  <TelemetryTag tone="cream">
                    {copy.ingredientsLabel}
                  </TelemetryTag>
                  <div
                    className="flex items-center gap-gutter-xs type-telemetry-tag"
                    role="group"
                    aria-label="Serving multiplier"
                  >
                    {MULTIPLIERS.map((factor) => {
                      const isSelected = servingMultiplier === factor;
                      return (
                        <button
                          key={factor}
                          type="button"
                          data-multiplier={factor}
                          aria-pressed={isSelected}
                          onClick={() => setServingMultiplier(factor)}
                          className={cn(
                            'px-gutter-sm py-1 whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer focus-visible:outline focus-visible:outline-1 focus-visible:outline-chlorophyll',
                            isSelected
                              ? 'bg-chlorophyll text-on-chlorophyll border border-chlorophyll'
                              : 'border border-moss text-sage hover:text-cream hover:border-sage'
                          )}
                        >
                          {`[ ${factor}X ]`}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <ul className="divide-y divide-moss type-body-narrative">
                  {activeDish.ingredients.map((ingredient, idx) => (
                    <li
                      key={`${activeDish.id}-ing-${idx}`}
                      className="py-gutter-sm flex items-center justify-between gap-gutter-md"
                    >
                      <span>{ingredient.name[lang]}</span>
                      <span className="type-telemetry-tag text-cream tabular-nums shrink-0">
                        {formatQuantity(
                          ingredient.baseQty * servingMultiplier,
                          ingredient.unit
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Vertical Preparation Steps */}
              <div className="flex flex-col gap-gutter-md pb-gutter-lg">
                <TelemetryTag tone="sage">{copy.preparationLabel}</TelemetryTag>

                {activeDish.steps.map((step, idx) => (
                  <div
                    key={`${activeDish.id}-step-${idx}`}
                    className="border-l border-moss pl-gutter-md flex flex-col gap-gutter-xs"
                  >
                    <TelemetryTag tone="chlorophyll">
                      {`[ ${copy.stepLabel} ${String(idx + 1).padStart(2, '0')} ]`}
                    </TelemetryTag>
                    <p className="type-body-narrative text-pretty">
                      {step[lang]}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </motion.aside>
      ) : null}
    </AnimatePresence>
  );
}
