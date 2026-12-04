import { advice, beats, bestSet, epley1RM, recordsByExercise, volumeKg, workoutEnd } from '../strength';
import type { Workout } from '../types';

const s = (w: number, r: number, id = 'bank') => ({ exerciseId: id, weightKg: w, reps: r, doneAt: '2026-12-03T18:00:00.000Z' });

describe('strength', () => {
  it('epley1RM', () => {
    expect(epley1RM(70, 8)).toBeCloseTo(88.67, 2);
    expect(epley1RM(100, 1)).toBe(100);
    // Een mislukte poging zonder herhalingen is geen maximum.
    expect(epley1RM(100, 0)).toBe(0);
  });
  it('volumeKg', () => {
    expect(volumeKg([s(70, 8), s(70, 8), s(70, 7), s(70, 8)])).toBe(2170);
  });
  it('bestSet', () => {
    expect(bestSet([s(65, 10), s(70, 7), s(70, 8)])).toEqual(s(70, 8));
    expect(bestSet([])).toBeNull();
  });
  it('advice', () => {
    const item = { exerciseId: 'bank', sets: 4, reps: 8, weightKg: 70 };
    expect(advice(item, [s(70, 8), s(70, 8), s(70, 7), s(70, 8)], 2.5)).toEqual({ action: 'blijf', nextKg: 70 });
    expect(advice(item, [s(70, 8), s(70, 8), s(70, 8), s(70, 8)], 2.5)).toEqual({ action: 'omhoog', nextKg: 72.5 });
    expect(advice(item, [s(72.5, 9), s(70, 8), s(70, 8), s(70, 8)], 2.5).action).toBe('omhoog');
    expect(advice(item, [s(65, 12), s(65, 12), s(65, 12), s(65, 12)], 2.5).action).toBe('blijf');
  });
  it('recordsByExercise', () => {
    const w = (sets: ReturnType<typeof s>[]): Workout => ({ id: 'w', routineId: null, name: 'x', startedAt: '', finishedAt: null, sets });
    const r = recordsByExercise([w([s(70, 8), s(60, 5, 'rug')]), w([s(75, 5), s(60, 8, 'rug')])]);
    expect(r.bank).toEqual(s(70, 8));
    expect(r.rug).toEqual(s(60, 8, 'rug'));
  });
  it('recordsByExercise slaat cardio over', () => {
    const block = { exerciseId: 'cardio-fiets', weightKg: 0, reps: 0, doneAt: '2026-12-03T18:30:00.000Z', cardio: { kind: 'fietsen' as const, intensity: 'gemiddeld' as const, minutes: 20, kcal: 200 } };
    const workout: Workout = { id: 'w', routineId: null, name: 'x', startedAt: '', finishedAt: null, sets: [s(70, 8), block] };
    expect(Object.keys(recordsByExercise([workout]))).toEqual(['bank']);
  });
  it('recordsByExercise houdt bij een gelijk geschat maximum de vroegste set', () => {
    const w = (sets: ReturnType<typeof s>[]): Workout => ({ id: 'w', routineId: null, name: 'x', startedAt: '', finishedAt: null, sets });
    const early = { ...s(70, 8), doneAt: '2026-11-26T18:00:00.000Z' };
    const late = { ...s(70, 8), doneAt: '2026-12-03T18:00:00.000Z' };
    expect(recordsByExercise([w([early]), w([late])]).bank).toEqual(early);
    expect(recordsByExercise([w([late]), w([early])]).bank).toEqual(early);
  });
});

describe('gevonden bugs', () => {
  const at = (doneAt: string, weightKg: number, reps: number) => ({ exerciseId: 'dips', weightKg, reps, doneAt });
  const wo = (set: ReturnType<typeof at>): Workout => ({
    id: set.doneAt, routineId: null, name: 'Push B', startedAt: set.doneAt, finishedAt: set.doneAt, sets: [set],
  });

  it('een poging zonder herhalingen wordt geen beste set', () => {
    expect(bestSet([s(70, 8), s(90, 0)])).toEqual(s(70, 8));
  });

  it('zonder gewicht wint de set met de meeste herhalingen', () => {
    const first = at('2026-11-01T18:00:00.000Z', 0, 8);
    const later = at('2026-12-01T18:00:00.000Z', 0, 15);
    expect(beats(later, first)).toBe(true);
    expect(beats(first, later)).toBe(false);
    expect(bestSet([first, later])).toEqual(later);
    expect(recordsByExercise([wo(first), wo(later)]).dips).toEqual(later);
    // Met gewicht blijft het geschatte maximum de maat.
    expect(beats(at('2026-12-02T18:00:00.000Z', 10, 5), later)).toBe(true);
  });

  it('workoutEnd: wie pas veel later opslaat krijgt de laatste set als eindtijd', () => {
    const last = new Date(2026, 11, 3, 18, 50);
    const sets = [at(new Date(2026, 11, 3, 18, 10).toISOString(), 0, 8), at(last.toISOString(), 0, 8)];
    expect(workoutEnd(sets, new Date(2026, 11, 3, 19, 5))).toEqual(new Date(2026, 11, 3, 19, 5));
    expect(workoutEnd(sets, new Date(2026, 11, 4, 7, 0))).toEqual(last);
    expect(workoutEnd([], new Date(2026, 11, 4, 7, 0))).toEqual(new Date(2026, 11, 4, 7, 0));
  });
});
