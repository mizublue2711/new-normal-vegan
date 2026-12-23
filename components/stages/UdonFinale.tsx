'use client';

import React from 'react';
import { UI_COPY } from '@/data/ui-copy';
import { useEditorialStore } from '@/store/useEditorialStore';
import { TelemetryTag } from '@/components/primitives/TelemetryTag';
import { LocalizedTitle } from '@/components/primitives/LocalizedTitle';
import { SproutWoodIcon } from '@/components/primitives/BotanicalIcons';

export function UdonFinale() {
  const { lang } = useEditorialStore();
  const copy = UI_COPY[lang];

  return (
    <section
      id="udon-finale"
      aria-label="Vegetable Udon resting finale"
      className="relative min-h-[110vh] md:min-h-[118vh] w-full border-b border-moss/70 bg-transparent overflow-x-clip flex flex-col justify-between px-gutter-md md:px-gutter-lg pt-20 pb-gutter-xl md:pb-section"
    >
      {/* z-10: Subtle edge vignette keeping the central stone pedestal crystal clear */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10"
        style={{
          background:
            'radial-gradient(ellipse 75% 65% at 50% 62%, transparent 35%, rgba(4, 10, 7, 0.55) 100%)',
        }}
      />

      {/* z-30: Top Prelude Telemetry Bar */}
      <div className="relative z-30 w-full flex items-center justify-between gap-gutter-sm border-b border-moss/40 pb-gutter-sm">
        <span className="inline-flex items-center gap-1.5 min-w-0">
          <SproutWoodIcon size={13} className="text-chlorophyll/85 shrink-0" />
          <TelemetryTag tone="chlorophyll" className="truncate">
            {copy.finaleTelemetry}
          </TelemetryTag>
        </span>
        <TelemetryTag tone="sage" className="hidden sm:inline shrink-0">
          [ FOOD_DROPPING // 063 FRAMES ]
        </TelemetryTag>
      </div>

      {/* Central open breathing chamber where the low-angle bowl lands on the basalt stone pedestal */}
      <div
        data-slot="udon-finale-anchor"
        className="relative z-30 flex-1 w-full min-h-[50vh] md:min-h-[58vh] pointer-events-none"
        aria-hidden="true"
      />

      {/* z-30: Bottom Quiet Editorial Caption & Corridor Cue (cleared above FloatingIndexTrigger) */}
      <div className="relative z-30 w-full border-t border-moss/40 pt-gutter-md md:pt-gutter-lg pb-16 md:pb-14 flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs max-w-xl glass-stage px-gutter-md py-gutter-sm border-l border-moss/50">
          <h2
            className="type-display-dish text-cream text-balance"
            data-design-text-token="display-dish"
          >
            <LocalizedTitle
              title={copy.finaleTitle}
              italicKeyword={copy.finaleTitleItalic}
            />
          </h2>
          <p className="type-body-narrative text-pretty">{copy.finaleSub}</p>
        </div>

        <a
          href="#season-spring-strip"
          className="whitespace-nowrap shrink-0 self-start md:self-auto bg-abyss/70 backdrop-blur-sm border border-moss/70 px-gutter-md py-gutter-xs hover:border-chlorophyll transition-colors duration-150 focus-visible:outline focus-visible:outline-1 focus-visible:outline-chlorophyll"
        >
          <TelemetryTag
            tone="cream"
            className="hover:text-chlorophyll transition-colors duration-150"
          >
            {copy.finaleCta}
          </TelemetryTag>
        </a>
      </div>
    </section>
  );
}
