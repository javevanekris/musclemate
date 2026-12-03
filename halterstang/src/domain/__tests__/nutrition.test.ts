import { dishTotals, macrosFor, sumMacros } from '../nutrition';

const kwark = { id: 'k', name: 'Magere kwark', kcal100: 59, protein100: 10.4, carbs100: 3.6, fat100: 0.3, portionG: 250, source: 'eigen' as const };

describe('nutrition', () => {
  it('macrosFor', () => {
    expect(macrosFor(kwark, 250)).toEqual({ kcal: 148, protein: 26, carbs: 9, fat: 0.8 });
  });
  it('sumMacros', () => {
    expect(sumMacros([])).toEqual({ kcal: 0, protein: 0, carbs: 0, fat: 0 });
    expect(sumMacros([{ kcal: 100, protein: 0.1, carbs: 0.2, fat: 0.3 }, { kcal: 50, protein: 0.2, carbs: 0.1, fat: 0 }]))
      .toEqual({ kcal: 150, protein: 0.3, carbs: 0.3, fat: 0.3 });
  });
  it('dishTotals', () => {
    const dish = { id: 'd', name: 'Ontbijt', favorite: false, ingredients: [{ food: kwark, grams: 250 }, { food: kwark, grams: 100 }] };
    expect(dishTotals(dish)).toEqual({ kcal: 207, protein: 36.4, carbs: 12.6, fat: 1.1 });
  });
});
