import type { ID, LoggedSet, RoutineItem, Workout } from './types';

/** Geschat 1RM volgens Epley; bij 1 herhaling is dat het gewicht zelf. Een poging zonder herhalingen is geen maximum: 0. */
export function epley1RM(weightKg: number, reps: number): number {
  if (reps < 1) return 0;
  return reps === 1 ? weightKg : weightKg * (1 + reps / 30);
}

/**
 * Is `a` een betere set dan `b`? De maat is het geschatte 1RM. Zonder gewicht (lichaamsgewicht) is dat voor elke set 0,
 * dus daar telt het aantal herhalingen.
 */
export function beats(a: LoggedSet, b: LoggedSet): boolean {
  const diff = epley1RM(a.weightKg, a.reps) - epley1RM(b.weightKg, b.reps);
  if (diff !== 0) return diff > 0;
  return a.weightKg === 0 && b.weightKg === 0 && a.reps > b.reps;
}

/** Na zoveel minuten zonder nieuwe set geldt de training als voorbij. */
const IDLE_END_MIN = 30;

/**
 * Het einde van een training. Wie pas lang na de laatste set opslaat (de telefoon ging de zak in en Opslaan volgde de
 * volgende ochtend) krijgt de tijd van die laatste set, anders zou de training uren hebben geduurd.
 */
export function workoutEnd(sets: LoggedSet[], now: Date): Date {
  let last: number | null = null;
  for (const s of sets) {
    const t = new Date(s.doneAt).getTime();
    if (last === null || t > last) last = t;
  }
  return last !== null && now.getTime() - last > IDLE_END_MIN * 60000 ? new Date(last) : now;
}

export function volumeKg(sets: LoggedSet[]): number {
  return sets.reduce((sum, s) => sum + s.weightKg * s.reps, 0);
}

/** De beste set (zie `beats`); bij gelijke stand de eerste. */
export function bestSet(sets: LoggedSet[]): LoggedSet | null {
  let best: LoggedSet | null = null;
  for (const s of sets) {
    if (best === null || beats(s, best)) best = s;
  }
  return best;
}

/** Omhoog zodra minstens item.sets sets op item.weightKg of zwaarder alle item.reps haalden. */
/** Voor krachtoefeningen; een cardio-onderdeel krijgt geen advies. */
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

/** Beste set per oefening over alle workouts (zie `beats`); bij gelijkstand de vroegste. */
export function recordsByExercise(workouts: Workout[]): Record<ID, LoggedSet> {
  const records: Record<ID, LoggedSet> = {};
  for (const w of workouts) {
    for (const s of w.sets) {
      // Cardio kent geen beste set.
      if (s.cardio) continue;
      const current = records[s.exerciseId];
      if (!current) {
        records[s.exerciseId] = s;
        continue;
      }
      // Bij gelijkstand blijft de datum waarop het record voor het eerst gehaald is.
      if (beats(s, current) || (!beats(current, s) && s.doneAt < current.doneAt)) records[s.exerciseId] = s;
    }
  }
  return records;
}
