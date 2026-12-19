'use client';

import React from 'react';
import { motion } from 'motion/react';
import { PLATING_STAGE_IMAGE, UI_COPY } from '@/data/ui-copy';
import { useEditorialStore } from '@/store/useEditorialStore';
import { BotanicalNoirTheme } from '@/theme/botanical-noir.tokens';
import { TelemetryTag } from '@/components/primitives/TelemetryTag';
import { LocalizedTitle } from '@/components/primitives/LocalizedTitle';
import { VignetteMedia } from '@/components/primitives/VignetteMedia';

export function PlatingStage() {
  const { lang } = useEditorialStore();
  const copy = UI_COPY[lang];

  return (
    <section
      id="plating-stage"
      className="relative z-10 bg-botanical border-b border-moss"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
        {/* Left (7 cols): Centered Fixed Black Plate Zone */}
        <div className="lg:col-span-7 min-h-[42vh] lg:min-h-[72vh] flex items-center justify-center p-gutter-md md:p-gutter-xl border-b lg:border-b-0 lg:border-r border-moss bg-botanical">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{
              duration: BotanicalNoirTheme.motion.duration.corridorFocus,
              ease: BotanicalNoirTheme.motion.easing.corridorFocus,
            }}
            data-slot="black-plate-anchor"
            className="relative w-full max-w-2xl aspect-[3/2] flex items-center justify-center"
          >
            <VignetteMedia
              posterUrl={PLATING_STAGE_IMAGE}
              alt="Overhead bowl of crimson rice noodles, golden lotus root, shiitake mushroom, and Thai basil on black surface"
              fallbackTitle="CRIMSON LOTUS"
            />
          </motion.div>
        </div>

        {/* Right (5 cols, bg-leaf/40): Telemetry Tag, Short Narrative & CTA */}
        <div className="lg:col-span-5 bg-leaf/40 p-gutter-lg md:p-gutter-xl lg:p-section flex flex-col justify-between gap-gutter-xl">
          <div className="flex flex-col gap-gutter-md md:gap-gutter-lg">
            <TelemetryTag tone="chlorophyll" className="whitespace-normal">
              {copy.platingTelemetry}
            </TelemetryTag>

            <h2
              className="type-display-dish text-cream text-balance"
              data-design-text-token="display-dish"
            >
              <LocalizedTitle
                title={copy.platingTitle}
                italicKeyword={copy.platingTitleItalic}
              />
            </h2>

            <p
              className="type-body-narrative text-pretty"
              data-design-text-token="body-narrative"
            >
              {copy.platingBody}
            </p>
          </div>

          <div className="pt-gutter-md md:pt-gutter-lg border-t border-moss flex flex-wrap items-center justify-between gap-gutter-sm">
            <TelemetryTag tone="sage">{copy.platingTemp}</TelemetryTag>
            <a
              href="#lifestyle-stories"
              className="whitespace-nowrap shrink-0 focus-visible:outline focus-visible:outline-1 focus-visible:outline-chlorophyll"
            >
              <TelemetryTag
                tone="cream"
                className="hover:text-chlorophyll transition-colors duration-150"
              >
                {copy.platingCta}
              </TelemetryTag>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
