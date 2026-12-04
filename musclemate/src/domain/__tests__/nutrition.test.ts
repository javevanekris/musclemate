import { dishTotals, energyShares, macrosFor, sumMacros } from '../nutrition';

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

describe('uitgebreide voedingswaarden', () => {
  it('macrosFor neemt een extra waarde alleen mee als het product haar kent', () => {
    expect(macrosFor({ ...kwark, sugar100: 3.6, salt100: 0 }, 250)).toEqual({ kcal: 148, protein: 26, carbs: 9, fat: 0.8, sugar: 9, salt: 0 });
  });

  it('sumMacros telt een extra waarde op en meldt welke niet van elk onderdeel bekend is', () => {
    const a = { kcal: 100, protein: 1, carbs: 2, fat: 3, sugar: 1.5, fiber: 2 };
    const b = { kcal: 50, protein: 1, carbs: 1, fat: 1, sugar: 0.5 };
    expect(sumMacros([a, a])).toEqual({ kcal: 200, protein: 2, carbs: 4, fat: 6, sugar: 3, fiber: 4 });
    expect(sumMacros([a, b])).toEqual({ kcal: 150, protein: 2, carbs: 3, fat: 4, sugar: 2, fiber: 2, incomplete: ['fiber'] });
  });

  it('sumMacros laat een waarde weg die geen enkel onderdeel kent', () => {
    const total = sumMacros([{ kcal: 100, protein: 1, carbs: 2, fat: 3 }, { kcal: 50, protein: 1, carbs: 1, fat: 1 }]);
    expect(total).toEqual({ kcal: 150, protein: 2, carbs: 3, fat: 4 });
  });

  it('sumMacros geeft door dat een onderdeel zelf al een ondergrens was', () => {
    const part = { kcal: 100, protein: 1, carbs: 2, fat: 3, salt: 0.4, incomplete: ['salt' as const] };
    const whole = { kcal: 10, protein: 0, carbs: 0, fat: 0, salt: 0.1 };
    expect(sumMacros([part, whole])).toMatchObject({ salt: 0.5, incomplete: ['salt'] });
  });

  it('dishTotals telt de extra waarden van de ingrediënten op', () => {
    const oats = { ...kwark, id: 'h', sugar100: 1, fiber100: 10 };
    const dish = { id: 'd', name: 'Ontbijt', favorite: false, ingredients: [{ food: { ...kwark, sugar100: 3.6 }, grams: 250 }, { food: oats, grams: 40 }] };
    expect(dishTotals(dish)).toMatchObject({ sugar: 9.4, fiber: 4, incomplete: ['fiber'] });
  });

  it('energyShares verdeelt de calorieën in hele procenten die samen 100 zijn', () => {
    expect(energyShares({ kcal: 296, protein: 31.2, carbs: 33, fat: 3.6 })).toEqual({ protein: 43, carbs: 46, fat: 11 });
    expect(energyShares({ kcal: 49, protein: 8.6, carbs: 3, fat: 0.2 })).toEqual({ protein: 71, carbs: 25, fat: 4 });
    expect(energyShares({ kcal: 0, protein: 0, carbs: 0, fat: 0 })).toBeNull();
  });
});
