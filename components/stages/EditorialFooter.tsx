'use client';

import React from 'react';
import { UI_COPY } from '@/data/ui-copy';
import { useEditorialStore } from '@/store/useEditorialStore';
import { TelemetryTag } from '@/components/primitives/TelemetryTag';

export function EditorialFooter() {
  const { lang } = useEditorialStore();
  const copy = UI_COPY[lang];

  const handleBackToTop = (event: React.MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="relative z-10 glass-corridor border-t border-moss/80 px-gutter-md md:px-gutter-lg pt-gutter-lg md:py-gutter-xl pb-24 flex items-center justify-between gap-gutter-sm">
      <a
        href="https://instagram.com/new_normal_vegan_lala"
        target="_blank"
        rel="noopener noreferrer"
        className="whitespace-nowrap shrink-0 focus-visible:outline focus-visible:outline-1 focus-visible:outline-chlorophyll"
      >
        <TelemetryTag
          tone="sage"
          className="hover:text-chlorophyll transition-colors duration-150"
        >
          @new_normal_vegan_lala
        </TelemetryTag>
      </a>

      <a
        href="#hero-scrollytelling"
        onClick={handleBackToTop}
        className="whitespace-nowrap shrink-0 focus-visible:outline focus-visible:outline-1 focus-visible:outline-chlorophyll"
      >
        <TelemetryTag
          tone="cream"
          className="hover:text-chlorophyll transition-colors duration-150"
        >
          {copy.backToTop}
        </TelemetryTag>
      </a>
    </footer>
  );
}
