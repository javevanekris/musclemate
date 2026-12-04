import { nl } from '@/domain/format';

type Week = { count: number; minutes: number; kcal: number };

/** "Deze week 2 keer, 65 min, 540 kcal", of dat er nog niets is. */
export function cardioWeekText(week: Week): string {
  if (week.count === 0) return 'Deze week nog geen cardio';
  return `Deze week ${week.count} keer, ${nl(week.minutes)} min, ${nl(week.kcal)} kcal`;
}

/** De korte vorm voor de regel op het trainingsoverzicht. */
export function cardioWeekShort(week: Week): string {
  return week.count === 0 ? 'Nog niet deze week' : `${week.count} keer, ${nl(week.minutes)} min deze week`;
}
