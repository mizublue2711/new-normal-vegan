'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import rawDishes from '@/data/dishes.json';
import rawStories from '@/data/stories.sample.json';
import { BotanicalNoirTheme } from '@/theme/botanical-noir.tokens';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}
import type {
  ActiveDrawer,
  BotanicalNoirDailyStory,
  BotanicalNoirDish,
  DishCategoryFilter,
  Locale,
  ServingMultiplier,
} from '@/types/editorial';

const dishesData = rawDishes as BotanicalNoirDish[];
const storiesData = rawStories as BotanicalNoirDailyStory[];

interface EditorialStoreValue {
  dishes: BotanicalNoirDish[];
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
      document.documentElement.setAttribute('lang', nextLang);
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
      setOpenDrawer('none');
      if (typeof window === 'undefined' || typeof document === 'undefined') {
        return;
      }

      const dishIndex = dishesData.findIndex((d) => d.id === dishId);
      const trigger = ScrollTrigger.getById('dish-corridor-pin');

      if (trigger && dishIndex !== -1 && dishesData.length > 1) {
        const ratio = dishIndex / (dishesData.length - 1);
        const targetY = trigger.start + ratio * (trigger.end - trigger.start);
        window.scrollTo({ top: targetY, behavior: 'smooth' });
        return;
      }

      const corridor = document.getElementById('dish-corridor');
      if (corridor) {
        corridor.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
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
