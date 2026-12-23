'use client';

import React, { useRef } from 'react';
import { UI_COPY } from '@/data/ui-copy';
import { useEditorialStore } from '@/store/useEditorialStore';
import { TelemetryTag } from '@/components/primitives/TelemetryTag';
import { SproutWoodIcon } from '@/components/primitives/BotanicalIcons';
import { ScrollPartingHeadline } from '@/components/primitives/ScrollPartingHeadline';

/**
 * Section 3: Minimal-text visual glass chapter exposing the forest canopy
 * while food_dropping (23..48) continues straight down at opacity: 1 (z-20).
 * Long-form Field Notes article cards live in <FieldNotesSection /> below #dish-corridor.
 */
export function LifestyleStories() {
  const { lang } = useEditorialStore();
  const copy = UI_COPY[lang];
  const sectionRef = useRef<HTMLElement>(null);

  return (
    <section
      ref={sectionRef}
      id="lifestyle-stories"
      aria-label="Botanical canopy visual chapter"
      className="relative min-h-[135vh] md:min-h-[150vh] w-full border-b border-moss/70 overflow-x-clip bg-transparent"
    >
      {/* z-10: Transparent tier placeholder (full-viewport frosted scrim lives on BotanicParallaxBackdrop to prevent double-darkening) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10"
      />

      {/* z-30: Sticky minimal-text parting headline above the descending bowl */}
      <div className="sticky top-14 z-30 h-[calc(100vh-3.5rem)] flex flex-col items-center justify-between px-gutter-md md:px-gutter-lg py-gutter-lg md:py-gutter-xl overflow-x-clip pointer-events-none">
        <div className="inline-flex items-center justify-center gap-1.5 bg-abyss/30 backdrop-blur-[2px] border-b border-moss/40 px-gutter-sm py-gutter-xs">
          <SproutWoodIcon size={13} className="text-chlorophyll/85 shrink-0" />
          <TelemetryTag
            tone="sage"
            className="text-center whitespace-normal sm:whitespace-nowrap"
          >
            {copy.storiesChapterTelemetry}
          </TelemetryTag>
        </div>

        <div className="w-full max-w-6xl mx-auto">
          <ScrollPartingHeadline
            as="h2"
            targetRef={sectionRef}
            title={copy.storiesChapterHeadline}
            italicKeyword={copy.storiesChapterHeadlineItalic}
            maxPushPx={54}
            dataDesignTextToken="display-hero"
          />
        </div>

        <a
          href="#udon-finale"
          className="pointer-events-auto whitespace-nowrap shrink-0 bg-abyss/60 backdrop-blur-sm border border-moss/70 px-gutter-md py-gutter-xs hover:border-chlorophyll transition-colors duration-150 focus-visible:outline focus-visible:outline-1 focus-visible:outline-chlorophyll"
        >
          <TelemetryTag
            tone="cream"
            className="hover:text-chlorophyll transition-colors duration-150"
          >
            {copy.storiesChapterCue}
          </TelemetryTag>
        </a>
      </div>
    </section>
  );
}
