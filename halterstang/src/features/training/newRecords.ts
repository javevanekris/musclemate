import { nl } from '@/domain/format';
import { bestSet, epley1RM, recordsByExercise } from '@/domain/strength';
import type { ID, LoggedSet, Workout } from '@/domain/types';

import { weightText } from './text';

export type NewRecord = { exerciseId: ID; set: LoggedSet; previous: LoggedSet };

const e1rm = (s: LoggedSet) => epley1RM(s.weightKg, s.reps);

/**
 * Records in `sets` ten opzichte van `earlier`: per oefening de beste set (geschat 1RM) als die het eerdere
 * record verslaat. Een oefening zonder eerder record telt niet mee, anders is elke eerste training een record.
 */
export function newRecords(sets: LoggedSet[], earlier: Workout[]): NewRecord[] {
  const before = recordsByExercise(earlier);
  const order: ID[] = [];
  for (const s of sets) if (!order.includes(s.exerciseId)) order.push(s.exerciseId);
  const found: NewRecord[] = [];
  for (const exerciseId of order) {
    const best = bestSet(sets.filter((s) => s.exerciseId === exerciseId));
    const previous = before[exerciseId];
    if (best && previous && e1rm(best) > e1rm(previous)) found.push({ exerciseId, set: best, previous });
  }
  return found;
}

/** "Bankdrukken: 72,5 kg × 8, geschat maximum 92 kg, was 89 kg." */
export function recordText(r: NewRecord, name: string): string {
  return `${name}: ${weightText(r.set.weightKg)} × ${r.set.reps}, geschat maximum ${nl(e1rm(r.set))} kg, was ${nl(e1rm(r.previous))} kg.`;
}
