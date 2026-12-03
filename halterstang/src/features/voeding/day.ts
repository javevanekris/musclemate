import { addDays, startOfWeek, toISODate, weekdayLongNl, weekdayNl } from '@/domain/dates';
import { sumMacros } from '@/domain/nutrition';
import type { Macros, MealEntry } from '@/domain/types';

/** De maaltijden van één dag, op tijd gesorteerd. */
export function entriesOn(entries: MealEntry[], date: string): MealEntry[] {
  return entries.filter((e) => e.date === date).sort((a, b) => a.time.localeCompare(b.time));
}

export type WeekDay = {
  date: Date;
  short: string;
  long: string;
  today: boolean;
  /** Totaal van de dag; null zonder maaltijden. */
  total: Macros | null;
};

export type WeekSummary = {
  /** Maandag tot en met zondag. */
  days: WeekDay[];
  /** Gemiddelde over de volledige dagen (voor vandaag) met maaltijden. */
  average: { kcal: number; protein: number; from: Date; to: Date } | null;
};

export function weekSummary(entries: MealEntry[], now: Date): WeekSummary {
  const monday = startOfWeek(now);
  const todayIso = toISODate(now);
  const days: WeekDay[] = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(monday, i);
    const list = entries.filter((e) => e.date === toISODate(date));
    return {
      date,
      short: weekdayNl(date),
      long: weekdayLongNl(date),
      today: toISODate(date) === todayIso,
      total: list.length ? sumMacros(list) : null,
    };
  });
  const done = days.filter((d) => toISODate(d.date) < todayIso && d.total);
  const average = done.length
    ? {
        kcal: Math.round(done.reduce((s, d) => s + (d.total as Macros).kcal, 0) / done.length),
        protein: Math.round(done.reduce((s, d) => s + (d.total as Macros).protein, 0) / done.length),
        from: done[0].date,
        to: done[done.length - 1].date,
      }
    : null;
  return { days, average };
}
