'use client';

import React, { useRef } from 'react';
import { motion, useScroll, useTransform } from 'motion/react';
import { HERO_INGREDIENT_IMAGE, UI_COPY } from '@/data/ui-copy';
import { useEditorialStore } from '@/store/useEditorialStore';
import { TelemetryTag } from '@/components/primitives/TelemetryTag';
import { LocalizedTitle } from '@/components/primitives/LocalizedTitle';
import { VignetteMedia } from '@/components/primitives/VignetteMedia';

export function HeroScrollytelling() {
  const { lang } = useEditorialStore();
  const copy = UI_COPY[lang];
  const sectionRef = useRef<HTMLElement>(null);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end end'],
  });

  // Smooth compositor-only transforms scoped strictly to Stage 1
  const progressScale = useTransform(scrollYProgress, [0, 1], [0.28, 1]);
  const ingredientY = useTransform(scrollYProgress, [0, 1], [24, 140]);
  const ingredientScale = useTransform(scrollYProgress, [0, 0.7, 1], [1, 1.12, 0.92]);
  const ingredientOpacity = useTransform(scrollYProgress, [0, 0.85, 1], [0.85, 0.9, 0.25]);
  const headlineOpacity = useTransform(scrollYProgress, [0, 0.85, 1], [1, 0.9, 0.45]);
  const leftBokehY = useTransform(scrollYProgress, [0, 1], [0, -72]);
  const rightBokehY = useTransform(scrollYProgress, [0, 1], [0, 64]);

  return (
    <section
      ref={sectionRef}
      id="hero-scrollytelling"
      className="relative min-h-[150vh] md:min-h-[180vh] w-full pt-14 border-b border-moss overflow-x-clip bg-botanical"
    >
      {/* LAYER 1 (z-index: 1): Sticky Centered Giant Editorial Headline */}
      <motion.div
        style={{ opacity: headlineOpacity }}
        className="sticky top-14 h-[calc(100vh-3.5rem)] flex flex-col items-center justify-center px-gutter-md md:px-gutter-lg z-[1]"
      >
        <div className="max-w-5xl mx-auto text-center flex flex-col items-center gap-gutter-md md:gap-gutter-lg">
          <TelemetryTag tone="sage" className="text-center whitespace-normal sm:whitespace-nowrap">
            {copy.heroKicker}
          </TelemetryTag>

          <h1
            className="type-display-hero text-cream text-balance"
            data-design-text-token="display-hero"
          >
            <LocalizedTitle
              title={copy.heroHeadline}
              italicKeyword={copy.heroHeadlineItalic}
            />
          </h1>

          <p
            className="type-body-narrative max-w-xs sm:max-w-prose text-center text-pretty"
            data-design-text-token="body-narrative"
          >
            {copy.heroSub}
          </p>
        </div>

        {/* Bottom Scroll Cue: 2px progress bar in #68A357 + [ SCROLL TO PREPARE ] */}
        <div className="absolute bottom-gutter-lg md:bottom-gutter-xl inset-x-0 flex flex-col items-center gap-gutter-sm px-gutter-md md:px-gutter-lg">
          <div className="w-40 md:w-48 h-[2px] bg-moss overflow-hidden">
            <motion.div
              id="hero-scroll-progress"
              style={{ scaleX: progressScale, transformOrigin: '0% 50%' }}
              className="h-full w-full bg-chlorophyll"
            />
          </div>
          <TelemetryTag tone="sage">{copy.scrollCue}</TelemetryTag>
        </div>
      </motion.div>

      {/* LAYER 2 (z-index: 2): Scoped sticky viewport anchor (never bleeds over Stage 2, no mix-blend-screen) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[2]"
      >
        <div
          data-slot="scroll-alpha-canvas"
          className="sticky top-0 h-screen w-full flex items-center justify-center overflow-hidden"
        >
          <motion.div
            style={{
              y: ingredientY,
              scale: ingredientScale,
              opacity: ingredientOpacity,
            }}
            className="w-[210px] sm:w-[260px] md:w-[340px] aspect-square select-none"
          >
            <VignetteMedia
              posterUrl={HERO_INGREDIENT_IMAGE}
              alt=""
              priority
              vignette
              imageClassName="object-contain"
              className="bg-transparent"
            />
          </motion.div>
        </div>
      </div>

      {/* LAYER 3 (z-index: 3): Scoped sticky foreground anchor for botanical bokeh depth */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[3]"
      >
        <div
          data-slot="botanical-bokeh-layer"
          className="sticky top-0 h-screen w-full overflow-hidden"
        >
          <motion.div
            style={{ y: leftBokehY }}
            className="absolute -left-16 top-1/4 w-36 h-36 md:w-48 md:h-48 bg-chlorophyll/10 blur-3xl"
          />
          <motion.div
            style={{ y: rightBokehY }}
            className="absolute -right-12 bottom-1/4 w-40 h-40 md:w-56 md:h-56 bg-chlorophyll/10 blur-3xl"
          />
        </div>
      </div>
    </section>
  );
}
