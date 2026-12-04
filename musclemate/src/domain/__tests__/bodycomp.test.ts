import { estimateComposition, validFat } from '../bodycomp';

describe('estimateComposition', () => {
  const base = { weightKg: 82.4, heightCm: 180, age: 30, sex: 'm' as const };
  it('geeft null buiten 200 tot 1200 ohm', () => {
    expect(estimateComposition({ ...base, impedanceOhm: 50 })).toBeNull();
    expect(estimateComposition({ ...base, impedanceOhm: 1500 })).toBeNull();
  });
  it('rekent een normale man', () => {
    const c = estimateComposition({ ...base, impedanceOhm: 480 })!;
    expect(c.fatPct).toBeGreaterThan(5);
    expect(c.fatPct).toBeLessThan(40);
    expect(c.ffmKg + (c.fatPct / 100) * 82.4).toBeCloseTo(82.4, 1);
    expect(c.ffmKg).toBeCloseTo(64.2, 1);
    expect(c.bmrKcal).toBeCloseTo(c.ffmKg * 21.6 + 370, 5);
    expect(c.waterPct).toBeGreaterThan(40);
    expect(c.waterPct).toBeLessThan(70);
  });
  it('schat de skeletspiermassa met Janssen 2000', () => {
    const man = estimateComposition({ ...base, impedanceOhm: 500 })!;
    expect(man.skeletalKg).toBeCloseTo((180 * 180) / 500 * 0.401 + 3.825 - 30 * 0.071 + 5.102, 5);
    expect(man.skeletalKg).toBeCloseTo(32.78, 2);
    const vrouw = estimateComposition({ weightKg: 65, impedanceOhm: 560, heightCm: 168, age: 40, sex: 'v' })!;
    expect(vrouw.skeletalKg).toBeCloseTo(22.47, 2);
  });
  it('gebruikt de vrouwenformule', () => {
    const c = estimateComposition({ weightKg: 65, impedanceOhm: 560, heightCm: 168, age: 30, sex: 'v' })!;
    expect(c.ffmKg).toBeCloseTo(-9.53 + 0.69 * (168 * 168) / 560 + 0.17 * 65 + 0.02 * 560, 5);
  });
});

describe('validFat', () => {
  it('accepteert 3 tot 60', () => {
    expect([2.9, 3, 18.6, 60, 60.1, NaN, undefined].map(validFat)).toEqual([false, true, true, true, false, false, false]);
  });
});
