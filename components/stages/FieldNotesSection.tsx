'use client';

import React from 'react';
import { UI_COPY } from '@/data/ui-copy';
import { useEditorialStore } from '@/store/useEditorialStore';
import { TelemetryTag } from '@/components/primitives/TelemetryTag';
import { VignetteMedia } from '@/components/primitives/VignetteMedia';

/**
 * Dedicated long-form reading section placed strictly BELOW #dish-corridor
 * so the 3 Field Notes article cards sit on frosted .glass-panel surfaces
 * and never collide with the Udon scroll journey bowl.
 */
export function FieldNotesSection() {
  const { stories, lang } = useEditorialStore();
  const copy = UI_COPY[lang];

  const [featuredStory, secondStory, thirdStory] = stories;

  return (
    <section
      id="field-notes"
      aria-label="Field Notes daily plant-based living"
      className="relative z-10 w-full border-b border-moss/80 overflow-x-clip glass-corridor"
    >
      {/* Section Masthead Bar */}
      <div className="px-gutter-md md:px-gutter-lg py-gutter-sm md:py-gutter-md border-b border-moss/80 flex items-center justify-between gap-gutter-sm glass-panel">
        <TelemetryTag tone="sage" className="truncate">
          {copy.storiesMasthead}
        </TelemetryTag>
        <TelemetryTag tone="sage" className="hidden sm:inline">
          {copy.storiesCount}
        </TelemetryTag>
        <TelemetryTag tone="sage" className="sm:hidden">
          {stories.length} STORIES
        </TelemetryTag>
      </div>

      {/* Story 01 (Primary Asymmetric Feature: 7 cols media / 5 cols narrative) */}
      {featuredStory ? (
        <article className="grid grid-cols-1 lg:grid-cols-12 border-b border-moss/80 glass-panel">
          <div className="lg:col-span-7 p-gutter-md md:p-gutter-lg lg:p-gutter-xl border-b lg:border-b-0 lg:border-r border-moss/80">
            <div className="relative aspect-[3/2] w-full overflow-hidden bg-abyss">
              <VignetteMedia
                slot="live-video-shot"
                posterUrl={featuredStory.media.posterUrl}
                alt={featuredStory.media.alt[lang]}
                videoWebmUrl={featuredStory.media.videoWebmUrl}
                videoMp4Url={featuredStory.media.videoMp4Url}
                fallbackTitle={featuredStory.title[lang]}
              />
              {featuredStory.media.isLiveShot ? (
                <div className="absolute top-gutter-sm left-gutter-sm md:top-gutter-md md:left-gutter-md bg-abyss/85 border border-moss px-gutter-sm py-gutter-xs flex items-center gap-gutter-xs z-10">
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
          </div>

          <div className="lg:col-span-5 p-gutter-md md:p-gutter-lg lg:p-gutter-xl flex flex-col justify-center gap-gutter-md">
            <TelemetryTag tone="sage">
              {`[ ${copy.storyLabel} // ${featuredStory.id} • ${featuredStory.readMinutes} ${copy.minRead} ]`}
            </TelemetryTag>
            <h3
              className="type-headline-story text-cream text-balance"
              data-design-text-token="headline-story"
            >
              {featuredStory.title[lang]}
            </h3>
            <p className="type-body-narrative text-pretty">
              {featuredStory.blocks.context[lang]}
            </p>
            <p className="type-body-narrative text-pretty">
              {featuredStory.blocks.ingredientFocus[lang]}
            </p>
            <p className="type-body-narrative text-pretty">
              {featuredStory.blocks.dailyPractice[lang]}
            </p>
          </div>
        </article>
      ) : null}

      {/* Stories 02 & 03 (Asymmetric 2-Column Magazine Row) */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {secondStory ? (
          <article className="lg:col-span-5 p-gutter-md md:p-gutter-lg lg:p-gutter-xl border-b lg:border-b-0 lg:border-r border-moss/80 flex flex-col gap-gutter-md glass-panel">
            <div className="aspect-[3/2] w-full overflow-hidden bg-abyss mb-gutter-xs">
              <VignetteMedia
                posterUrl={secondStory.media.posterUrl}
                alt={secondStory.media.alt[lang]}
                fallbackTitle={secondStory.title[lang]}
              />
            </div>
            <TelemetryTag tone="sage">
              {`[ ${copy.storyLabel} // ${secondStory.id} • ${secondStory.readMinutes} ${copy.minRead} ]`}
            </TelemetryTag>
            <h3
              className="type-headline-story text-cream text-balance"
              data-design-text-token="headline-story"
            >
              {secondStory.title[lang]}
            </h3>
            <p className="type-body-narrative text-pretty">
              {secondStory.blocks.context[lang]}
            </p>
            <p className="type-body-narrative text-pretty">
              {secondStory.blocks.ingredientFocus[lang]}
            </p>
            <p className="type-body-narrative text-pretty">
              {secondStory.blocks.dailyPractice[lang]}
            </p>
          </article>
        ) : null}

        {thirdStory ? (
          <article className="lg:col-span-7 p-gutter-md md:p-gutter-lg lg:p-gutter-xl flex flex-col gap-gutter-md glass-panel">
            <div className="aspect-[3/2] lg:aspect-[16/9] w-full overflow-hidden bg-abyss mb-gutter-xs">
              <VignetteMedia
                posterUrl={thirdStory.media.posterUrl}
                alt={thirdStory.media.alt[lang]}
                fallbackTitle={thirdStory.title[lang]}
              />
            </div>
            <TelemetryTag tone="sage">
              {`[ ${copy.storyLabel} // ${thirdStory.id} • ${thirdStory.readMinutes} ${copy.minRead} ]`}
            </TelemetryTag>
            <h3
              className="type-headline-story text-cream text-balance"
              data-design-text-token="headline-story"
            >
              {thirdStory.title[lang]}
            </h3>
            <p className="type-body-narrative max-w-prose text-pretty">
              {thirdStory.blocks.context[lang]}
            </p>
            <p className="type-body-narrative max-w-prose text-pretty">
              {thirdStory.blocks.ingredientFocus[lang]}
            </p>
            <p className="type-body-narrative max-w-prose text-pretty">
              {thirdStory.blocks.dailyPractice[lang]}
            </p>
          </article>
        ) : null}
      </div>
    </section>
  );
}
