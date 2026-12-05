import {
  commitWith, GOAL_WEIGHT_ERROR, parseGoalWeight, parseHours, parseRest, parseTrainingsPerWeek, parseWhole,
  PER_WEEK_ERROR, restText,
} from '@/features/instellingen/numbers';
import { hoursText } from '@/features/slaap/stats';
import { goalProposal } from '@/features/start/goal';
import {
  dateTitle, kcalSummary, lastNight, todayRoutine, weightCaption, weightProgress,
} from '@/features/vandaag/today';
import type { MealEntry, Routine, SleepNight, WeightEntry } from '@/domain/types';

const NOW = new Date(2026, 11, 3, 17);

describe('parseWhole', () => {
  it.each([
    ['2500', 2500], ['2.500', 2500], [' 2.500 ', 2500], ['160', 160], ['1.250.000', 1250000], ['0', 0],
  ])('%s wordt %s', (text, n) => expect(parseWhole(text)).toBe(n));

  it.each(['', 'abc', '2,5', '2.5', '2.50', '-3', '1.2345', '2 500', '1e3'])('%s wordt geweigerd', (text) =>
    expect(parseWhole(text)).toBeNull(),
  );
});

describe('parseHours', () => {
  it.each([['8', 480], ['7,5', 450], ['7.5', 450], ['6', 360]])('%s wordt %s minuten', (text, min) =>
    expect(parseHours(text)).toBe(min),
  );
  it.each(['', 'x', '0', '0,04', '25', '-1'])('%s wordt geweigerd', (text) => expect(parseHours(text)).toBeNull());
  it('rondt af op 0,1 uur (6 minuten), zodat de opgeslagen waarde de getoonde is', () => {
    expect(parseHours('7,75')).toBe(468);
    expect(hoursText(parseHours('7,75')!)).toBe('7,8');
    expect(parseHours('7,8')).toBe(468);
    expect(parseHours('7,24')).toBe(432);
  });
});

describe('parseRest en restText', () => {
  it.each([['2:00', 120], ['2:30', 150], ['90', 90], ['0:45', 45]])('%s wordt %s s', (text, s) =>
    expect(parseRest(text)).toBe(s),
  );
  it.each(['', '2:75', 'abc', '5', '5000'])('%s wordt geweigerd', (text) => expect(parseRest(text)).toBeNull());
  it('restText toont m:ss', () => {
    expect(restText(120)).toBe('2:00');
    expect(restText(150)).toBe('2:30');
  });
});

describe('goalProposal', () => {
  it('heeft vaste kcal per doel', () => {
    expect(goalProposal('afvallen').kcal).toBe(2400);
    expect(goalProposal('opbouwen').kcal).toBe(2900);
    expect(goalProposal('behouden').kcal).toBe(2650);
    expect(goalProposal('afvallen').proteinG).toBe(160);
  });
});

describe('dateTitle', () => {
  it('schrijft dag, datum en maand met hoofdletter', () => {
    expect(dateTitle(NOW)).toBe('Donderdag 3 december');
  });
});

describe('kcalSummary', () => {
  const entry = (date: string, kcal: number): MealEntry =>
    ({ id: `${date}-${kcal}`, date, time: '12:00', name: 'x', grams: 100, kcal, protein: 0, carbs: 0, fat: 0 });

  it('telt alleen vandaag en rekent wat er over is', () => {
    const s = kcalSummary([entry('2026-12-03', 1000), entry('2026-12-03', 640), entry('2026-12-02', 900)], 2400, NOW);
    expect(s).toMatchObject({ eaten: 1640, left: 760, over: false });
    expect(s.fraction).toBeCloseTo(0.683, 2);
  });

  it('boven het doel is "over" waar en de rest positief', () => {
    expect(kcalSummary([entry('2026-12-03', 2600)], 2400, NOW)).toMatchObject({ left: 200, over: true });
  });

  it('een doel van 0 geeft geen NaN', () => {
    expect(kcalSummary([], 0, NOW).fraction).toBe(0);
    expect(kcalSummary([entry('2026-12-03', 5)], 0, NOW).fraction).toBe(1);
  });
});

describe('todayRoutine', () => {
  const r = (id: string, weekday: Routine['weekday']): Routine => ({ id, name: id, weekday, restSec: 120, items: [] });
  it('kiest het schema van de weekdag van vandaag', () => {
    expect(todayRoutine([r('a', 1), r('b', 4)], NOW)?.id).toBe('b');
  });
  it('geeft null als er niets op vandaag staat', () => {
    expect(todayRoutine([r('a', 1), r('c', null)], NOW)).toBeNull();
    expect(todayRoutine([], NOW)).toBeNull();
  });
});

describe('lastNight', () => {
  const night = (date: string, minutes: number): SleepNight =>
    ({ date, bedAt: '', wakeAt: '', minutes, source: 'handmatig' });
  it('is de nacht van vandaag', () => {
    expect(lastNight([night('2026-12-02', 400), night('2026-12-03', 432)], NOW)?.minutes).toBe(432);
  });
  it('is null als vandaag geen nacht heeft', () => {
    expect(lastNight([night('2026-12-02', 400)], NOW)).toBeNull();
  });
});

describe('weightProgress', () => {
  const w = (at: Date, weightKg: number): WeightEntry => ({ id: String(weightKg), at: at.toISOString(), weightKg, source: 'handmatig' });
  const d = (day: number) => new Date(2026, 10, day, 7);

  it('is de afgelegde weg van de eerste meting naar het doel', () => {
    expect(weightProgress([w(d(1), 86.1), w(d(20), 84), w(d(30), 82.4)], 80)).toBeCloseTo(0.607, 2);
  });
  it('werkt ook omhoog (opbouwen)', () => {
    expect(weightProgress([w(d(1), 70), w(d(30), 72)], 74)).toBeCloseTo(0.5, 5);
  });
  it('kapt af tussen 0 en 1', () => {
    expect(weightProgress([w(d(1), 84), w(d(30), 85)], 80)).toBe(0);
    expect(weightProgress([w(d(1), 84), w(d(30), 79)], 80)).toBe(1);
  });
  it('is null zonder doel of zonder metingen en 1 als het doel bereikt is', () => {
    expect(weightProgress([w(d(1), 84)], null)).toBeNull();
    expect(weightProgress([], 80)).toBeNull();
    expect(weightProgress([w(d(1), 80)], 80)).toBe(1);
    expect(weightProgress([w(d(1), 84)], 80)).toBe(0);
  });
});

describe('weightCaption', () => {
  const at = (h: number, day = 3) => ({ id: 'x', at: new Date(2026, 11, day, h).toISOString(), weightKg: 82, source: 'handmatig' as const });
  it('vanochtend, vandaag of de datum', () => {
    expect(weightCaption(at(7), NOW)).toBe('kg vanochtend');
    expect(weightCaption(at(15), NOW)).toBe('kg vandaag');
    expect(weightCaption(at(7, 1), NOW)).toBe('kg op 1 dec');
  });
});

describe('parseGoalWeight', () => {
  it.each([['', null], ['  ', null], ['80,5', 80.5], ['80.5', 80.5], ['20', 20], ['400', 400]])('%j geeft %s', (text, value) =>
    expect(parseGoalWeight(text)).toEqual({ ok: true, value }),
  );
  it.each(['19,9', '401', '0', 'abc', '-80'])('%s geeft de foutmelding', (text) =>
    expect(parseGoalWeight(text)).toEqual({ ok: false, error: GOAL_WEIGHT_ERROR }),
  );
});

describe('parseTrainingsPerWeek', () => {
  it.each([['1', 1], ['4', 4], ['14', 14]])('%s geeft %s', (text, value) =>
    expect(parseTrainingsPerWeek(text)).toEqual({ ok: true, value }),
  );
  it.each(['', '0', '15', '2,5', '2.5', 'drie', '-1'])('%s geeft de foutmelding', (text) =>
    expect(parseTrainingsPerWeek(text)).toEqual({ ok: false, error: PER_WEEK_ERROR }),
  );
});

describe('commitWith', () => {
  it('bewaart een geldige waarde en meldt true', () => {
    const store = jest.fn();
    expect(commitWith(parseTrainingsPerWeek, store)('3')).toBe(true);
    expect(store).toHaveBeenCalledWith(3);
  });
  it('bewaart niets bij een ongeldige waarde en meldt false', () => {
    const store = jest.fn();
    expect(commitWith(parseTrainingsPerWeek, store)('15')).toBe(false);
    expect(store).not.toHaveBeenCalled();
  });
  it('bewaart null voor een leeg doelgewicht', () => {
    const store = jest.fn();
    expect(commitWith(parseGoalWeight, store)('')).toBe(true);
    expect(store).toHaveBeenCalledWith(null);
  });
});
