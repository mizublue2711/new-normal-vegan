'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import rawDishes from '@/data/dishes.json';
import rawStories from '@/data/stories.sample.json';
import {
  findDishSeasonStrip,
  groupDishesBySeason,
} from '@/lib/season-resolver';
import { BotanicalNoirTheme } from '@/theme/botanical-noir.tokens';
import type {
  ActiveDrawer,
  BotanicalNoirDailyStory,
  BotanicalNoirDish,
  DishCategoryFilter,
  Locale,
  SeasonKey,
  ServingMultiplier,
} from '@/types/editorial';

const dishesData = rawDishes as BotanicalNoirDish[];
const dishesBySeasonData: Record<SeasonKey, BotanicalNoirDish[]> =
  groupDishesBySeason(dishesData, 15);
const storiesData = rawStories as BotanicalNoirDailyStory[];

interface EditorialStoreValue {
  dishes: BotanicalNoirDish[];
  dishesBySeason: Record<SeasonKey, BotanicalNoirDish[]>;
  stories: BotanicalNoirDailyStory[];
  lang: Locale;
  setLang: (lang: Locale) => void;
  activeDishId: string;
  setActiveDishId: (id: string) => void;
  activeDish: BotanicalNoirDish;
  activeAngleIndex: number;
  setActiveAngleIndex: (index: number) => void;
  openDrawer: ActiveDrawer;
  openIndexDrawer: () => void;
  openRecipeDrawer: (dishId?: string) => void;
  closeDrawers: () => void;
  servingMultiplier: ServingMultiplier;
  setServingMultiplier: (factor: ServingMultiplier) => void;
  indexFilter: DishCategoryFilter;
  setIndexFilter: (filter: DishCategoryFilter) => void;
  indexSearch: string;
  setIndexSearch: (query: string) => void;
  scrollToDish: (dishId: string) => void;
}

const EditorialStoreContext = createContext<EditorialStoreValue | null>(null);

export function EditorialProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Locale>('en');
  const [activeDishId, setActiveDishIdState] = useState<string>(
    BotanicalNoirTheme.archive.defaultDishId
  );
  const [activeAngleIndex, setActiveAngleIndex] = useState<number>(() => {
    const initialDish =
      dishesData.find((d) => d.id === BotanicalNoirTheme.archive.defaultDishId) ??
      dishesData[0];
    if (!initialDish || initialDish.angles.length === 0) return 0;
    return Math.min(
      BotanicalNoirTheme.archive.defaultAngleIndex,
      initialDish.angles.length - 1
    );
  });
  const [openDrawer, setOpenDrawer] = useState<ActiveDrawer>('none');
  const [servingMultiplier, setServingMultiplier] =
    useState<ServingMultiplier>(1);
  const [indexFilter, setIndexFilter] = useState<DishCategoryFilter>('all');
  const [indexSearch, setIndexSearch] = useState<string>('');

  const setLang = useCallback((nextLang: Locale) => {
    setLangState(nextLang);
    if (typeof document !== 'undefined') {
      const htmlLang = nextLang === 'zh' ? 'zh-CN' : nextLang;
      document.documentElement.setAttribute('lang', htmlLang);
    }
  }, []);

  const setActiveDishId = useCallback((id: string) => {
    const target = dishesData.find((d) => d.id === id);
    setActiveDishIdState(id);
    if (target && target.angles.length > 0) {
      const preferred =
        target.id === BotanicalNoirTheme.archive.defaultDishId
          ? Math.min(
              BotanicalNoirTheme.archive.defaultAngleIndex,
              target.angles.length - 1
            )
          : 0;
      setActiveAngleIndex(preferred);
    } else {
      setActiveAngleIndex(0);
    }
  }, []);

  const openIndexDrawer = useCallback(() => {
    setOpenDrawer('index');
  }, []);

  const openRecipeDrawer = useCallback(
    (dishId?: string) => {
      if (dishId && dishId !== activeDishId) {
        setActiveDishId(dishId);
      }
      setOpenDrawer('recipe');
    },
    [activeDishId, setActiveDishId]
  );

  const closeDrawers = useCallback(() => {
    setOpenDrawer('none');
  }, []);

  const scrollToDish = useCallback(
    (dishId: string) => {
      setActiveDishId(dishId);
      if (typeof window === 'undefined' || typeof document === 'undefined') {
        setOpenDrawer('none');
        return;
      }

      const match = findDishSeasonStrip(dishesBySeasonData, dishId);
      if (!match) {
        // Remaining non-strip dishes open directly in RecipeQuickDrawer.
        setOpenDrawer('recipe');
        return;
      }

      setOpenDrawer('none');

      const scrollIntoStrip = (stripEl: HTMLElement) => {
        const rect = stripEl.getBoundingClientRect();
        const scrollable = Math.max(0, rect.height - window.innerHeight);
        const ratio = match.count > 1 ? match.index / (match.count - 1) : 0;
        const targetY = rect.top + window.scrollY + ratio * scrollable;
        window.scrollTo({ top: targetY, behavior: 'smooth' });
        stripEl.focus({ preventScroll: true });
      };

      const existingStrip = document.getElementById(match.stripId);
      if (existingStrip) {
        scrollIntoStrip(existingStrip);
        return;
      }

      // If the target SeasonalChamber is unmounted, scroll to the chamber first
      // and retry briefly once IntersectionObserver mounts the strip.
      const chamber = document.getElementById(`season-${match.season}`);
      if (!chamber) {
        setOpenDrawer('recipe');
        return;
      }

      chamber.scrollIntoView({ behavior: 'smooth', block: 'start' });
      let attempts = 0;
      const maxAttempts = 20;
      const pollForStrip = () => {
        const mountedStrip = document.getElementById(match.stripId);
        if (mountedStrip) {
          scrollIntoStrip(mountedStrip);
          return;
        }
        attempts += 1;
        if (attempts < maxAttempts) {
          window.setTimeout(pollForStrip, 50);
        }
      };
      window.setTimeout(pollForStrip, 60);
    },
    [setActiveDishId]
  );

  // Lock body scroll when a drawer is open & support Escape to close
  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.body.style.overflow = openDrawer === 'none' ? '' : 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && openDrawer !== 'none') {
        setOpenDrawer('none');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = '';
    };
  }, [openDrawer]);

  const activeDish = useMemo(() => {
    return dishesData.find((d) => d.id === activeDishId) ?? dishesData[0];
  }, [activeDishId]);

  const value = useMemo<EditorialStoreValue>(
    () => ({
      dishes: dishesData,
      dishesBySeason: dishesBySeasonData,
      stories: storiesData,
      lang,
      setLang,
      activeDishId,
      setActiveDishId,
      activeDish,
      activeAngleIndex,
      setActiveAngleIndex,
      openDrawer,
      openIndexDrawer,
      openRecipeDrawer,
      closeDrawers,
      servingMultiplier,
      setServingMultiplier,
      indexFilter,
      setIndexFilter,
      indexSearch,
      setIndexSearch,
      scrollToDish,
    }),
    [
      lang,
      setLang,
      activeDishId,
      setActiveDishId,
      activeDish,
      activeAngleIndex,
      openDrawer,
      openIndexDrawer,
      openRecipeDrawer,
      closeDrawers,
      servingMultiplier,
      indexFilter,
      indexSearch,
      scrollToDish,
    ]
  );

  return (
    <EditorialStoreContext.Provider value={value}>
      {children}
    </EditorialStoreContext.Provider>
  );
}

export function useEditorialStore(): EditorialStoreValue {
  const ctx = useContext(EditorialStoreContext);
  if (!ctx) {
    throw new Error(
      'useEditorialStore must be used inside an <EditorialProvider>'
    );
  }
  return ctx;
}
