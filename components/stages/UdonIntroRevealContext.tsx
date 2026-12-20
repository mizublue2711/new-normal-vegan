'use client';

import { createContext, useContext } from 'react';
import type { MotionValue } from 'motion/react';

/**
 * Shared MotionValue from the isolated #canopy-intro phase driver:
 * - 0.00 while the tropical canopy gate is closed.
 * - Eases 0.00 -> 1.00 across introProgress 0.72 -> 1.00.
 * - Locked strictly at 1.00 for the entire remainder of the page.
 *
 * Returns null when a component renders outside UdonScrollJourney (defaults to 1.00).
 */
export const UdonIntroRevealContext = createContext<MotionValue<number> | null>(null);

export function useUdonIntroReveal(): MotionValue<number> | null {
  return useContext(UdonIntroRevealContext);
}
