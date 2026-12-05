import { sumMacros } from '@/domain/nutrition';
import type { Dish, Food, ISODate, Macros, MealEntry, MealGroup } from '@/domain/types';

export { dishEntryAt } from './food';

/** Een regel van de daglijst: een losse regel, of een benoemde groep van minstens twee regels. */
export type DayItem =
  | { kind: 'entry'; entry: MealEntry }
  | { kind: 'group'; group: MealGroup; entries: MealEntry[]; time: string; total: Macros };

const byTime = (a: MealEntry, b: MealEntry) => a.time.localeCompare(b.time);

/** De regels van één dag, op tijd. Regels van dezelfde groep staan samen op de plek van de vroegste. */
export function dayItems(entries: MealEntry[], groups: MealGroup[], date: ISODate): DayItem[] {
  const known = new Map(groups.map((g) => [g.id, g]));
  const sorted = entries.filter((e) => e.date === date).sort(byTime);
  const members = new Map<string, MealEntry[]>();
  for (const e of sorted) {
    if (e.groupId && known.has(e.groupId)) members.set(e.groupId, [...(members.get(e.groupId) ?? []), e]);
  }
  const items: DayItem[] = [];
  const done = new Set<string>();
  for (const e of sorted) {
    const list = e.groupId ? members.get(e.groupId) : undefined;
    if (!e.groupId || !list || list.length < 2) {
      items.push({ kind: 'entry', entry: e });
    } else if (!done.has(e.groupId)) {
      done.add(e.groupId);
      items.push({ kind: 'group', group: known.get(e.groupId) as MealGroup, entries: list, time: list[0].time, total: sumMacros(list) });
    }
  }
  return items;
}

const per100 = (value: number, grams: number) => (value / grams) * 100;

/** Het product achter een regel. Zonder bekend product ontstaat er een nieuw uit de waarden van de regel. */
export function entryFood(entry: MealEntry, foods: Food[], makeId: () => string): Food {
  const known = entry.foodId ? foods.find((f) => f.id === entry.foodId) : undefined;
  if (known && (known.unit ?? 'g') === (entry.unit ?? 'g')) return known;
  const food: Food = {
    id: makeId(),
    name: entry.name,
    kcal100: per100(entry.kcal, entry.grams),
    protein100: per100(entry.protein, entry.grams),
    carbs100: per100(entry.carbs, entry.grams),
    fat100: per100(entry.fat, entry.grams),
    portionG: entry.grams,
    source: 'eigen',
  };
  if (entry.unit) food.unit = entry.unit;
  if (entry.sugar !== undefined) food.sugar100 = per100(entry.sugar, entry.grams);
  if (entry.satFat !== undefined) food.satFat100 = per100(entry.satFat, entry.grams);
  if (entry.fiber !== undefined) food.fiber100 = per100(entry.fiber, entry.grams);
  if (entry.salt !== undefined) food.salt100 = per100(entry.salt, entry.grams);
  return food;
}

/** Een gerecht uit losse regels, de ingrediënten op tijd van de regel. Met `existing` blijven id en favoriet behouden. */
export function dishFromEntries(name: string, entries: MealEntry[], foods: Food[], makeId: () => string, existing?: Dish): Dish {
  const ingredients = [...entries].sort(byTime).map((e) => ({ food: entryFood(e, foods, makeId), grams: e.grams }));
  return { id: existing ? existing.id : makeId(), name: name.trim(), favorite: existing ? existing.favorite : false, ingredients };
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export function findDishByName(dishes: Dish[], name: string): Dish | undefined {
  return dishes.find((d) => same(d.name, name));
}
