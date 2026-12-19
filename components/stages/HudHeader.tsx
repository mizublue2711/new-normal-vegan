'use client';

import React from 'react';
import { UI_COPY } from '@/data/ui-copy';
import { useEditorialStore } from '@/store/useEditorialStore';
import { cn } from '@/lib/utils';
import type { Locale } from '@/types/editorial';
import { TelemetryTag } from '@/components/primitives/TelemetryTag';

const LANG_OPTIONS: Array<{ code: Locale; label: string }> = [
  { code: 'en', label: 'EN' },
  { code: 'vi', label: 'VI' },
  { code: 'ko', label: 'KR' },
];

export function HudHeader() {
  const { lang, setLang, openIndexDrawer } = useEditorialStore();
  const copy = UI_COPY[lang];

  return (
    <header className="fixed top-0 inset-x-0 z-40 h-14 border-b border-moss bg-botanical/85 backdrop-blur-sm px-gutter-md md:px-gutter-lg flex items-center justify-between gap-gutter-md">
      <a
        href="#hero-scrollytelling"
        className="whitespace-nowrap shrink-0 transition-colors duration-150 hover:text-chlorophyll focus-visible:outline focus-visible:outline-1 focus-visible:outline-chlorophyll"
      >
        <TelemetryTag tone="cream" className="hidden sm:inline hover:text-chlorophyll transition-colors">
          {copy.headerBrand}
        </TelemetryTag>
        <TelemetryTag tone="cream" className="sm:hidden hover:text-chlorophyll transition-colors">
          {copy.headerBrandMobile}
        </TelemetryTag>
      </a>

      <div className="flex items-center gap-gutter-md md:gap-gutter-lg shrink-0">
        <nav
          aria-label="Language switcher"
          className="flex items-center gap-gutter-xs type-telemetry-tag"
        >
          {LANG_OPTIONS.map((option, idx) => {
            const isActive = lang === option.code;
            return (
              <React.Fragment key={option.code}>
                {idx > 0 ? (
                  <span className="text-moss select-none" aria-hidden="true">
                    /
                  </span>
                ) : null}
                <button
                  type="button"
                  data-lang-btn={option.code}
                  aria-pressed={isActive}
                  onClick={() => setLang(option.code)}
                  className={cn(
                    'px-gutter-xs py-1 min-h-[32px] whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer focus-visible:outline focus-visible:outline-1 focus-visible:outline-chlorophyll',
                    isActive
                      ? 'text-chlorophyll border-b border-chlorophyll'
                      : 'text-sage hover:text-cream border-b border-transparent'
                  )}
                >
                  {option.label}
                </button>
              </React.Fragment>
            );
          })}
        </nav>

        <button
          type="button"
          id="header-archive-trigger"
          onClick={openIndexDrawer}
          className="hidden sm:inline-block whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 focus-visible:outline focus-visible:outline-1 focus-visible:outline-chlorophyll"
        >
          <TelemetryTag tone="sage" className="hover:text-cream transition-colors">
            {copy.headerArchive}
          </TelemetryTag>
        </button>
      </div>
    </header>
  );
}
