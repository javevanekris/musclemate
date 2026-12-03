import { deltaKg, forecast, ratePerWeek, weeklyAverages } from '../weight';
import type { WeightEntry } from '../types';

const now = new Date(2026, 11, 3, 12);
const entry = (daysAgo: number, weightKg: number): WeightEntry => ({
  id: String(daysAgo), at: new Date(2026, 11, 3 - daysAgo, 8).toISOString(), weightKg, source: 'handmatig',
});

describe('weight', () => {
  it('forecast', () => {
    const from = new Date(2026, 11, 3);
    expect(forecast(82.4, 80, -0.34, from)).toEqual(new Date(2026, 11, 3 + Math.round((2.4 / 0.34) * 7)));
    expect(forecast(82.4, 80, 0.2, from)).toBeNull();
    expect(forecast(82.4, 80, 0, from)).toBeNull();
    expect(forecast(78, 80, 0.5, from)).toEqual(new Date(2026, 11, 3 + 28));
  });
  it('ratePerWeek', () => {
    expect(ratePerWeek([], now, 12)).toBeNull();
    expect(ratePerWeek([entry(0, 80)], now, 12)).toBeNull();
    const list = [entry(14, 83), entry(7, 82.5), entry(0, 82)];
    expect(ratePerWeek(list, now, 4)).toBeCloseTo(-0.5, 5);
    expect(ratePerWeek([entry(100, 90), ...list], now, 4)).toBeCloseTo(-0.5, 5);
  });
  it('deltaKg', () => {
    const list = [entry(30, 85), entry(6, 83), entry(0, 82)];
    expect(deltaKg(list, now, 7)).toBe(-1);
    expect(deltaKg(list, now, 60)).toBe(-3);
    expect(deltaKg([entry(0, 82)], now, 7)).toBeNull();
  });
  it('weeklyAverages', () => {
    const r = weeklyAverages([entry(0, 82), entry(1, 83), entry(7, 84)]);
    expect(r.map((w) => w.weekStart)).toEqual(['2026-11-23', '2026-11-30']);
    expect(r[1].avgKg).toBeCloseTo(82.5, 5);
    expect(r[0].avgKg).toBe(84);
  });
});
