import type { Workout } from '@/domain/types';

import { SLEEP, dayBounds, healthWeight, nightsFromSleep, weightsFromSamples, workoutSpan } from '../mapping';

const at = (day: number, h: number, m = 0, s = 0) => new Date(2026, 11, day, h, m, s);
const iso = (day: number, h: number, m = 0) => at(day, h, m).toISOString();

describe('nightsFromSleep', () => {
  it('iPhone zonder horloge: één sample "in bed" wordt een nacht, gedateerd op de dag van opstaan', () => {
    expect(nightsFromSleep([{ start: at(2, 23, 38), end: at(3, 6, 50), value: SLEEP.inBed }])).toEqual([
      { date: '2026-12-03', bedAt: iso(2, 23, 38), wakeAt: iso(3, 6, 50), minutes: 432, source: 'health' },
    ]);
  });

  it('met horloge: in bed geeft de tijden, slapen (zonder wakker) de minuten', () => {
    const nights = nightsFromSleep([
      { start: at(2, 23, 0), end: at(3, 7, 0), value: SLEEP.inBed },
      { start: at(2, 23, 20), end: at(3, 2, 0), value: SLEEP.asleepCore },
      { start: at(3, 2, 0), end: at(3, 2, 10), value: SLEEP.awake },
      { start: at(3, 2, 10), end: at(3, 3, 0), value: SLEEP.asleepDeep },
      { start: at(3, 3, 0), end: at(3, 6, 40), value: SLEEP.asleepREM },
    ]);
    expect(nights).toEqual([
      { date: '2026-12-03', bedAt: iso(2, 23, 0), wakeAt: iso(3, 7, 0), minutes: 430, source: 'health' },
    ]);
  });

  it('overlappende samples van twee bronnen tellen één keer', () => {
    const nights = nightsFromSleep([
      { start: at(2, 23, 0), end: at(3, 6, 0), value: SLEEP.asleepUnspecified },
      { start: at(3, 1, 0), end: at(3, 7, 0), value: SLEEP.asleepUnspecified },
    ]);
    expect(nights[0]).toMatchObject({ bedAt: iso(2, 23, 0), wakeAt: iso(3, 7, 0), minutes: 480 });
  });

  it('even uit bed (gat tot een uur) blijft één nacht; het gat telt niet mee', () => {
    const nights = nightsFromSleep([
      { start: at(2, 23, 0), end: at(3, 3, 0), value: SLEEP.inBed },
      { start: at(3, 3, 40), end: at(3, 7, 0), value: SLEEP.inBed },
    ]);
    expect(nights).toEqual([
      { date: '2026-12-03', bedAt: iso(2, 23, 0), wakeAt: iso(3, 7, 0), minutes: 440, source: 'health' },
    ]);
  });

  it('meerdere nachten, oud naar nieuw; per dag telt de langste en een dutje onder een uur niet', () => {
    const nights = nightsFromSleep([
      { start: at(3, 23, 30), end: at(4, 7, 0), value: SLEEP.inBed },
      { start: at(2, 23, 0), end: at(3, 6, 30), value: SLEEP.inBed },
      { start: at(3, 13, 0), end: at(3, 15, 0), value: SLEEP.inBed },
      { start: at(4, 14, 0), end: at(4, 14, 40), value: SLEEP.inBed },
    ]);
    expect(nights.map((n) => [n.date, n.minutes])).toEqual([
      ['2026-12-03', 450],
      ['2026-12-04', 450],
    ]);
  });

  it('negeert alleen-wakker, onbekende waarden en samples zonder duur', () => {
    expect(
      nightsFromSleep([
        { start: at(2, 23, 0), end: at(3, 7, 0), value: SLEEP.awake },
        { start: at(2, 23, 0), end: at(3, 7, 0), value: 99 },
        { start: at(3, 7, 0), end: at(3, 7, 0), value: SLEEP.inBed },
      ]),
    ).toEqual([]);
  });
});

describe('weightsFromSamples', () => {
  it('koppelt een vetpercentage binnen een minuut aan het gewicht; HealthKit geeft procent als fractie', () => {
    expect(
      weightsFromSamples(
        [{ id: 'u1', at: at(3, 7, 5, 30), kg: 82.4049 }],
        [{ at: at(3, 7, 5, 50), fraction: 0.186 }],
      ),
    ).toEqual([{ id: 'health-u1', at: at(3, 7, 5, 30).toISOString(), weightKg: 82.4, fatPct: 18.6, source: 'health' }]);
  });

  it('een vetwaarde boven 1 is al een percentage', () => {
    const [w] = weightsFromSamples([{ id: 'u1', at: at(3, 7), kg: 80 }], [{ at: at(3, 7), fraction: 18.6 }]);
    expect(w.fatPct).toBe(18.6);
  });

  it('laat vet weg dat te ver weg ligt of buiten 3 tot 60% valt, en gewichten buiten 20 tot 400 kg', () => {
    const list = weightsFromSamples(
      [
        { id: 'a', at: at(3, 7), kg: 80 },
        { id: 'b', at: at(4, 7), kg: 81 },
        { id: 'c', at: at(5, 7), kg: 4 },
      ],
      [
        { at: at(3, 7, 3), fraction: 0.2 },
        { at: at(4, 7), fraction: 0.75 },
      ],
    );
    expect(list).toEqual([
      { id: 'health-a', at: at(3, 7).toISOString(), weightKg: 80, source: 'health' },
      { id: 'health-b', at: at(4, 7).toISOString(), weightKg: 81, source: 'health' },
    ]);
  });

  it('sorteert van oud naar nieuw', () => {
    const list = weightsFromSamples(
      [
        { id: 'b', at: at(4, 7), kg: 81 },
        { id: 'a', at: at(3, 7), kg: 80 },
      ],
      [],
    );
    expect(list.map((w) => w.id)).toEqual(['health-a', 'health-b']);
  });
});

describe('dayBounds', () => {
  it('van middernacht tot de volgende middernacht, lokale tijd', () => {
    expect(dayBounds(at(3, 17, 12))).toEqual({ start: at(3, 0), end: at(4, 0) });
  });
});

describe('workoutSpan', () => {
  const workout = (over: Partial<Workout>): Workout => ({
    id: 'w', routineId: null, name: 'Push', startedAt: iso(3, 17), finishedAt: iso(3, 18, 5), sets: [], ...over,
  });

  it('begin en einde van een afgeronde training', () => {
    expect(workoutSpan(workout({}))).toEqual({ start: at(3, 17), end: at(3, 18, 5) });
  });

  it('null zonder einde of met een einde voor het begin', () => {
    expect(workoutSpan(workout({ finishedAt: null }))).toBeNull();
    expect(workoutSpan(workout({ finishedAt: iso(3, 16) }))).toBeNull();
    expect(workoutSpan(workout({ startedAt: 'onzin' }))).toBeNull();
  });
});

describe('healthWeight', () => {
  it('gewicht en vet als fractie, op het tijdstip van de meting', () => {
    expect(healthWeight({ at: iso(3, 7, 5), weightKg: 82.4, fatPct: 18.6, source: 'weegschaal' })).toEqual({
      at: at(3, 7, 5),
      kg: 82.4,
      fatFraction: 0.186,
    });
  });

  it('zonder of met een onbetrouwbaar vetpercentage alleen het gewicht', () => {
    expect(healthWeight({ at: iso(3, 7), weightKg: 80, source: 'handmatig' })?.fatFraction).toBeNull();
    expect(healthWeight({ at: iso(3, 7), weightKg: 80, fatPct: 75, source: 'weegschaal' })?.fatFraction).toBeNull();
  });

  it('null bij een ongeldig tijdstip of gewicht', () => {
    expect(healthWeight({ at: 'onzin', weightKg: 80, source: 'handmatig' })).toBeNull();
    expect(healthWeight({ at: iso(3, 7), weightKg: Number.NaN, source: 'handmatig' })).toBeNull();
  });
});
