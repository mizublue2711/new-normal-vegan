'use client';

import React from 'react';
import { UI_COPY } from '@/data/ui-copy';
import { useEditorialStore } from '@/store/useEditorialStore';
import { TelemetryTag } from '@/components/primitives/TelemetryTag';
import { VignetteMedia } from '@/components/primitives/VignetteMedia';
import { EarthStemIcon } from '@/components/primitives/BotanicalIcons';

/**
 * Dedicated long-form editorial reading section placed below the seasonal strips.
 * Balanced 3-column desktop grid (lg:grid-cols-3) stacking cleanly on mobile,
 * showcasing 3 vertical 9:16 live videos with poster-first lazy loading.
 */
export function FieldNotesSection() {
  const { stories, lang } = useEditorialStore();
  const copy = UI_COPY[lang];

  return (
    <section
      id="field-notes"
      aria-label="Field Notes daily plant-based living"
      className="relative z-10 w-full border-b border-moss/80 overflow-x-clip glass-corridor"
    >
      {/* Section Masthead Bar */}
      <div className="px-gutter-md md:px-gutter-lg py-gutter-sm md:py-gutter-md border-b border-moss/40 flex items-center justify-between gap-gutter-sm glass-panel">
        <span className="inline-flex items-center gap-1.5 min-w-0">
          <EarthStemIcon size={14} className="text-chlorophyll/85 shrink-0" />
          <TelemetryTag tone="sage" className="truncate">
            {copy.storiesMasthead}
          </TelemetryTag>
        </span>
        <TelemetryTag tone="sage" className="hidden sm:inline">
          {copy.storiesCount}
        </TelemetryTag>
        <TelemetryTag tone="sage" className="sm:hidden">
          {`${stories.length} ${copy.storiesCountShort}`}
        </TelemetryTag>
      </div>

      {/* Balanced 3-Column Vertical Video Editorial Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3">
        {stories.map((story, idx) => (
          <article
            key={story.id}
            className={`p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-md glass-panel ${
              idx < stories.length - 1
                ? 'border-b lg:border-b-0 lg:border-r border-moss/80'
                : ''
            }`}
          >
            {/* Vertical 9:16 portrait video capped at 68vh so cards stay sleek */}
            <div className="relative aspect-[9/16] w-full max-w-[calc(68vh*9/16)] max-h-[68vh] mx-auto overflow-hidden bg-abyss">
              <VignetteMedia
                slot="live-video-shot"
                posterUrl={story.media.posterUrl}
                alt={story.media.alt[lang]}
                videoWebmUrl={story.media.videoWebmUrl}
                videoMp4Url={story.media.videoMp4Url}
                fallbackTitle={story.title[lang]}
              />
              {story.media.isLiveShot ? (
                <div className="absolute top-gutter-sm left-gutter-sm bg-abyss/65 backdrop-blur-sm px-gutter-sm py-gutter-xs flex items-center gap-1.5 z-10">
                  <span
                    className="w-1.5 h-1.5 bg-chlorophyll inline-block shrink-0"
                    aria-hidden="true"
                  />
                  <TelemetryTag tone="chlorophyll">
                    {copy.liveShotLabel}
                  </TelemetryTag>
                </div>
              ) : null}
            </div>

            <div className="flex flex-col gap-gutter-sm flex-1">
              <TelemetryTag tone="sage">
                {`[ ${copy.storyLabel} // ${story.id} • ${story.readMinutes} ${copy.minRead} ]`}
              </TelemetryTag>
              <h3
                className="type-headline-story text-cream text-balance"
                data-design-text-token="headline-story"
              >
                {story.title[lang]}
              </h3>
              <p className="type-body-narrative text-pretty">
                {story.blocks.context[lang]}
              </p>
              <p className="type-body-narrative text-pretty">
                {story.blocks.ingredientFocus[lang]}
              </p>
              <p className="type-body-narrative text-pretty">
                {story.blocks.dailyPractice[lang]}
              </p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
