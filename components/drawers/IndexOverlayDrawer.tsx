'use client';

import React, { useMemo } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { UI_COPY } from '@/data/ui-copy';
import { useEditorialStore } from '@/store/useEditorialStore';
import { BotanicalNoirTheme } from '@/theme/botanical-noir.tokens';
import { cn } from '@/lib/utils';
import type { DishCategoryFilter } from '@/types/editorial';
import { TelemetryTag } from '@/components/primitives/TelemetryTag';
import { VignetteMedia } from '@/components/primitives/VignetteMedia';

const FILTER_OPTIONS: DishCategoryFilter[] = [
  'all',
  'bowls',
  'noodles',
  'platters',
  'sweets',
];

export function IndexOverlayDrawer() {
  const {
    dishes,
    lang,
    activeDishId,
    openDrawer,
    closeDrawers,
    indexFilter,
    setIndexFilter,
    indexSearch,
    setIndexSearch,
    scrollToDish,
  } = useEditorialStore();

  const copy = UI_COPY[lang];
  const isOpen = openDrawer === 'index';

  const categoryCounts = useMemo<Record<DishCategoryFilter, number>>(() => {
    const counts: Record<DishCategoryFilter, number> = {
      all: dishes.length,
      bowls: 0,
      noodles: 0,
      platters: 0,
      sweets: 0,
    };
    for (const dish of dishes) {
      counts[dish.category] += 1;
    }
    return counts;
  }, [dishes]);

  const filteredDishes = useMemo(() => {
    const query = indexSearch.trim().toLowerCase();
    return dishes.filter((dish) => {
      const matchesCategory =
        indexFilter === 'all' || dish.category === indexFilter;
      if (!matchesCategory) return false;
      if (!query) return true;

      const haystack = [
        dish.id,
        dish.slug,
        dish.title.en,
        dish.title.vi,
        dish.title.zh,
        dish.category,
        ...(dish.telemetry.tags ?? []),
        ...dish.ingredients.flatMap((ing) => [
          ing.name.en,
          ing.name.vi,
          ing.name.zh,
        ]),
      ]
        .join(' ')
        .toLowerCase();

      return haystack.includes(query);
    });
  }, [dishes, indexFilter, indexSearch]);

  return (
    <AnimatePresence>
      {isOpen ? (
        <motion.aside
          id="index-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Dish Archive Index"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 8 }}
          transition={{
            duration: BotanicalNoirTheme.motion.duration.drawerEnter,
            ease: BotanicalNoirTheme.motion.easing.drawerEnter,
          }}
          className="fixed inset-0 z-50 bg-abyss/95 backdrop-blur-md flex flex-col overflow-hidden"
        >
          {/* Drawer Header */}
          <div className="h-14 bg-abyss border-b border-moss px-gutter-md md:px-gutter-lg flex items-center justify-between gap-gutter-sm shrink-0">
            <TelemetryTag tone="cream" className="truncate">
              {copy.indexDrawerTitle}
            </TelemetryTag>
            <button
              type="button"
              id="close-index-drawer"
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

          {/* Filter Bar + 1px Search Input */}
          <div className="border-b border-moss px-gutter-md md:px-gutter-lg py-gutter-sm md:py-gutter-md flex flex-col md:flex-row md:items-center justify-between gap-gutter-sm md:gap-gutter-md shrink-0 bg-leaf/40">
            <div
              className="flex flex-wrap items-center gap-gutter-xs sm:gap-gutter-sm type-telemetry-tag"
              role="tablist"
              aria-label="Dish categories"
            >
              {FILTER_OPTIONS.map((filterKey) => {
                const isSelected = indexFilter === filterKey;
                const countLabel = String(categoryCounts[filterKey]).padStart(2, '0');
                return (
                  <button
                    key={filterKey}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    data-filter={filterKey}
                    onClick={() => setIndexFilter(filterKey)}
                    className={cn(
                      'px-gutter-sm py-gutter-xs whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer focus-visible:outline focus-visible:outline-1 focus-visible:outline-chlorophyll',
                      isSelected
                        ? 'bg-chlorophyll text-on-chlorophyll border border-chlorophyll'
                        : 'border border-moss text-sage hover:text-cream hover:border-sage'
                    )}
                  >
                    {`[ ${copy.categories[filterKey]} · ${countLabel} ]`}
                  </button>
                );
              })}
            </div>

            <div className="w-full md:w-72">
              <label htmlFor="index-search" className="sr-only">
                Search dishes
              </label>
              <input
                id="index-search"
                type="search"
                value={indexSearch}
                onChange={(e) => setIndexSearch(e.target.value)}
                placeholder={copy.searchPlaceholder}
                className="w-full bg-botanical border border-moss px-gutter-md py-gutter-xs type-telemetry-tag text-cream placeholder:text-sage focus:border-chlorophyll focus:outline-none focus:ring-0"
              />
            </div>
          </div>

          {/* 4-Column Desktop / 2-Column Mobile 1px Grid */}
          <div className="flex-1 overflow-y-auto p-gutter-md md:p-gutter-lg">
            {filteredDishes.length === 0 ? (
              <div className="h-64 border border-moss flex items-center justify-center">
                <TelemetryTag tone="sage">{copy.emptySearch}</TelemetryTag>
              </div>
            ) : (
              <div
                id="index-grid"
                className="grid grid-cols-2 lg:grid-cols-4 border-t border-l border-moss"
              >
                {filteredDishes.map((dish) => {
                  const isActive = dish.id === activeDishId;
                  return (
                    <button
                      key={dish.id}
                      type="button"
                      data-category={dish.category}
                      data-dish-open={dish.id}
                      onClick={() => scrollToDish(dish.id)}
                      className={cn(
                        'text-left border-r border-b border-moss p-gutter-sm md:p-gutter-md transition-colors duration-150 group cursor-pointer focus-visible:outline focus-visible:outline-1 focus-visible:outline-chlorophyll',
                        isActive ? 'bg-leaf/60 hover:bg-leaf' : 'hover:bg-leaf'
                      )}
                    >
                      <div className="flex items-center justify-between gap-gutter-xs type-telemetry-tag mb-gutter-xs md:mb-gutter-sm">
                        <span
                          className={
                            isActive ? 'text-chlorophyll' : 'text-sage'
                          }
                        >
                          {isActive
                            ? `[ #${dish.id} • ${copy.activeLabel} ]`
                            : `[ #${dish.id} ]`}
                        </span>
                        <span className="text-sage hidden sm:inline">
                          {dish.capturedDate.replaceAll('-', '.')}
                        </span>
                      </div>

                      <div className="aspect-square sm:aspect-[3/2] w-full overflow-hidden bg-botanical mb-gutter-xs md:mb-gutter-sm">
                        <VignetteMedia
                          posterUrl={dish.angles[0].posterUrl}
                          alt={dish.title[lang]}
                          fallbackTitle={dish.title[lang]}
                          imageClassName="group-hover:scale-105 transition-transform duration-400"
                        />
                      </div>

                      <p className="font-headline text-base md:text-xl text-cream text-pretty">
                        {dish.title[lang]}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </motion.aside>
      ) : null}
    </AnimatePresence>
  );
}
