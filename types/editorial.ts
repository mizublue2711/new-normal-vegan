export type Locale = 'en' | 'vi' | 'zh';

export type SeasonKey = 'spring' | 'summer' | 'autumn' | 'winter';

export type DishCategory = 'bowls' | 'noodles' | 'platters' | 'sweets';

export type DishCategoryFilter = 'all' | DishCategory;

export type PlatingType = 'overhead' | 'low_angle';

export type AngleType = 'overhead' | 'angle_45' | 'macro' | 'live_shot';

export type ServingMultiplier = 1 | 2 | 4;

export type ActiveDrawer = 'none' | 'index' | 'recipe';

export interface LocalizedString {
  en: string;
  vi: string;
  zh: string;
}

export interface DishTelemetry {
  kcal: number;
  prepMinutes: number;
  cookMinutes: number;
  tempCelsius?: number;
  tags?: string[];
}

export interface DishAngle {
  angleIndex: number;
  type: AngleType;
  posterUrl: string;
  videoWebmUrl?: string;
  videoMp4Url?: string;
  fileCode?: string;
}

export interface DishIngredient {
  name: LocalizedString;
  baseQty: number;
  unit: string;
}

export interface BotanicalNoirDish {
  id: string;
  slug: string;
  orderIndex: number;
  capturedDate: string;
  season?: SeasonKey;
  category: DishCategory;
  platingType: PlatingType;
  instagramUrl?: string;
  title: LocalizedString;
  italicKeyword?: LocalizedString;
  telemetry: DishTelemetry;
  angles: DishAngle[];
  culinaryNote: LocalizedString;
  ingredients: DishIngredient[];
  steps: LocalizedString[];
}

export interface DailyStoryBlocks {
  context: LocalizedString;
  ingredientFocus: LocalizedString;
  dailyPractice: LocalizedString;
}

export interface DailyStoryMedia {
  posterUrl: string;
  alt: LocalizedString;
  videoWebmUrl?: string;
  videoMp4Url?: string;
  isLiveShot?: boolean;
}

export interface BotanicalNoirDailyStory {
  id: string;
  publishedDate: string;
  readMinutes: number;
  tags?: string[];
  title: LocalizedString;
  blocks: DailyStoryBlocks;
  media: DailyStoryMedia;
}

/**
 * Helper to split a localized title around its italic emotional keyword
 * without injecting unsafe HTML strings.
 */
export function splitTitleByKeyword(
  title: string,
  keyword?: string
): { before: string; italic: string; after: string } {
  if (!keyword) {
    return { before: title, italic: '', after: '' };
  }
  const index = title.toLowerCase().indexOf(keyword.toLowerCase());
  if (index === -1) {
    return { before: title, italic: '', after: '' };
  }
  return {
    before: title.slice(0, index),
    italic: title.slice(index, index + keyword.length),
    after: title.slice(index + keyword.length),
  };
}
