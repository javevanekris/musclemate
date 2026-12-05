import { dishTotals, macrosFor } from '@/domain/nutrition';
import type { Dish, Food, MealEntry, MealGroup } from '@/domain/types';
import { dayItems, dishEntryAt, dishFromEntries, entryFood, findDishByName } from '../meals';

const brood: Food = { id: 'f-brood', name: 'Brood', kcal100: 250, protein100: 9, carbs100: 45, fat100: 3, portionG: 35, source: 'eigen' };
const broodRegel: MealEntry = { id: 'e1', date: '2026-12-05', time: '08:10', name: 'Brood', grams: 70, foodId: 'f-brood', kcal: 175, protein: 6.3, carbs: 31.5, fat: 2.1 };
const kaasRegel: MealEntry = { id: 'e2', date: '2026-12-05', time: '08:05', name: 'Kaas', grams: 30, kcal: 110, protein: 7.5, carbs: 0, fat: 9 };
const losRegel: MealEntry = { id: 'e3', date: '2026-12-05', time: '08:07', name: 'Appel', grams: 100, kcal: 52, protein: 0.3, carbs: 14, fat: 0.2 };
const groep: MealGroup = { id: 'g1', date: '2026-12-05', name: 'Ontbijt' };

let n = 0;
const id = () => `nieuw-${++n}`;

describe('dayItems', () => {
  it('groepeert op de vroegste tijd', () => {
    const items = dayItems(
      [{ ...broodRegel, groupId: 'g1' }, { ...kaasRegel, groupId: 'g1' }, losRegel],
      [groep],
      '2026-12-05',
    );
    expect(items.map((i) => i.kind)).toEqual(['group', 'entry']);
    const first = items[0];
    if (first.kind !== 'group') throw new Error('groep verwacht');
    expect(first.time).toBe('08:05');
    expect(first.entries.map((e) => e.id)).toEqual(['e2', 'e1']);
    expect(first.total.kcal).toBe(285);
  });

  it('toont een groep van één en een onbekende groep los', () => {
    const items = dayItems(
      [{ ...broodRegel, groupId: 'g1' }, { ...kaasRegel, groupId: 'weg' }],
      [groep],
      '2026-12-05',
    );
    expect(items.map((i) => i.kind)).toEqual(['entry', 'entry']);
    expect(items.map((i) => (i.kind === 'entry' ? i.entry.id : ''))).toEqual(['e2', 'e1']);
  });

  it('laat regels van andere dagen weg', () => {
    expect(dayItems([{ ...losRegel, date: '2026-12-04' }], [], '2026-12-05')).toEqual([]);
  });
});

describe('entryFood', () => {
  it('zonder bekend product komt een product uit de regel', () => {
    const food = entryFood(kaasRegel, [], id);
    expect(macrosFor(food, 30)).toMatchObject({ kcal: 110, protein: 7.5, carbs: 0, fat: 9 });
    expect(food).toMatchObject({ name: 'Kaas', portionG: 30, source: 'eigen' });
    expect(food.id).toMatch(/^nieuw-/);
  });

  it('met bekend product wordt dat product gebruikt', () => {
    expect(entryFood(broodRegel, [brood], id)).toBe(brood);
  });

  it('met een product in een andere eenheid komt het product uit de regel', () => {
    const food = entryFood(broodRegel, [{ ...brood, unit: 'ml' }], id);
    expect(food.unit).toBeUndefined();
    expect(food.id).toMatch(/^nieuw-/);
    expect(macrosFor(food, 70)).toMatchObject({ kcal: 175 });
  });

  it('met een ml-regel en een g-product komt het product uit de regel', () => {
    const food = entryFood({ ...broodRegel, unit: 'ml' }, [brood], id);
    expect(food.unit).toBe('ml');
    expect(food.id).toMatch(/^nieuw-/);
  });
});

describe('dishFromEntries', () => {
  it('houdt de totalen', () => {
    const dish = dishFromEntries('Tosti', [broodRegel, kaasRegel], [brood], id);
    expect(dishTotals(dish)).toEqual({ kcal: 285, protein: 13.8, carbs: 31.5, fat: 11.1 });
    expect(dish.ingredients[0].food.name).toBe('Kaas');
    expect(dish.favorite).toBe(false);
  });

  it('met bestaand gerecht houdt id en favoriet', () => {
    const existing: Dish = { id: 'd1', name: 'Tosti', favorite: true, ingredients: [] };
    const dish = dishFromEntries(' Tosti ', [broodRegel], [brood], id, existing);
    expect(dish).toMatchObject({ id: 'd1', favorite: true, name: 'Tosti' });
  });
});

describe('dishEntryAt', () => {
  it('maakt een regel met de gegeven datum en tijd', () => {
    const dish = dishFromEntries('Tosti', [broodRegel, kaasRegel], [brood], id);
    expect(dishEntryAt(dish, '2026-12-06', '12:30')).toMatchObject({ date: '2026-12-06', time: '12:30', name: 'Tosti', grams: 100, dishId: dish.id, kcal: 285 });
  });
});

describe('findDishByName', () => {
  it('vindt " tosti " bij "Tosti"', () => {
    const dish: Dish = { id: 'd1', name: 'Tosti', favorite: false, ingredients: [] };
    expect(findDishByName([dish], ' tosti ')).toBe(dish);
    expect(findDishByName([dish], 'soep')).toBeUndefined();
  });
});
