import {
  barPosition, bmiClass, compositionRows, fatClass, idealWeightKg, obesity, segmentFatNorms, segmentMuscleNorms, weightControl,
} from '../standards';

// Bedachte waarden: een man van 180 cm. Ideaal gewicht 22 x 1,8² = 71,28 kg.
const H = 180;
const IDEAL = 71.28;

describe('idealWeightKg', () => {
  it('is BMI 22 voor een man en 21,5 voor een vrouw', () => {
    expect(idealWeightKg(H, 'm')).toBeCloseTo(IDEAL, 5);
    expect(idealWeightKg(170, 'v')).toBeCloseTo(21.5 * 1.7 * 1.7, 5);
  });
});

describe('compositionRows', () => {
  const rows = compositionRows(
    { gewicht: 85, vet: 12, bot: 4.5, eiwit: 10, water: 43, spier: 62, skeletspier: 30 },
    H,
    'm',
  );
  const row = (key: string) => rows.find((r) => r.key === key);

  it('geeft per waarde het standaardbereik bij de lengte', () => {
    expect(rows.map((r) => r.key)).toEqual(['gewicht', 'vet', 'bot', 'eiwit', 'water', 'spier', 'skeletspier']);
    expect(row('gewicht')).toMatchObject({ label: 'Gewicht', kg: 85 });
    expect(row('gewicht')?.lowKg).toBeCloseTo(0.85 * IDEAL, 5);
    expect(row('gewicht')?.highKg).toBeCloseTo(1.15 * IDEAL, 5);
    // Vet: 15% van het ideale gewicht is de standaard, het bereik loopt van 80 tot 160% daarvan.
    expect(row('vet')?.lowKg).toBeCloseTo(0.12 * IDEAL, 5);
    expect(row('vet')?.highKg).toBeCloseTo(0.24 * IDEAL, 5);
    expect(row('skeletspier')?.lowKg).toBeCloseTo(0.432 * IDEAL, 5);
    expect(row('skeletspier')?.highKg).toBeCloseTo(0.528 * IDEAL, 5);
  });

  it('noemt boven het bereik "hoog" bij gewicht, vet en eiwit en "uitstekend" bij bot, water en spier', () => {
    expect(row('gewicht')?.level).toBe('hoog');
    expect(row('vet')?.level).toBe('standaard');
    expect(row('bot')?.level).toBe('uitstekend');
    expect(row('eiwit')?.level).toBe('laag');
    expect(row('water')?.level).toBe('standaard');
    expect(row('spier')?.level).toBe('uitstekend');
    expect(row('skeletspier')?.level).toBe('laag');
    const high = compositionRows({ vet: 20, eiwit: 14 }, H, 'm');
    expect(high.map((r) => r.level)).toEqual(['hoog', 'hoog']);
  });

  it('de grenzen zelf horen bij standaard', () => {
    const edge = compositionRows({ gewicht: 0.85 * IDEAL }, H, 'm');
    expect(edge[0].level).toBe('standaard');
  });

  it('slaat over wat de meting niet heeft', () => {
    expect(compositionRows({ gewicht: 85 }, H, 'm').map((r) => r.key)).toEqual(['gewicht']);
    expect(compositionRows({}, H, 'm')).toEqual([]);
  });

  it('kent voor een vrouw alleen gewicht en vet, omdat de rest niet tegen een rapport is nagekeken', () => {
    const v = compositionRows({ gewicht: 60, vet: 14, bot: 3, water: 33, spier: 42, skeletspier: 24 }, 170, 'v');
    const ideal = 21.5 * 1.7 * 1.7;
    expect(v.map((r) => r.key)).toEqual(['gewicht', 'vet']);
    expect(v[1].lowKg).toBeCloseTo(0.23 * 0.8 * ideal, 5);
    expect(v[1].highKg).toBeCloseTo(0.23 * 1.6 * ideal, 5);
  });

  it('geeft niets bij een lengte die niet kan', () => {
    expect(compositionRows({ gewicht: 85 }, 0, 'm')).toEqual([]);
    expect(compositionRows({ gewicht: 85 }, Number.NaN, 'm')).toEqual([]);
  });
});

describe('barPosition', () => {
  it('zet het standaardbereik in het middelste derde van de balk', () => {
    expect(barPosition(60, 60, 80)).toBeCloseTo(1 / 3, 5);
    expect(barPosition(80, 60, 80)).toBeCloseTo(2 / 3, 5);
    expect(barPosition(70, 60, 80)).toBeCloseTo(0.5, 5);
  });

  it('blijft op de balk, hoe ver de waarde er ook buiten ligt', () => {
    expect(barPosition(10, 60, 80)).toBe(0);
    expect(barPosition(500, 60, 80)).toBe(1);
    expect(barPosition(70, 80, 80)).toBe(0.5);
  });
});

describe('weightControl', () => {
  it('telt het teveel aan vet af en laat spier staan als die boven de standaard zit', () => {
    const c = weightControl({ weightKg: 85, fatKg: 15, skeletalKg: 36 }, H, 'm');
    expect(c?.fatKg).toBeCloseTo(0.15 * IDEAL - 15, 5);
    expect(c?.muscleKg).toBe(0);
    expect(c?.weightKg).toBeCloseTo(0.15 * IDEAL - 15, 5);
    expect(c?.targetKg).toBeCloseTo(85 + 0.15 * IDEAL - 15, 5);
  });

  it('telt spier erbij tot de standaard als die eronder zit', () => {
    const c = weightControl({ weightKg: 70, fatKg: 9, skeletalKg: 30 }, H, 'm');
    expect(c?.fatKg).toBeCloseTo(0.15 * IDEAL - 9, 5);
    expect(c?.muscleKg).toBeCloseTo(0.48 * IDEAL - 30, 5);
    expect(c?.targetKg).toBeCloseTo(70 + (0.15 * IDEAL - 9) + (0.48 * IDEAL - 30), 5);
  });

  it('is er niet zonder vet of skeletspier, en niet voor een vrouw', () => {
    expect(weightControl({ weightKg: 85, fatKg: undefined, skeletalKg: 36 }, H, 'm')).toBeNull();
    expect(weightControl({ weightKg: 85, fatKg: 15, skeletalKg: undefined }, H, 'm')).toBeNull();
    expect(weightControl({ weightKg: 60, fatKg: 14, skeletalKg: 24 }, 170, 'v')).toBeNull();
  });
});

describe('klassen', () => {
  it('bmiClass', () => {
    expect(bmiClass(18.4)).toBe('Dun');
    expect(bmiClass(18.5)).toBe('Standaard');
    expect(bmiClass(24.9)).toBe('Standaard');
    expect(bmiClass(25)).toBe('Overgewicht');
    expect(bmiClass(29.9)).toBe('Overgewicht');
    expect(bmiClass(30)).toBe('Ernstig overgewicht');
  });

  it('fatClass ligt voor een vrouw acht procentpunt hoger', () => {
    expect(fatClass(9.9, 'm')).toBe('Dun');
    expect(fatClass(10, 'm')).toBe('Standaard');
    expect(fatClass(20, 'm')).toBe('Standaard');
    expect(fatClass(20.1, 'm')).toBe('Overgewicht');
    expect(fatClass(25.1, 'm')).toBe('Ernstig overgewicht');
    expect(fatClass(17.9, 'v')).toBe('Dun');
    expect(fatClass(28, 'v')).toBe('Standaard');
    expect(fatClass(33.1, 'v')).toBe('Ernstig overgewicht');
  });

  it('obesity is het gewicht als deel van het ideale gewicht', () => {
    expect(obesity(IDEAL * 1.17, H, 'm')).toEqual({ pct: 117, level: 'Hoog' });
    expect(obesity(IDEAL, H, 'm')).toEqual({ pct: 100, level: 'Normaal' });
    expect(obesity(IDEAL * 0.9, H, 'm')?.level).toBe('Normaal');
    expect(obesity(IDEAL * 1.1, H, 'm')?.level).toBe('Normaal');
    expect(obesity(IDEAL * 0.89, H, 'm')).toEqual({ pct: 89, level: 'Laag' });
    expect(obesity(80, 0, 'm')).toBeNull();
  });
});

describe('lichaamsdelen', () => {
  it('spier per lichaamsdeel als procent van de norm; armen 80 tot 160%, romp en benen 90 tot 110%', () => {
    const n = segmentMuscleNorms({ armLeftKg: 3.9, armRightKg: 2.5, trunkKg: 24, legLeftKg: 11.4, legRightKg: 9.9 }, H, 'm');
    expect(n?.armLeftKg.pct).toBeCloseTo((3.9 / (0.0494 * IDEAL)) * 100, 5);
    expect(n?.armLeftKg.level).toBe('standaard');
    expect(n?.armRightKg.level).toBe('laag');
    expect(n?.trunkKg.pct).toBeCloseTo((24 / (0.3947 * IDEAL)) * 100, 5);
    expect(n?.trunkKg.level).toBe('laag');
    expect(n?.legLeftKg.level).toBe('hoog');
    expect(n?.legRightKg.level).toBe('standaard');
  });

  it('vet per lichaamsdeel tegenover de standaard vetmassa; overal 80 tot 160%', () => {
    const n = segmentFatNorms({ armLeftKg: 0.9, armRightKg: 0.9, trunkKg: 8.4, legLeftKg: 1.2, legRightKg: 2.4 }, H, 'm');
    const standardFat = 0.15 * IDEAL;
    expect(n?.armLeftKg.pct).toBeCloseTo((0.9 / (0.0628 * standardFat)) * 100, 5);
    expect(n?.armLeftKg.level).toBe('standaard');
    expect(n?.trunkKg.level).toBe('hoog');
    expect(n?.legLeftKg.level).toBe('laag');
    expect(n?.legRightKg.level).toBe('standaard');
  });

  it('zijn er niet voor een vrouw of zonder lengte', () => {
    const s = { armLeftKg: 3, armRightKg: 3, trunkKg: 24, legLeftKg: 9, legRightKg: 9 };
    expect(segmentMuscleNorms(s, 170, 'v')).toBeNull();
    expect(segmentFatNorms(s, 0, 'm')).toBeNull();
  });
});
