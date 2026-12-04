import { DEFAULT_CARDIO_MIN } from '@/domain/cardio';
import type { ID, Intensity, LoggedSet, Routine, RoutineItem, Workout } from '@/domain/types';

/**
 * Rust tussen sets: die van het schema van de training, anders die uit de instellingen. Een ontbrekende of
 * negatieve waarde (oude opslag) valt ook terug op de instellingen.
 */
export function restSecFor(routine: Routine | undefined, settingsRestSec: number): number {
  const own = routine?.restSec;
  return typeof own === 'number' && Number.isFinite(own) && own >= 0 ? own : settingsRestSec;
}

/**
 * Eén geplande set uit een schema. setNumber telt vanaf 1 binnen de schemaregel; exerciseSet telt vanaf 1 over alle
 * regels met deze oefening, voor een oefening die vaker in het schema staat.
 */
export type PlannedSet = {
  exerciseId: ID;
  itemIndex: number;
  setNumber: number;
  exerciseSet: number;
  setsTotal: number;
  reps: number;
  weightKg: number;
  /** Alleen bij cardio: de geplande minuten. */
  minutes?: number;
};

/**
 * De gelogde sets per schemaregel. Een oefening die vaker voorkomt vult eerst de eerste regel; sets boven het plan
 * horen bij de laatste regel van die oefening.
 */
export function setsByItem(items: RoutineItem[], logged: LoggedSet[]): LoggedSet[][] {
  const left = new Map<ID, LoggedSet[]>();
  for (const s of logged) left.set(s.exerciseId, [...(left.get(s.exerciseId) ?? []), s]);
  const lastRow = new Map<ID, number>();
  items.forEach((item, i) => lastRow.set(item.exerciseId, i));
  return items.map((item, i) => {
    const have = left.get(item.exerciseId) ?? [];
    const take = lastRow.get(item.exerciseId) === i ? have.length : Math.min(have.length, item.sets);
    left.set(item.exerciseId, have.slice(take));
    return have.slice(0, take);
  });
}

/** Hoeveel geplande sets van elke schemaregel al gedaan zijn. */
function doneByItem(items: RoutineItem[], logged: LoggedSet[]): number[] {
  return setsByItem(items, logged).map((sets, i) => Math.min(sets.length, items[i].sets));
}

/** De volgende set volgens het schema, of null als alle geplande sets gedaan zijn. */
export function nextPlannedSet(items: RoutineItem[], logged: LoggedSet[]): PlannedSet | null {
  const done = doneByItem(items, logged);
  const itemIndex = items.findIndex((item, i) => done[i] < item.sets);
  if (itemIndex === -1) return null;
  const item = items[itemIndex];
  const earlier = items.slice(0, itemIndex).filter((other) => other.exerciseId === item.exerciseId);
  return {
    exerciseId: item.exerciseId,
    itemIndex,
    setNumber: done[itemIndex] + 1,
    exerciseSet: earlier.reduce((sum, other) => sum + other.sets, 0) + done[itemIndex] + 1,
    setsTotal: item.sets,
    reps: item.reps,
    weightKg: item.weightKg,
    ...(item.minutes !== undefined ? { minutes: item.minutes } : {}),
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

/**
 * Beginwaarden voor een set: dezelfde set van de vorige sessie als die er was, anders het plan. Vroeg het schema toen
 * een ander gewicht dan nu, dan is het schema sindsdien aangepast en gaat het plan voor.
 */
export function startValues(planned: PlannedSet, previous: LoggedSet[]): { weightKg: number; reps: number } {
  const same = previous[planned.exerciseSet - 1];
  const planChanged = same?.planKg !== undefined && same.planKg !== planned.weightKg;
  return same && !planChanged ? { weightKg: same.weightKg, reps: same.reps } : { weightKg: planned.weightKg, reps: planned.reps };
}

/** Beginwaarden voor een cardioblok: de minuten van het schema en de intensiteit van de vorige keer. */
export function cardioStart(planned: PlannedSet, previous: LoggedSet[]): { minutes: number; intensity: Intensity } {
  const last = previous.find((s) => s.cardio)?.cardio;
  return { minutes: planned.minutes ?? DEFAULT_CARDIO_MIN, intensity: last?.intensity ?? 'gemiddeld' };
}
