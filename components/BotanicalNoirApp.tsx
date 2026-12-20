'use client';

import React from 'react';
import { MotionConfig } from 'motion/react';
import { EditorialProvider } from '@/store/useEditorialStore';
import { HudHeader } from '@/components/stages/HudHeader';
import { UdonScrollJourney } from '@/components/stages/UdonScrollJourney';
import { HeroScrollytelling } from '@/components/stages/HeroScrollytelling';
import { PlatingStage } from '@/components/stages/PlatingStage';
import { LifestyleStories } from '@/components/stages/LifestyleStories';
import { UdonFinale } from '@/components/stages/UdonFinale';
import { DishCorridor } from '@/components/stages/DishCorridor';
import { FieldNotesSection } from '@/components/stages/FieldNotesSection';
import { EditorialFooter } from '@/components/stages/EditorialFooter';
import { FloatingIndexTrigger } from '@/components/stages/FloatingIndexTrigger';
import { IndexOverlayDrawer } from '@/components/drawers/IndexOverlayDrawer';
import { RecipeQuickDrawer } from '@/components/drawers/RecipeQuickDrawer';

export function BotanicalNoirApp() {
  return (
    <MotionConfig reducedMotion="user">
      <EditorialProvider>
        <HudHeader />
        <main className="relative min-h-screen w-full overflow-x-clip bg-transparent">
          <UdonScrollJourney>
            <HeroScrollytelling />
            <PlatingStage />
            <LifestyleStories />
            <UdonFinale />
          </UdonScrollJourney>
          <DishCorridor />
          <FieldNotesSection />
          <EditorialFooter />
        </main>
        <FloatingIndexTrigger />
        <IndexOverlayDrawer />
        <RecipeQuickDrawer />
      </EditorialProvider>
    </MotionConfig>
  );
}
