import { compactMacros, nutrientRows, spokenMacros, unknownNote } from '../nutrients';

const base = { kcal: 296, protein: 31.2, carbs: 33, fat: 3.6 };

describe('nutrientRows', () => {
  it('geeft eiwit, koolhydraten en vet met hun deel van de calorieën', () => {
    expect(nutrientRows(base)).toEqual([
      { key: 'protein', label: 'Eiwit', value: '31,2 g', share: '43%', sub: false, spoken: 'Eiwit 31,2 gram, 43 procent van de calorieën' },
      { key: 'carbs', label: 'Koolhydraten', value: '33,0 g', share: '46%', sub: false, spoken: 'Koolhydraten 33,0 gram, 46 procent van de calorieën' },
      { key: 'fat', label: 'Vet', value: '3,6 g', share: '11%', sub: false, spoken: 'Vet 3,6 gram, 11 procent van de calorieën' },
    ]);
  });

  it('zet suikers onder koolhydraten en verzadigd vet onder vet, in de volgorde van een etiket', () => {
    const rows = nutrientRows({ ...base, sugar: 9.4, satFat: 1, fiber: 4, salt: 0.3 });
    expect(rows.map((r) => r.key)).toEqual(['protein', 'carbs', 'sugar', 'fat', 'satFat', 'fiber', 'salt']);
    expect(rows.filter((r) => r.sub).map((r) => r.label)).toEqual(['waarvan suikers', 'waarvan verzadigd']);
    expect(rows[2]).toEqual({ key: 'sugar', label: 'waarvan suikers', value: '9,4 g', sub: true, spoken: 'Waarvan suikers 9,4 gram' });
    expect(rows[6]).toEqual({ key: 'salt', label: 'Zout', value: '0,3 g', sub: false, spoken: 'Zout 0,3 gram' });
  });

  it('zegt "minstens" bij een waarde die niet van elk ingrediënt bekend is', () => {
    const rows = nutrientRows({ ...base, sugar: 9.4, fiber: 4, incomplete: ['fiber'] });
    expect(rows.find((r) => r.key === 'fiber')).toMatchObject({ value: 'minstens 4,0 g', spoken: 'Vezels minstens 4,0 gram' });
    expect(rows.find((r) => r.key === 'sugar')?.value).toBe('9,4 g');
  });

  it('toont een bekende nul en slaat een onbekende waarde over', () => {
    const rows = nutrientRows({ ...base, fiber: 0 });
    expect(rows.map((r) => r.key)).toEqual(['protein', 'carbs', 'fat', 'fiber']);
    expect(rows[3].value).toBe('0,0 g');
  });

  it("laat het deel van de calorieën weg zonder macro's", () => {
    const rows = nutrientRows({ kcal: 0, protein: 0, carbs: 0, fat: 0 });
    expect(rows.map((r) => r.share)).toEqual([undefined, undefined, undefined]);
    expect(rows[0].spoken).toBe('Eiwit 0,0 gram');
  });
});

describe('unknownNote', () => {
  it('noemt de extra waarden die ontbreken', () => {
    expect(unknownNote(base)).toBe('Niet bekend: suikers, verzadigd vet, vezels, zout');
    expect(unknownNote({ ...base, sugar: 9.4, fiber: 0 })).toBe('Niet bekend: verzadigd vet, zout');
  });

  it('is null als elke extra waarde bekend is, ook als ondergrens', () => {
    expect(unknownNote({ ...base, sugar: 9.4, satFat: 1, fiber: 4, salt: 0.3, incomplete: ['salt'] })).toBeNull();
  });
});

describe('korte regel bij een ingrediënt', () => {
  it('compactMacros rondt af op hele grammen', () => {
    expect(compactMacros(base)).toBe('296 kcal · E 31 g · K 33 g · V 4 g');
  });

  it('spokenMacros schrijft dezelfde regel voluit', () => {
    expect(spokenMacros(base)).toBe('296 kcal, eiwit 31 gram, koolhydraten 33 gram, vet 4 gram');
  });
});
