import { splitFromGrams } from './macros';
import type { DetailKey, Dish, Food, Macros } from './types';

const round1 = (n: number) => Math.round(n * 10) / 10;

/** De extra voedingswaarden, in de volgorde van een etiket, met het veld per 100 g of ml van een product. */
export const DETAIL_KEYS: readonly DetailKey[] = ['sugar', 'satFat', 'fiber', 'salt'];
const PER_100 = { sugar: 'sugar100', satFat: 'satFat100', fiber: 'fiber100', salt: 'salt100' } as const;

/**
 * Macro's voor een hoeveelheid: kcal als geheel getal, de rest op 1 decimaal. Een extra waarde komt alleen mee als het
 * product haar kent.
 */
export function macrosFor(food: Food, grams: number): Macros {
  const f = grams / 100;
  const m: Macros = {
    kcal: Math.round(food.kcal100 * f),
    protein: round1(food.protein100 * f),
    carbs: round1(food.carbs100 * f),
    fat: round1(food.fat100 * f),
  };
  for (const key of DETAIL_KEYS) {
    const per100 = food[PER_100[key]];
    if (per100 !== undefined) m[key] = round1(per100 * f);
  }
  return m;
}

export function sumMacros(list: Macros[]): Macros {
  const t = list.reduce(
    (a, m) => ({ kcal: a.kcal + m.kcal, protein: a.protein + m.protein, carbs: a.carbs + m.carbs, fat: a.fat + m.fat }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  );
  const total: Macros = { kcal: Math.round(t.kcal), protein: round1(t.protein), carbs: round1(t.carbs), fat: round1(t.fat) };
  // Een extra waarde telt op over de onderdelen die haar kennen. Kent niet elk onderdeel haar, dan is de som een ondergrens.
  const incomplete: DetailKey[] = [];
  for (const key of DETAIL_KEYS) {
    const known = list.filter((m) => m[key] !== undefined);
    if (known.length === 0) continue;
    total[key] = round1(known.reduce((a, m) => a + (m[key] ?? 0), 0));
    if (known.length < list.length || list.some((m) => m.incomplete?.includes(key))) incomplete.push(key);
  }
  if (incomplete.length > 0) total.incomplete = incomplete;
  return total;
}

/**
 * Het deel van de energie uit eiwit, koolhydraten en vet, in hele procenten: 4 kcal per gram eiwit en koolhydraten,
 * 9 per gram vet. Null als er geen macro's zijn.
 */
export function energyShares(m: Macros): { protein: number; carbs: number; fat: number } | null {
  const split = m.protein + m.carbs + m.fat > 0 ? splitFromGrams({ proteinG: m.protein, carbsG: m.carbs, fatG: m.fat }) : null;
  return split && { protein: split.proteinPct, carbs: split.carbsPct, fat: split.fatPct };
}

export function dishTotals(dish: Dish): Macros {
  return sumMacros(dish.ingredients.map((i) => macrosFor(i.food, i.grams)));
}
