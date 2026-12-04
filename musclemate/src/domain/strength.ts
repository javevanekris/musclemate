import type { ID, LoggedSet, RoutineItem, Workout } from './types';

/** Geschat 1RM volgens Epley; bij 1 herhaling of minder is dat het gewicht zelf. */
export function epley1RM(weightKg: number, reps: number): number {
  return reps <= 1 ? weightKg : weightKg * (1 + reps / 30);
}

export function volumeKg(sets: LoggedSet[]): number {
  return sets.reduce((sum, s) => sum + s.weightKg * s.reps, 0);
}

/** De set met het hoogste geschatte 1RM; bij gelijke stand de eerste. */
export function bestSet(sets: LoggedSet[]): LoggedSet | null {
  let best: LoggedSet | null = null;
  for (const s of sets) {
    if (best === null || epley1RM(s.weightKg, s.reps) > epley1RM(best.weightKg, best.reps)) best = s;
  }
  return best;
}

/** Omhoog zodra minstens item.sets sets op item.weightKg of zwaarder alle item.reps haalden. */
export function advice(
  item: RoutineItem,
  done: LoggedSet[],
  incrementKg: number,
): { action: 'omhoog' | 'blijf'; nextKg: number } {
  const hit = done.filter((s) => s.weightKg >= item.weightKg && s.reps >= item.reps).length;
  return hit >= item.sets
    ? { action: 'omhoog', nextKg: item.weightKg + incrementKg }
    : { action: 'blijf', nextKg: item.weightKg };
}

/** Beste set per oefening over alle workouts (op geschat 1RM); bij gelijkstand de vroegste. */
export function recordsByExercise(workouts: Workout[]): Record<ID, LoggedSet> {
  const records: Record<ID, LoggedSet> = {};
  for (const w of workouts) {
    for (const s of w.sets) {
      const current = records[s.exerciseId];
      if (!current) {
        records[s.exerciseId] = s;
        continue;
      }
      const diff = epley1RM(s.weightKg, s.reps) - epley1RM(current.weightKg, current.reps);
      // Bij gelijkstand blijft de datum waarop het record voor het eerst gehaald is.
      if (diff > 0 || (diff === 0 && s.doneAt < current.doneAt)) records[s.exerciseId] = s;
    }
  }
  return records;
}
