import { nl } from '@/domain/format';
import { dishTotals, macrosFor } from '@/domain/nutrition';
import type { AmountUnit, Dish, Food, ISODate, Macros, MealEntry, PlannedMeal } from '@/domain/types';
import { timeHM, toISODate } from '@/domain/dates';

export const MIN_GRAMS = 1;
export const MAX_GRAMS = 5000;

/** Getal met een decimaal alleen als het nodig is: 10 → "10", 10,4 → "10,4". */
export function g1(value: number): string {
  return Number.isInteger(value) ? nl(value) : nl(value, 1);
}

/** "82,5 g" of "250 ml". */
export function amountText(amount: number, unit?: AmountUnit): string {
  return `${g1(amount)} ${unit ?? 'g'}`;
}

/** Hetzelfde product in een andere eenheid. Gram is de standaard en staat er niet bij. */
export function withUnit(food: Food, unit: AmountUnit): Food {
  if ((food.unit ?? 'g') === unit) return food;
  const next: Food = { ...food };
  if (unit === 'ml') next.unit = 'ml';
  else delete next.unit;
  return next;
}

const unitOf = (food: Food) => (food.unit === 'ml' ? { unit: 'ml' as const } : {});

/** Stap omhoog: 10 g tot 100 g, daarna 50 g. */
export function stepUp(grams: number): number {
  return grams >= 100 ? 50 : 10;
}

/** Stap omlaag: 10 g tot en met 100 g, daarna 50 g. */
export function stepDown(grams: number): number {
  return grams > 100 ? 50 : 10;
}

export function clampGrams(grams: number): number {
  return Math.min(MAX_GRAMS, Math.max(MIN_GRAMS, Math.round(grams * 10) / 10));
}

/** "148 kcal, 26 g eiwit". */
export function macroLine(m: Macros): string {
  return `${nl(m.kcal)} kcal, ${nl(Math.round(m.protein))} g eiwit`;
}

/** Totaal aan gram van een gerecht. */
export function dishGrams(dish: Dish): number {
  return Math.round(dish.ingredients.reduce((sum, i) => sum + i.grams, 0) * 10) / 10;
}

const when = (e: MealEntry) => `${e.date} ${e.time}`;

/**
 * Producten met het laatst gebruikte bovenaan. Producten die nog nooit in het logboek stonden (zelf ingevoerd
 * of gezocht) volgen daarna, de nieuwste eerst.
 */
export function recentFoods(foods: Food[], entries: MealEntry[]): Food[] {
  const last = new Map<string, string>();
  for (const e of entries) {
    if (!e.foodId) continue;
    const t = when(e);
    if (!last.has(e.foodId) || t > (last.get(e.foodId) as string)) last.set(e.foodId, t);
  }
  const used = foods.filter((f) => last.has(f.id)).sort((a, b) => (last.get(b.id) as string).localeCompare(last.get(a.id) as string));
  const unused = foods.filter((f) => !last.has(f.id)).reverse();
  return [...used, ...unused];
}

/** De hoeveelheid waarmee je dit product het laatst at, anders de portie van het product. */
export function usualGrams(food: Food, entries: MealEntry[]): number {
  let best: MealEntry | null = null;
  for (const e of entries) if (e.foodId === food.id && (!best || when(e) > when(best))) best = e;
  return best ? best.grams : food.portionG;
}

export function foodEntry(food: Food, grams: number, now: Date): Omit<MealEntry, 'id'> {
  return { date: toISODate(now), time: timeHM(now), name: food.name, grams, ...unitOf(food), foodId: food.id, ...macrosFor(food, grams) };
}

/** Een gerecht als regel op een gekozen dag en tijd. */
export function dishEntryAt(dish: Dish, date: ISODate, time: string): Omit<MealEntry, 'id'> {
  return { date, time, name: dish.name, grams: dishGrams(dish), dishId: dish.id, ...dishTotals(dish) };
}

export function dishEntry(dish: Dish, now: Date): Omit<MealEntry, 'id'> {
  return dishEntryAt(dish, toISODate(now), timeHM(now));
}

/** Een portie van een product ingepland voor een dag: zoals foodEntry, zonder tijd. */
export function plannedFood(food: Food, grams: number, date: ISODate): Omit<PlannedMeal, 'id'> {
  return { date, name: food.name, grams, ...unitOf(food), foodId: food.id, ...macrosFor(food, grams) };
}

export function plannedDish(dish: Dish, date: ISODate): Omit<PlannedMeal, 'id'> {
  return { date, name: dish.name, grams: dishGrams(dish), dishId: dish.id, ...dishTotals(dish) };
}

export function matches(text: string, query: string): boolean {
  return text.toLowerCase().includes(query.trim().toLowerCase());
}
