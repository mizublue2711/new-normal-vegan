import type { BotanicalNoirDish, SeasonKey } from '@/types/editorial';

export const SEASON_ORDER: SeasonKey[] = [
  'spring',
  'summer',
  'autumn',
  'winter',
];

export const SEASON_STRIP_IDS: Record<SeasonKey, string> = {
  spring: 'season-spring-strip',
  summer: 'season-summer-strip',
  autumn: 'season-autumn-strip',
  winter: 'season-winter-strip',
};

/**
 * Resolves a dish's season from an explicit `dish.season` override if present,
 * otherwise from the month (1..12) of `dish.capturedDate` (`YYYY-MM-DD`):
 * - Spring (`spring`): 03, 04, 05
 * - Summer (`summer`): 06, 07, 08
 * - Autumn (`autumn`): 09, 10, 11
 * - Winter (`winter`): 12, 01, 02
 */
export function resolveDishSeason(dish: BotanicalNoirDish): SeasonKey {
  if (dish.season) {
    return dish.season;
  }

  const month = Number.parseInt(dish.capturedDate?.slice(5, 7) ?? '', 10);
  if (month === 3 || month === 4 || month === 5) return 'spring';
  if (month === 6 || month === 7 || month === 8) return 'summer';
  if (month === 9 || month === 10 || month === 11) return 'autumn';
  return 'winter';
}

/**
 * Dishes explicitly excluded from the 4 seasonal strips (kept in data/dishes.json for archive integrity).
 * - 120: Soba Noodles & Lotus Root (spring)
 * - 059: Leafy Green & Tofu Broth Soup (spring -> replaced by Vietnamese Botanical Phở)
 * - 102: Red-Broth Char Siu Noodle Soup (summer)
 * - 032: Spicy Mushroom Udon Stir-Fry (summer)
 * - 067: Steamed Edamame Pods (autumn)
 */
export const EXCLUDED_STRIP_DISH_IDS: ReadonlySet<string> = new Set([
  '120',
  '059',
  '102',
  '032',
  '067',
]);

/** Simple deterministic hash (FNV-1a 32-bit) for stable SSR/client seeded selection. */
function hashSeed(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** mulberry32 PRNG returning deterministic floats in [0, 1). */
function createSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Groups dishes into 4 independent seasonal buckets without duplication.
 * 1. Sorts each season's natural pool by angle count desc, capturedDate desc, orderIndex asc.
 * 2. Preserves the initial curated window (top `limitPerSeason` slots) while removing any ID
 *    in `EXCLUDED_STRIP_DISH_IDS`.
 * 3. Fills freed slots using seeded deterministic random selection from the remaining
 *    eligible dishes in the exact same season (zero duplicates across strips).
 */
export function groupDishesBySeason(
  dishes: BotanicalNoirDish[],
  limitPerSeason = 15
): Record<SeasonKey, BotanicalNoirDish[]> {
  const buckets: Record<SeasonKey, BotanicalNoirDish[]> = {
    spring: [],
    summer: [],
    autumn: [],
    winter: [],
  };

  for (const dish of dishes) {
    const season = resolveDishSeason(dish);
    buckets[season].push(dish);
  }

  const compareDishes = (a: BotanicalNoirDish, b: BotanicalNoirDish) => {
    const angleDiff = b.angles.length - a.angles.length;
    if (angleDiff !== 0) return angleDiff;

    const dateDiff = b.capturedDate.localeCompare(a.capturedDate);
    if (dateDiff !== 0) return dateDiff;

    return a.orderIndex - b.orderIndex;
  };

  const selectForSeason = (season: SeasonKey): BotanicalNoirDish[] => {
    const sorted = [...buckets[season]].sort(compareDishes);
    const initialWindow = sorted.slice(0, limitPerSeason);
    const overflowPool = sorted
      .slice(limitPerSeason)
      .filter((d) => !EXCLUDED_STRIP_DISH_IDS.has(d.id));

    const kept = initialWindow.filter((d) => !EXCLUDED_STRIP_DISH_IDS.has(d.id));
    const needed = Math.max(0, Math.min(limitPerSeason, sorted.filter((d) => !EXCLUDED_STRIP_DISH_IDS.has(d.id)).length) - kept.length);

    if (needed === 0 || overflowPool.length === 0) {
      return kept;
    }

    // Seeded Fisher-Yates shuffle on overflow pool for deterministic random replacement
    const rng = createSeededRng(hashSeed(`nnv-season-strip-${season}-v2`));
    const shuffled = [...overflowPool];
    for (let i = shuffled.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = shuffled[i];
      shuffled[i] = shuffled[j];
      shuffled[j] = tmp;
    }

    const replacements = shuffled.slice(0, needed);
    return [...kept, ...replacements];
  };

  return {
    spring: selectForSeason('spring'),
    summer: selectForSeason('summer'),
    autumn: selectForSeason('autumn'),
    winter: selectForSeason('winter'),
  };
}

export interface DishSeasonStripMatch {
  season: SeasonKey;
  stripId: string;
  index: number;
  count: number;
}

/**
 * Finds which seasonal strip currently contains `dishId`, if any.
 */
export function findDishSeasonStrip(
  dishesBySeason: Record<SeasonKey, BotanicalNoirDish[]>,
  dishId: string
): DishSeasonStripMatch | null {
  for (const season of SEASON_ORDER) {
    const list = dishesBySeason[season];
    const index = list.findIndex((dish) => dish.id === dishId);
    if (index !== -1) {
      return {
        season,
        stripId: SEASON_STRIP_IDS[season],
        index,
        count: list.length,
      };
    }
  }
  return null;
}
