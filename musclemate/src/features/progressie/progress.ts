import { validFat } from '@/domain/bodycomp';
import { isoWeek } from '@/domain/dates';
import type { Exercise, ID, WeightEntry, Workout } from '@/domain/types';

const DAY_MS = 86400000;

/** Metingen van de laatste `weeks` weken tot nu, van oud naar nieuw. */
export function windowEntries(weights: WeightEntry[], now: Date, weeks: number): WeightEntry[] {
  const to = now.getTime();
  const from = to - weeks * 7 * DAY_MS;
  return weights
    .filter((w) => {
      const t = new Date(w.at).getTime();
      return t >= from && t <= to;
    })
    .sort((a, b) => a.at.localeCompare(b.at));
}

/** Verschil tussen de laatste en de eerste meting; null bij minder dan twee. */
export function change(values: number[]): number | null {
  return values.length < 2 ? null : values[values.length - 1] - values[0];
}

/** Vetpercentages (alleen betrouwbare, 3 tot 60) uit de metingen, van oud naar nieuw. */
export function fatValues(entries: WeightEntry[]): number[] {
  return entries.map((w) => w.fatPct).filter(validFat);
}

export type StrengthRow = { exerciseId: ID; name: string; fromKg: number; toKg: number; deltaKg: number };

/**
 * Zwaarste set per oefening: het zwaarste gewicht van de eerste en van de laatste training in de periode.
 * Alleen oefeningen met minstens twee trainingen en een verschil; grootste winst eerst.
 */
export function strengthProgress(
  workouts: Workout[],
  exercises: Exercise[],
  now: Date,
  weeks: number,
): { rows: StrengthRow[]; fromWeek: number | null; toWeek: number | null } {
  const to = now.getTime();
  const from = to - weeks * 7 * DAY_MS;
  const inWindow = workouts
    .filter((w) => {
      const t = new Date(w.startedAt).getTime();
      return t >= from && t <= to;
    })
    .sort((a, b) => a.startedAt.localeCompare(b.startedAt));

  const tops = new Map<ID, { startedAt: string; topKg: number }[]>();
  for (const w of inWindow) {
    const perExercise = new Map<ID, number>();
    for (const s of w.sets) perExercise.set(s.exerciseId, Math.max(perExercise.get(s.exerciseId) ?? 0, s.weightKg));
    for (const [id, topKg] of perExercise) tops.set(id, [...(tops.get(id) ?? []), { startedAt: w.startedAt, topKg }]);
  }

  const rows: StrengthRow[] = [];
  let first: string | null = null;
  let last: string | null = null;
  for (const [exerciseId, list] of tops) {
    if (list.length < 2) continue;
    const fromKg = list[0].topKg;
    const toKg = list[list.length - 1].topKg;
    if (toKg === fromKg) continue;
    rows.push({
      exerciseId,
      name: exercises.find((e) => e.id === exerciseId)?.name ?? exerciseId,
      fromKg,
      toKg,
      deltaKg: toKg - fromKg,
    });
    if (first === null || list[0].startedAt < first) first = list[0].startedAt;
    if (last === null || list[list.length - 1].startedAt > last) last = list[list.length - 1].startedAt;
  }
  rows.sort((a, b) => b.deltaKg - a.deltaKg || a.name.localeCompare(b.name, 'nl'));
  return {
    rows,
    fromWeek: first ? isoWeek(new Date(first)) : null,
    toWeek: last ? isoWeek(new Date(last)) : null,
  };
}
