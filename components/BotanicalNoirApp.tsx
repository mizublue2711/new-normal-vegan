'use client';

import React from 'react';
import { MotionConfig } from 'motion/react';
import { EditorialProvider } from '@/store/useEditorialStore';
import { HudHeader } from '@/components/stages/HudHeader';
import { SpringSeason } from '@/components/seasons/spring/SpringSeason';
import { SummerSeason } from '@/components/seasons/summer/SummerSeason';
import { AutumnSeason } from '@/components/seasons/autumn/AutumnSeason';
import { WinterSeason } from '@/components/seasons/winter/WinterSeason';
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
          <SpringSeason />
          <SummerSeason />
          <AutumnSeason />
          <WinterSeason />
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
