import { advice, bestSet, epley1RM, recordsByExercise, volumeKg } from '../strength';
import type { Workout } from '../types';

const s = (w: number, r: number, id = 'bank') => ({ exerciseId: id, weightKg: w, reps: r, doneAt: '2026-12-03T18:00:00.000Z' });

describe('strength', () => {
  it('epley1RM', () => {
    expect(epley1RM(70, 8)).toBeCloseTo(88.67, 2);
    expect(epley1RM(100, 1)).toBe(100);
    expect(epley1RM(100, 0)).toBe(100);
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
  it('recordsByExercise houdt bij een gelijk geschat maximum de vroegste set', () => {
    const w = (sets: ReturnType<typeof s>[]): Workout => ({ id: 'w', routineId: null, name: 'x', startedAt: '', finishedAt: null, sets });
    const early = { ...s(70, 8), doneAt: '2026-11-26T18:00:00.000Z' };
    const late = { ...s(70, 8), doneAt: '2026-12-03T18:00:00.000Z' };
    expect(recordsByExercise([w([early]), w([late])]).bank).toEqual(early);
    expect(recordsByExercise([w([late]), w([early])]).bank).toEqual(early);
  });
});
