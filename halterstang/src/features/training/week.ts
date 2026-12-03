import { addDays, startOfWeek, toISODate, weekdayLongNl, weekdayNl } from '@/domain/dates';
import type { Routine, Workout } from '@/domain/types';

import { capitalize, routineDay } from './text';

export type WeekDay = {
  date: Date;
  /** "ma" */
  label: string;
  /** "maandag" */
  long: string;
  today: boolean;
  /** Naam van de training die die dag gedaan is. */
  done: string | null;
  /** Naam van het schema dat op die dag staat. */
  planned: string | null;
};

/** Schemadag van een datum: 1 = maandag … 7 = zondag. */
export const weekdayOf = (d: Date) => ((d.getDay() + 6) % 7) + 1;

const localDay = (iso: string) => toISODate(new Date(iso));

/** Maandag tot en met zondag van de week van `now`. */
export function weekStrip(now: Date, workouts: Workout[], routines: Routine[]): WeekDay[] {
  const monday = startOfWeek(now);
  const today = toISODate(now);
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(monday, i);
    const iso = toISODate(date);
    const done = workouts.filter((w) => localDay(w.startedAt) === iso);
    return {
      date,
      label: weekdayNl(date),
      long: weekdayLongNl(date),
      today: iso === today,
      done: done.length ? done[done.length - 1].name : null,
      planned: routines.find((r) => r.weekday === i + 1)?.name ?? null,
    };
  });
}

/** Aantal trainingen in de week (maandag tot en met zondag) van `now`. */
export function workoutsThisWeek(now: Date, workouts: Workout[]): number {
  const from = toISODate(startOfWeek(now));
  const to = toISODate(addDays(startOfWeek(now), 7));
  return workouts.filter((w) => {
    const day = localDay(w.startedAt);
    return day >= from && day < to;
  }).length;
}

/**
 * Het schema dat het overzicht uitlicht: dat van de lopende training ("Bezig"), anders het eerstvolgende
 * op de kalender vanaf vandaag, anders het eerste schema zonder dag.
 */
export function featuredRoutine(
  routines: Routine[],
  now: Date,
  activeRoutineId?: string | null,
): { routine: Routine; when: string } | null {
  const active = activeRoutineId ? routines.find((r) => r.id === activeRoutineId) : undefined;
  if (active) return { routine: active, when: 'Bezig' };
  const today = weekdayOf(now);
  for (let k = 0; k < 7; k++) {
    const day = ((today - 1 + k) % 7) + 1;
    const routine = routines.find((r) => r.weekday === day);
    if (routine) return { routine, when: k === 0 ? 'Vandaag' : k === 1 ? 'Morgen' : capitalize(routineDay(day)) };
  }
  return routines.length ? { routine: routines[0], when: '' } : null;
}

/** De laatst opgeslagen training die vandaag begon, of null. */
export function trainedToday(now: Date, workouts: Workout[]): Workout | null {
  const today = toISODate(now);
  for (let i = workouts.length - 1; i >= 0; i--) {
    if (localDay(workouts[i].startedAt) === today) return workouts[i];
  }
  return null;
}

/**
 * Het schema voor nog een training: het eerstvolgende dat vandaag nog niet gedaan is. Is alles vandaag al
 * gedaan, dan gewoon het uitgelichte schema.
 */
export function nextRoutine(
  routines: Routine[],
  now: Date,
  workouts: Workout[],
): { routine: Routine; when: string } | null {
  const today = toISODate(now);
  const doneToday = new Set(workouts.filter((w) => localDay(w.startedAt) === today).map((w) => w.routineId));
  return featuredRoutine(routines.filter((r) => !doneToday.has(r.id)), now) ?? featuredRoutine(routines, now);
}
