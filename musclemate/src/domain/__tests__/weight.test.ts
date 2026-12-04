import { deltaKg, forecast, plausibleWeight, ratePerWeek, weeklyAverages } from '../weight';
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
  it('ratePerWeek geeft geen tempo zolang de metingen nog geen week beslaan', () => {
    const today = (hour: number, minute: number, weightKg: number): WeightEntry => ({
      id: `${hour}:${minute}`, at: new Date(2026, 11, 3, hour, minute).toISOString(), weightKg, source: 'handmatig',
    });
    // Twee metingen tien minuten na elkaar gaven honderden kilo's per week.
    expect(ratePerWeek([today(7, 0, 82), today(7, 10, 81.6)], now, 12)).toBeNull();
    expect(ratePerWeek([entry(5, 83), entry(0, 82)], now, 12)).toBeNull();
    expect(ratePerWeek([entry(6, 83), entry(0, 82)], now, 12)).toBeCloseTo(-7 / 6, 5);
  });
  it('plausibleWeight laat alleen een gewicht van 20 tot 400 kg door', () => {
    expect(plausibleWeight(82.4)).toBe(true);
    expect(plausibleWeight(20)).toBe(true);
    expect(plausibleWeight(400)).toBe(true);
    // De oude build las de weegschaal verkeerd uit en bewaarde duizenden kilo's.
    expect(plausibleWeight(6380.8)).toBe(false);
    expect(plausibleWeight(19.9)).toBe(false);
    expect(plausibleWeight(0)).toBe(false);
    expect(plausibleWeight(Number.NaN)).toBe(false);
    expect(plausibleWeight(Number.POSITIVE_INFINITY)).toBe(false);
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
