'use client';

import React from 'react';
import { MotionConfig } from 'motion/react';
import { EditorialProvider } from '@/store/useEditorialStore';
import { HudHeader } from '@/components/stages/HudHeader';
import { HeroScrollytelling } from '@/components/stages/HeroScrollytelling';
import { PlatingStage } from '@/components/stages/PlatingStage';
import { LifestyleStories } from '@/components/stages/LifestyleStories';
import { DishCorridor } from '@/components/stages/DishCorridor';
import { EditorialFooter } from '@/components/stages/EditorialFooter';
import { FloatingIndexTrigger } from '@/components/stages/FloatingIndexTrigger';
import { IndexOverlayDrawer } from '@/components/drawers/IndexOverlayDrawer';
import { RecipeQuickDrawer } from '@/components/drawers/RecipeQuickDrawer';

export function BotanicalNoirApp() {
  return (
    <MotionConfig reducedMotion="user">
      <EditorialProvider>
        <HudHeader />
        <main className="relative min-h-screen w-full">
          <HeroScrollytelling />
          <PlatingStage />
          <LifestyleStories />
          <DishCorridor />
          <EditorialFooter />
        </main>
        <FloatingIndexTrigger />
        <IndexOverlayDrawer />
        <RecipeQuickDrawer />
      </EditorialProvider>
    </MotionConfig>
  );
}
