'use client';

import React, { useRef } from 'react';
import { motion, useScroll, useTransform } from 'motion/react';
import { UI_COPY } from '@/data/ui-copy';
import { useEditorialStore } from '@/store/useEditorialStore';
import { useUdonIntroReveal } from '@/components/stages/UdonIntroRevealContext';
import { TelemetryTag } from '@/components/primitives/TelemetryTag';
import { SproutWoodIcon } from '@/components/primitives/BotanicalIcons';
import { ScrollPartingHeadline } from '@/components/primitives/ScrollPartingHeadline';

export function HeroScrollytelling() {
  const { lang } = useEditorialStore();
  const copy = UI_COPY[lang];
  const sectionRef = useRef<HTMLElement>(null);
  const introHeroReveal = useUdonIntroReveal();

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end end'],
  });

  const progressScale = useTransform(scrollYProgress, [0, 1], [0.22, 1]);
  const stageCopyOpacity = useTransform(scrollYProgress, [0, 0.85, 1], [1, 0.92, 0.55]);
  const copyOpacity = useTransform(() => {
    const stageVal = stageCopyOpacity.get();
    const revealVal = introHeroReveal ? introHeroReveal.get() : 1;
    return stageVal * revealVal;
  });

  return (
    <section
      ref={sectionRef}
      id="hero-scrollytelling"
      className="relative min-h-[150vh] md:min-h-[175vh] w-full pt-14 border-b border-moss/70 overflow-x-clip bg-transparent"
    >
      {/* z-10: Transparent tier placeholder (full-viewport frosted scrim lives on BotanicParallaxBackdrop to prevent double-darkening) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10"
      />

      {/* z-30: Sticky minimal-text parting headline above the z-20 rotating Udon bowl */}
      <motion.div
        style={{ opacity: copyOpacity }}
        className="sticky top-14 z-30 h-[calc(100vh-3.5rem)] flex flex-col items-center justify-between px-gutter-md md:px-gutter-lg py-gutter-lg md:py-gutter-xl overflow-x-clip pointer-events-none"
      >
        <div className="inline-flex items-center justify-center gap-1.5 bg-abyss/30 backdrop-blur-[2px] border-b border-moss/40 px-gutter-sm py-gutter-xs">
          <SproutWoodIcon size={13} className="text-chlorophyll/85 shrink-0" />
          <TelemetryTag
            tone="sage"
            className="text-center whitespace-normal sm:whitespace-nowrap"
          >
            {copy.heroKicker}
          </TelemetryTag>
        </div>

        <div className="w-full max-w-[90rem] mx-auto">
          <ScrollPartingHeadline
            as="h1"
            targetRef={sectionRef}
            title={copy.heroHeadline}
            italicKeyword={copy.heroHeadlineItalic}
            maxPushPx={84}
            dataDesignTextToken="display-hero"
          />
        </div>

        {/* Bottom Scroll Cue: 2px progress bar in #68A357 + [ SCROLL TO PREPARE ] */}
        <div className="flex flex-col items-center gap-gutter-sm pb-16 sm:pb-0">
          <div className="w-40 md:w-48 h-[2px] bg-moss overflow-x-clip">
            <motion.div
              id="hero-scroll-progress"
              style={{ scaleX: progressScale, transformOrigin: '0% 50%' }}
              className="h-full w-full bg-chlorophyll"
            />
          </div>
          <TelemetryTag tone="sage">{copy.scrollCue}</TelemetryTag>
        </div>
      </motion.div>
    </section>
  );
}
