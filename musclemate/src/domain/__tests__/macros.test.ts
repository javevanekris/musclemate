import { goalSplit, gramsFromSplit, splitFromGrams, splitText, stepPercent } from '../macros';

describe('gramsFromSplit', () => {
  it('rekent met 4 kcal per gram eiwit en koolhydraten en 9 per gram vet', () => {
    expect(gramsFromSplit(2400, { proteinPct: 30, carbsPct: 40, fatPct: 30 })).toEqual({ proteinG: 180, carbsG: 240, fatG: 80 });
  });

  it('geeft hele grammen', () => {
    expect(gramsFromSplit(2350, { proteinPct: 30, carbsPct: 50, fatPct: 20 })).toEqual({ proteinG: 176, carbsG: 294, fatG: 52 });
  });

  it('nul procent is nul gram', () => {
    expect(gramsFromSplit(2000, { proteinPct: 0, carbsPct: 100, fatPct: 0 })).toEqual({ proteinG: 0, carbsG: 500, fatG: 0 });
  });
});

describe('splitFromGrams', () => {
  it('de standaarddoelen (160, 260 en 75 g) geven 27/44/29', () => {
    expect(splitFromGrams({ proteinG: 160, carbsG: 260, fatG: 75 })).toEqual({ proteinPct: 27, carbsPct: 44, fatPct: 29 });
  });

  it('telt altijd op tot 100, ook als gewoon afronden 99 of 101 zou geven', () => {
    // Elk deel is een derde: afronden geeft 33 + 33 + 33.
    const third = splitFromGrams({ proteinG: 75, carbsG: 75, fatG: 100 / 3 });
    expect(third.proteinPct + third.carbsPct + third.fatPct).toBe(100);
    // 16,7 + 16,7 + 66,7: afronden geeft 17 + 17 + 67.
    const sixth = splitFromGrams({ proteinG: 50, carbsG: 50, fatG: 88.9 });
    expect(sixth.proteinPct + sixth.carbsPct + sixth.fatPct).toBe(100);
  });

  it('geeft het restje aan het deel met de grootste rest', () => {
    // 640, 1040 en 675 kcal van 2355: 27,18, 44,16 en 28,66.
    expect(splitFromGrams({ proteinG: 160, carbsG: 260, fatG: 75 }).fatPct).toBe(29);
  });

  it('terug naar grammen geeft de verdeling van een voorkeuze weer', () => {
    const grams = gramsFromSplit(2400, { proteinPct: 40, carbsPct: 35, fatPct: 25 });
    expect(splitFromGrams(grams)).toEqual({ proteinPct: 40, carbsPct: 35, fatPct: 25 });
  });

  it('zonder grammen is het 30/40/30', () => {
    expect(splitFromGrams({ proteinG: 0, carbsG: 0, fatG: 0 })).toEqual({ proteinPct: 30, carbsPct: 40, fatPct: 30 });
  });
});

describe('goalSplit en splitText', () => {
  it('geven de verdeling van de doelen uit de instellingen als "27 / 44 / 29"', () => {
    expect(splitText(goalSplit({ goalProteinG: 160, goalCarbsG: 260, goalFatG: 75 }))).toBe('27 / 44 / 29');
  });
});

describe('stepPercent', () => {
  it('stapt met 5 en landt op een veelvoud van 5', () => {
    expect(stepPercent(30, 1)).toBe(35);
    expect(stepPercent(30, -1)).toBe(25);
    expect(stepPercent(27, 1)).toBe(30);
    expect(stepPercent(27, -1)).toBe(25);
  });

  it('blijft tussen 0 en 100', () => {
    expect(stepPercent(0, -1)).toBe(0);
    expect(stepPercent(100, 1)).toBe(100);
    expect(stepPercent(98, 1)).toBe(100);
  });
});
