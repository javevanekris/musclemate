import { cardioAverage, cardioKcal, cardioLabel, cardioWeek, genericCardioPerDay, metFor, netShare } from '../cardio';
import type { CardioSession } from '../types';

// Donderdag 3 december 2026, 17:00.
const NOW = new Date(2026, 11, 3, 17);
const at = (daysAgo: number, hour = 12) => new Date(2026, 11, 3 - daysAgo, hour).toISOString();
const run = (when: string, minutes = 30, kcal = 392): CardioSession => ({
  id: when,
  at: when,
  kind: 'hardlopen',
  intensity: 'gemiddeld',
  minutes,
  kcal,
});

describe('cardioKcal', () => {
  it('is MET maal gewicht maal uren', () => {
    expect(metFor('hardlopen', 'gemiddeld')).toBe(9.8);
    expect(cardioKcal('hardlopen', 'gemiddeld', 30, 80)).toBe(392);
    expect(cardioKcal('wandelen', 'rustig', 60, 100)).toBe(280);
  });

  it('kent van elke soort de naam', () => {
    expect(cardioLabel('crosstrainer')).toBe('Crosstrainer');
  });
});

describe('netShare', () => {
  it('is het deel boven rust', () => {
    expect(netShare(7)).toBeCloseTo(6 / 7);
    expect(netShare(1)).toBe(0);
  });
});

describe('cardioWeek', () => {
  it('telt de sessies van maandag tot en met zondag', () => {
    // Zondag 29 november valt in de week ervoor.
    const sessions = [run(at(4)), run(at(3), 45, 500), run(at(0, 8))];
    expect(cardioWeek(sessions, NOW)).toEqual({ count: 2, minutes: 75, kcal: 892 });
    expect(cardioWeek([], NOW)).toEqual({ count: 0, minutes: 0, kcal: 0 });
  });
});

describe('cardioAverage', () => {
  it('is null zonder sessies in de laatste vier weken', () => {
    expect(cardioAverage([], NOW)).toBeNull();
    expect(cardioAverage([run(at(40))], NOW)).toBeNull();
  });

  it('middelt een eerste sessie over een week, niet over vier', () => {
    // 392 kcal waarvan 8,8 / 9,8 boven rust: 352 kcal over 7 dagen.
    expect(cardioAverage([run(at(1))], NOW)).toEqual({ minutesPerWeek: 30, netKcalPerDay: 50 });
  });

  it('middelt over de tijd sinds de eerste sessie, hooguit vier weken', () => {
    const sessions = [run(at(27)), run(at(20)), run(at(13)), run(at(6))];
    expect(cardioAverage(sessions, NOW)).toEqual({ minutesPerWeek: 30, netKcalPerDay: 50 });
  });

  it('slaat een sessie in de toekomst over', () => {
    expect(cardioAverage([run(new Date(2026, 11, 5, 12).toISOString())], NOW)).toBeNull();
  });
});

describe('genericCardioPerDay', () => {
  it('rekent minuten per week om naar kcal per dag boven rust', () => {
    expect(genericCardioPerDay(120, 90)).toBe(154);
    expect(genericCardioPerDay(0, 90)).toBe(0);
  });
});
