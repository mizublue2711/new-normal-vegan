'use client';

import React from 'react';
import { SeasonalChamber } from '@/components/primitives/SeasonalChamber';
import { SeasonalDishStrip } from '@/components/primitives/SeasonalDishStrip';
import { UdonScrollJourney } from '@/components/stages/UdonScrollJourney';
import { HeroScrollytelling } from '@/components/stages/HeroScrollytelling';
import { PlatingStage } from '@/components/stages/PlatingStage';
import { LifestyleStories } from '@/components/stages/LifestyleStories';
import { UdonFinale } from '@/components/stages/UdonFinale';
import { UI_COPY } from '@/data/ui-copy';
import { SEASON_STRIP_IDS } from '@/lib/season-resolver';
import { useEditorialStore } from '@/store/useEditorialStore';

/**
 * Season 01 — Spring (Isolated Module)
 * Encapsulates CanopyGateIntro, CanopyMistLayer, UdonScrollJourney (222 frames),
 * HeroScrollytelling, PlatingStage, LifestyleStories, UdonFinale (pedestal Δ: 0.00px),
 * and the Spring SeasonalDishStrip (15 dishes from months 03, 04, 05).
 * Unmounts cleanly via SeasonalChamber when scrolled far past into Summer/Autumn.
 */
function SpringSeasonContent() {
  const { dishesBySeason, lang } = useEditorialStore();
  return (
    <>
      <UdonScrollJourney>
        <HeroScrollytelling />
        <PlatingStage />
        <LifestyleStories />
        <UdonFinale />
      </UdonScrollJourney>
      <SeasonalDishStrip
        season="spring"
        stripId={SEASON_STRIP_IDS.spring}
        dishes={dishesBySeason.spring}
        mastheadLabel={UI_COPY[lang].seasonStrips.spring.masthead}
      />
    </>
  );
}

export function SpringSeason() {
  return (
    <SeasonalChamber
      id="season-spring"
      ariaLabel="Season 01: Spring"
      defaultMinHeight="1150vh"
      rootMargin="120% 0px"
      initiallyMounted
    >
      <SpringSeasonContent />
    </SeasonalChamber>
  );
}
