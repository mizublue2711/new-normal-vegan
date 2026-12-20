'use client';

import React from 'react';
import { UI_COPY } from '@/data/ui-copy';
import { useEditorialStore } from '@/store/useEditorialStore';
import { BotanicalNoirTheme } from '@/theme/botanical-noir.tokens';
import { TelemetryTag } from '@/components/primitives/TelemetryTag';

export function FloatingIndexTrigger() {
  const { lang, activeDish, openIndexDrawer } = useEditorialStore();
  const copy = UI_COPY[lang];

  return (
    <button
      type="button"
      data-slot="index-drawer-trigger"
      id="index-drawer-trigger"
      onClick={openIndexDrawer}
      className="fixed bottom-gutter-md right-gutter-md md:bottom-gutter-lg md:right-gutter-lg z-40 bg-abyss/85 backdrop-blur-sm border border-moss px-gutter-md py-gutter-sm hover:border-chlorophyll transition-colors duration-150 cursor-pointer focus-visible:outline focus-visible:outline-1 focus-visible:outline-chlorophyll"
    >
      <TelemetryTag
        tone="cream"
        className="hover:text-chlorophyll transition-colors duration-150"
      >
        {`[ ${copy.indexTriggerPrefix}: ${activeDish.id} / ${BotanicalNoirTheme.archive.corridorTotal} ]`}
      </TelemetryTag>
    </button>
  );
}
