import type { Dish, Food, Macros } from './types';

const round1 = (n: number) => Math.round(n * 10) / 10;

/** Macro's voor een hoeveelheid: kcal als geheel getal, de rest op 1 decimaal. */
export function macrosFor(food: Food, grams: number): Macros {
  const f = grams / 100;
  return {
    kcal: Math.round(food.kcal100 * f),
    protein: round1(food.protein100 * f),
    carbs: round1(food.carbs100 * f),
    fat: round1(food.fat100 * f),
  };
}

export function sumMacros(list: Macros[]): Macros {
  const t = list.reduce(
    (a, m) => ({ kcal: a.kcal + m.kcal, protein: a.protein + m.protein, carbs: a.carbs + m.carbs, fat: a.fat + m.fat }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  );
  return { kcal: Math.round(t.kcal), protein: round1(t.protein), carbs: round1(t.carbs), fat: round1(t.fat) };
}

export function dishTotals(dish: Dish): Macros {
  return sumMacros(dish.ingredients.map((i) => macrosFor(i.food, i.grams)));
}
