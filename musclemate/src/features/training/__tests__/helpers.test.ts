import { seedRoutines } from '@/data';
import type { LoggedSet, Routine, RoutineItem, Workout } from '@/domain/types';

import { newRecords, recordText } from '../newRecords';
import { cardioStart, itemsDone, nextPlannedSet, previousSessionSets, restSecFor, setsByItem, startValues } from '../session';
import {
  adviceText, clock, estimateMinutes, exerciseCount, itemText, platesLong, platesShort, routineDay, routineSummary, setsSummary,
  stopwatch, weightText,
} from '../text';
import { featuredRoutine, nextRoutine, trainedToday, weekStrip, workoutsThisWeek } from '../week';

const set = (exerciseId: string, weightKg: number, reps: number, doneAt = '2026-12-03T17:00:00.000Z'): LoggedSet => ({
  exerciseId, weightKg, reps, doneAt,
});

const workout = (id: string, name: string, start: Date, sets: LoggedSet[], routineId: string | null = null): Workout => ({
  id, routineId, name, startedAt: start.toISOString(), finishedAt: new Date(start.getTime() + 50 * 60000).toISOString(), sets,
});

const items: RoutineItem[] = [
  { exerciseId: 'bankdrukken', sets: 2, reps: 8, weightKg: 70 },
  { exerciseId: 'schouderdrukken', sets: 1, reps: 10, weightKg: 40 },
];

describe('nextPlannedSet', () => {
  it('begint bij set 1 van de eerste oefening', () => {
    expect(nextPlannedSet(items, [])).toEqual({
      exerciseId: 'bankdrukken', itemIndex: 0, setNumber: 1, exerciseSet: 1, setsTotal: 2, reps: 8, weightKg: 70,
    });
  });

  it('telt de gelogde sets per oefening', () => {
    expect(nextPlannedSet(items, [set('bankdrukken', 70, 8)])).toMatchObject({ exerciseId: 'bankdrukken', setNumber: 2 });
    expect(nextPlannedSet(items, [set('bankdrukken', 70, 8), set('bankdrukken', 70, 7)])).toMatchObject({
      exerciseId: 'schouderdrukken', itemIndex: 1, setNumber: 1, setsTotal: 1,
    });
  });

  it('geeft null als alle sets gedaan zijn', () => {
    const done = [set('bankdrukken', 70, 8), set('bankdrukken', 70, 8), set('schouderdrukken', 40, 10)];
    expect(nextPlannedSet(items, done)).toBeNull();
    expect(nextPlannedSet([], [])).toBeNull();
  });

  it('een oefening die twee keer in het schema staat telt per regel', () => {
    const twice: RoutineItem[] = [items[0], items[1], { exerciseId: 'bankdrukken', sets: 1, reps: 12, weightKg: 50 }];
    const done = [set('bankdrukken', 70, 8), set('bankdrukken', 70, 8), set('schouderdrukken', 40, 10)];
    expect(nextPlannedSet(twice, done)).toMatchObject({ exerciseId: 'bankdrukken', itemIndex: 2, setNumber: 1, reps: 12 });
  });
});

describe('itemsDone', () => {
  it('telt de schemaregels waarvan alle sets gedaan zijn', () => {
    expect(itemsDone(items, [])).toBe(0);
    expect(itemsDone(items, [set('bankdrukken', 70, 8)])).toBe(0);
    expect(itemsDone(items, [set('bankdrukken', 70, 8), set('bankdrukken', 70, 8)])).toBe(1);
  });
});

describe('previousSessionSets', () => {
  const older = workout('a', 'Push A', new Date(2026, 10, 19, 18), [set('bankdrukken', 65, 8)]);
  const newer = workout('b', 'Push A', new Date(2026, 10, 26, 18), [set('bankdrukken', 67.5, 8), set('squat', 100, 5), set('bankdrukken', 70, 7)]);
  const other = workout('c', 'Legs A', new Date(2026, 11, 2, 18), [set('squat', 100, 5)]);

  it('neemt de sets van die oefening uit de laatste training waarin ze voorkwam', () => {
    expect(previousSessionSets([older, newer, other], 'bankdrukken')).toEqual([
      set('bankdrukken', 67.5, 8), set('bankdrukken', 70, 7),
    ]);
  });

  it('geeft een lege lijst zonder eerdere training', () => {
    expect(previousSessionSets([other], 'bankdrukken')).toEqual([]);
    expect(previousSessionSets([], 'bankdrukken')).toEqual([]);
  });
});

describe('startValues', () => {
  const planned = { exerciseId: 'bankdrukken', itemIndex: 0, setNumber: 2, exerciseSet: 2, setsTotal: 4, reps: 8, weightKg: 70 };

  it('neemt dezelfde set van de vorige sessie', () => {
    expect(startValues(planned, [set('bankdrukken', 65, 8), set('bankdrukken', 67.5, 7)])).toEqual({ weightKg: 67.5, reps: 7 });
  });

  it('valt terug op het plan als die set er vorige keer niet was', () => {
    expect(startValues(planned, [set('bankdrukken', 65, 8)])).toEqual({ weightKg: 70, reps: 8 });
    expect(startValues(planned, [])).toEqual({ weightKg: 70, reps: 8 });
  });
});

describe('restSecFor', () => {
  const push = seedRoutines.find((r) => r.id === 'push-a')!;

  it('neemt de rusttijd van het schema, anders die uit de instellingen', () => {
    expect(restSecFor({ ...push, restSec: 90 }, 120)).toBe(90);
    expect(restSecFor(undefined, 120)).toBe(120);
  });

  it('valt terug op de instellingen bij een onbruikbare rusttijd', () => {
    expect(restSecFor({ ...push, restSec: Number.NaN }, 120)).toBe(120);
    expect(restSecFor({ ...push, restSec: -15 }, 120)).toBe(120);
  });
});

describe('teksten', () => {
  it('clock telt af in minuten en seconden', () => {
    expect(clock(120)).toBe('2:00');
    expect(clock(72)).toBe('1:12');
    expect(clock(71.2)).toBe('1:12');
    expect(clock(-5)).toBe('0:00');
  });

  it('stopwatch toont de trainingsduur', () => {
    expect(stopwatch((24 * 60 + 10) * 1000)).toBe('24:10');
    expect(stopwatch((62 * 60 + 5) * 1000)).toBe('1:02:05');
    expect(stopwatch(-1000)).toBe('0:00');
  });

  it('weightText', () => {
    expect(weightText(72.5)).toBe('72,5 kg');
    expect(weightText(0)).toBe('lichaamsgewicht');
  });

  it('platesShort en platesLong', () => {
    expect(platesShort([25])).toBe('25 kg');
    expect(platesShort([25, 15, 1.25])).toBe('25 + 15 + 1,25 kg');
    expect(platesShort([25, 25, 10])).toBe('2 × 25 + 10 kg');
    expect(platesShort([])).toBe('geen schijven');
    expect(platesLong([10])).toBe('1 schijf van 10 kg');
    expect(platesLong([25, 25])).toBe('2 schijven van 25 kg');
    expect(platesLong([25, 15, 1.25])).toBe('1 × 25 kg, 1 × 15 kg en 1 × 1,25 kg');
    expect(platesLong([])).toBe('geen schijven');
  });

  it('setsSummary groepeert op gewicht', () => {
    expect(setsSummary([set('b', 70, 8), set('b', 70, 8), set('b', 70, 7)])).toBe('70 kg: 8, 8, 7');
    expect(setsSummary([set('b', 55, 8), set('b', 70, 8), set('b', 70, 7)])).toBe('55 kg: 8; 70 kg: 8, 7');
    expect(setsSummary([set('d', 0, 10), set('d', 0, 9)])).toBe('lichaamsgewicht: 10, 9');
    expect(setsSummary([])).toBe('');
  });

  it('estimateMinutes rondt af op vijf minuten', () => {
    const push = seedRoutines.find((r) => r.id === 'push-a')!;
    expect(estimateMinutes(push, 120)).toBe(50);
    expect(estimateMinutes({ ...push, items: [] }, 120)).toBe(0);
  });

  it('cardio in een schema: een regel met minuten, zonder sets', () => {
    const push = seedRoutines.find((r) => r.id === 'push-a')!;
    const cardio: RoutineItem = { exerciseId: 'cardio-loopband', sets: 1, reps: 0, weightKg: 0, minutes: 15 };
    const withCardio = { ...push, items: [...push.items, cardio] };
    expect(itemText(cardio)).toBe('15 min');
    expect(itemText(push.items[0])).toBe('4 × 8, 70 kg');
    expect(estimateMinutes(withCardio, 120)).toBe(65);
    expect(routineSummary(push, 120)).toBe('Ongeveer 50 minuten, 13 sets');
    expect(routineSummary(withCardio, 120)).toBe('Ongeveer 65 minuten, 13 sets en 15 min cardio');
    expect(routineSummary({ ...push, items: [cardio] }, 120)).toBe('Ongeveer 15 minuten, 15 min cardio');
  });

  it('een cardioblok is na de krachtsets de volgende stap en telt als één onderdeel', () => {
    const cardio: RoutineItem = { exerciseId: 'cardio-loopband', sets: 1, reps: 0, weightKg: 0, minutes: 30 };
    const items: RoutineItem[] = [{ exerciseId: 'b', sets: 1, reps: 8, weightKg: 70 }, cardio];
    const next = nextPlannedSet(items, [set('b', 70, 8)]);
    expect(next).toMatchObject({ exerciseId: 'cardio-loopband', itemIndex: 1, setNumber: 1, setsTotal: 1, minutes: 30 });
    expect(nextPlannedSet(items, [])?.minutes).toBeUndefined();
    const block: LoggedSet = { ...set('cardio-loopband', 0, 0), cardio: { kind: 'wandelen', intensity: 'zwaar', minutes: 25, kcal: 160 } };
    expect(nextPlannedSet(items, [set('b', 70, 8), block])).toBeNull();
    expect(itemsDone(items, [set('b', 70, 8), block])).toBe(2);
    expect(setsSummary([block])).toBe('25 min, 160 kcal');
    // De minuten komen van het schema, de intensiteit van de vorige keer.
    expect(cardioStart(next!, [block])).toEqual({ minutes: 30, intensity: 'zwaar' });
    expect(cardioStart(next!, [])).toEqual({ minutes: 30, intensity: 'gemiddeld' });
  });

  it('exerciseCount en routineDay', () => {
    expect(exerciseCount(1)).toBe('1 oefening');
    expect(exerciseCount(4)).toBe('4 oefeningen');
    expect(routineDay(4)).toBe('donderdag');
    expect(routineDay(7)).toBe('zondag');
    expect(routineDay(null)).toBe('geen vaste dag');
  });

  it('adviceText', () => {
    expect(adviceText('Bankdrukken', { exerciseId: 'bankdrukken', sets: 4, reps: 8, weightKg: 70 }, { action: 'blijf', nextKg: 70 }))
      .toBe('Blijf met bankdrukken op 70 kg tot alle vier sets 8 halen.');
    expect(adviceText('Triceps pushdown', { exerciseId: 'triceps-pushdown', sets: 3, reps: 12, weightKg: 25 }, { action: 'omhoog', nextKg: 27.5 }))
      .toBe('Triceps pushdown kan naar 27,5 kg.');
    expect(adviceText('Push-up', { exerciseId: 'push-up', sets: 3, reps: 20, weightKg: 0 }, { action: 'omhoog', nextKg: 0 }))
      .toBe('Push-up: alle sets gehaald, probeer meer herhalingen.');
  });
});

describe('records', () => {
  const earlier = [workout('a', 'Push A', new Date(2026, 10, 26, 18), [set('bankdrukken', 70, 8), set('bankdrukken', 70, 7)])];

  it('alleen een betere set dan het eerdere record telt, per oefening de beste', () => {
    const today = [set('bankdrukken', 70, 8), set('bankdrukken', 72.5, 8), set('bankdrukken', 72.5, 6), set('schouderdrukken', 40, 10)];
    expect(newRecords(today, earlier)).toEqual([
      { exerciseId: 'bankdrukken', set: set('bankdrukken', 72.5, 8), previous: set('bankdrukken', 70, 8) },
    ]);
  });

  it('gelijk aan het eerdere record is geen record', () => {
    expect(newRecords([set('bankdrukken', 70, 8)], earlier)).toEqual([]);
  });

  it('recordText', () => {
    const r = { exerciseId: 'bankdrukken', set: set('bankdrukken', 72.5, 8), previous: set('bankdrukken', 70, 8) };
    expect(recordText(r, 'Bankdrukken')).toBe('Bankdrukken: 72,5 kg × 8, geschat maximum 92 kg, was 89 kg.');
  });
});

describe('week', () => {
  const now = new Date(2026, 11, 3, 17); // donderdag
  const done = [
    workout('ma', 'Push B', new Date(2026, 10, 30, 18), [set('bankdrukken', 70, 8)], 'push-b'),
    workout('di', 'Pull A', new Date(2026, 11, 1, 18), [set('deadlift', 130, 5)], 'pull-a'),
    workout('wo', 'Legs A', new Date(2026, 11, 2, 18), [set('squat', 100, 5)], 'legs-a'),
    workout('vorige', 'Push A', new Date(2026, 10, 26, 18), [set('bankdrukken', 70, 8)], 'push-a'),
  ];

  it('weekStrip toont maandag tot zondag met gedaan, vandaag en gepland', () => {
    const days = weekStrip(now, done, seedRoutines);
    expect(days.map((d) => d.label)).toEqual(['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo']);
    expect(days[0]).toMatchObject({ long: 'maandag', done: 'Push B', today: false });
    expect(days[2]).toMatchObject({ done: 'Legs A', planned: 'Legs A' });
    expect(days[3]).toMatchObject({ long: 'donderdag', done: null, today: true, planned: 'Push A' });
    expect(days[4]).toMatchObject({ done: null, today: false, planned: null });
  });

  it('workoutsThisWeek telt alleen deze week', () => {
    expect(workoutsThisWeek(now, done)).toBe(3);
    expect(workoutsThisWeek(now, [])).toBe(0);
  });

  it('featuredRoutine kiest het schema van vandaag, anders het eerstvolgende', () => {
    expect(featuredRoutine(seedRoutines, now)).toMatchObject({ routine: { id: 'push-a' }, when: 'Vandaag' });
    expect(featuredRoutine(seedRoutines, new Date(2026, 11, 4, 9))).toMatchObject({ routine: { id: 'push-b' }, when: 'Maandag' });
    expect(featuredRoutine(seedRoutines, new Date(2026, 11, 6, 9))).toMatchObject({ routine: { id: 'push-b' }, when: 'Morgen' });
    expect(featuredRoutine([], now)).toBeNull();
  });

  it('featuredRoutine zonder vaste dagen neemt het eerste schema, en de actieve training gaat voor', () => {
    const free: Routine[] = seedRoutines.map((r) => ({ ...r, weekday: null }));
    expect(featuredRoutine(free, now)).toMatchObject({ routine: { id: 'push-a' }, when: '' });
    expect(featuredRoutine(seedRoutines, now, 'legs-a')).toMatchObject({ routine: { id: 'legs-a' }, when: 'Bezig' });
  });

  it('trainedToday geeft de laatste training van vandaag, anders null', () => {
    expect(trainedToday(now, done)).toBeNull();
    const today = workout('do', 'Push A', new Date(2026, 11, 3, 9), [set('bankdrukken', 70, 8)], 'push-a');
    const later = workout('do2', 'Pull A', new Date(2026, 11, 3, 15), [set('deadlift', 130, 5)], 'pull-a');
    expect(trainedToday(now, [...done, today])).toBe(today);
    expect(trainedToday(now, [...done, today, later])).toBe(later);
  });

  it('nextRoutine slaat de schema\'s over die vandaag al gedaan zijn', () => {
    const today = workout('do', 'Push A', new Date(2026, 11, 3, 9), [set('bankdrukken', 70, 8)], 'push-a');
    expect(nextRoutine(seedRoutines, now, [...done, today])).toMatchObject({ routine: { id: 'push-b' }, when: 'Maandag' });
    expect(nextRoutine(seedRoutines, now, done)).toMatchObject({ routine: { id: 'push-a' }, when: 'Vandaag' });
    // Alles vandaag gedaan: gewoon het uitgelichte schema.
    const all = seedRoutines.map((r, i) => workout(`x${i}`, r.name, new Date(2026, 11, 3, 8 + i), [], r.id));
    expect(nextRoutine(seedRoutines, now, all)).toMatchObject({ routine: { id: 'push-a' } });
    expect(nextRoutine([], now, done)).toBeNull();
  });
});

describe('gevonden bugs', () => {
  const planned = { exerciseId: 'bankdrukken', itemIndex: 0, setNumber: 1, exerciseSet: 1, setsTotal: 3, reps: 10, weightKg: 27.5 };

  it('een schema dat sinds de vorige sessie is aangepast gaat voor op die sessie', () => {
    expect(startValues(planned, [{ ...set('bankdrukken', 25, 10), planKg: 25 }])).toEqual({ weightKg: 27.5, reps: 10 });
    // Zelfde plan als toen: herhaal wat je deed, ook als dat lichter was.
    expect(startValues({ ...planned, weightKg: 25 }, [{ ...set('bankdrukken', 22.5, 9), planKg: 25 }])).toEqual({ weightKg: 22.5, reps: 9 });
  });

  it('een oefening die twee keer in het schema staat krijgt per regel zijn eigen sets', () => {
    const items = [
      { exerciseId: 'bankdrukken', sets: 3, reps: 8, weightKg: 80 },
      { exerciseId: 'bankdrukken', sets: 2, reps: 8, weightKg: 60 },
    ];
    const logged = [80, 80, 80, 60].map((kg) => set('bankdrukken', kg, kg === 60 ? 5 : 8));
    expect(setsByItem(items, logged).map((list) => list.map((x) => x.weightKg))).toEqual([[80, 80, 80], [60]]);
    const next = nextPlannedSet(items, logged);
    expect(next).toMatchObject({ itemIndex: 1, setNumber: 2, exerciseSet: 5 });
    const previous = [80, 80, 80, 60, 62.5].map((kg) => set('bankdrukken', kg, 8));
    expect(startValues(next!, previous)).toEqual({ weightKg: 62.5, reps: 8 });
  });

  it('extra sets boven het plan horen bij de laatste regel van die oefening', () => {
    const items = [{ exerciseId: 'bankdrukken', sets: 2, reps: 8, weightKg: 70 }];
    expect(setsByItem(items, [1, 2, 3].map(() => set('bankdrukken', 70, 8)))[0]).toHaveLength(3);
    expect(itemsDone(items, [1, 2, 3].map(() => set('bankdrukken', 70, 8)))).toBe(1);
  });

  it('zonder gewicht is meer herhalingen een record', () => {
    const earlier = [workout('a', 'Push B', new Date(2026, 10, 1, 18), [set('dips', 0, 8)])];
    const found = newRecords([set('dips', 0, 15)], earlier);
    expect(found).toHaveLength(1);
    expect(recordText(found[0], 'Dips')).toBe('Dips: 15 herhalingen, was 8.');
    expect(newRecords([set('dips', 0, 8)], earlier)).toEqual([]);
  });
});
