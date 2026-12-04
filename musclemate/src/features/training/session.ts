import type { ID, LoggedSet, Routine, RoutineItem, Workout } from '@/domain/types';

/**
 * Rust tussen sets: die van het schema van de training, anders die uit de instellingen. Een ontbrekende of
 * negatieve waarde (oude opslag) valt ook terug op de instellingen.
 */
export function restSecFor(routine: Routine | undefined, settingsRestSec: number): number {
  const own = routine?.restSec;
  return typeof own === 'number' && Number.isFinite(own) && own >= 0 ? own : settingsRestSec;
}

/** Eén geplande set uit een schema. setNumber telt vanaf 1 binnen de schemaregel. */
export type PlannedSet = {
  exerciseId: ID;
  itemIndex: number;
  setNumber: number;
  setsTotal: number;
  reps: number;
  weightKg: number;
};

/** Gelogde sets per oefening, om in schemavolgorde af te strepen. */
function countByExercise(logged: LoggedSet[]): Map<ID, number> {
  const counts = new Map<ID, number>();
  for (const s of logged) counts.set(s.exerciseId, (counts.get(s.exerciseId) ?? 0) + 1);
  return counts;
}

/** Hoeveel sets van elke schemaregel al gedaan zijn; een oefening die vaker voorkomt vult eerst de eerste regel. */
function doneByItem(items: RoutineItem[], logged: LoggedSet[]): number[] {
  const left = countByExercise(logged);
  return items.map((item) => {
    const have = left.get(item.exerciseId) ?? 0;
    const used = Math.min(have, item.sets);
    left.set(item.exerciseId, have - used);
    return used;
  });
}

/** De volgende set volgens het schema, of null als alle geplande sets gedaan zijn. */
export function nextPlannedSet(items: RoutineItem[], logged: LoggedSet[]): PlannedSet | null {
  const done = doneByItem(items, logged);
  const itemIndex = items.findIndex((item, i) => done[i] < item.sets);
  if (itemIndex === -1) return null;
  const item = items[itemIndex];
  return {
    exerciseId: item.exerciseId,
    itemIndex,
    setNumber: done[itemIndex] + 1,
    setsTotal: item.sets,
    reps: item.reps,
    weightKg: item.weightKg,
  };
}

/** Aantal schemaregels waarvan alle sets gedaan zijn. */
export function itemsDone(items: RoutineItem[], logged: LoggedSet[]): number {
  const done = doneByItem(items, logged);
  return items.filter((item, i) => done[i] >= item.sets).length;
}

/** De sets van een oefening uit de laatste afgeronde training waarin ze voorkwam; leeg als die er niet is. */
export function previousSessionSets(workouts: Workout[], exerciseId: ID): LoggedSet[] {
  for (let i = workouts.length - 1; i >= 0; i--) {
    const sets = workouts[i].sets.filter((s) => s.exerciseId === exerciseId);
    if (sets.length > 0) return sets;
  }
  return [];
}

/** Beginwaarden voor een set: dezelfde set van de vorige sessie als die er was, anders het plan. */
export function startValues(planned: PlannedSet, previous: LoggedSet[]): { weightKg: number; reps: number } {
  const same = previous[planned.setNumber - 1];
  return same ? { weightKg: same.weightKg, reps: same.reps } : { weightKg: planned.weightKg, reps: planned.reps };
}
