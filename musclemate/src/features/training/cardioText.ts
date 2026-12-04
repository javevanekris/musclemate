import type { CardioWeek } from '@/domain/cardio';
import { nl } from '@/domain/format';

/** De stand van de week tegen het weekdoel: "80 van 120 min". Zonder weekdoel alleen de minuten. */
export function cardioGoalText(week: CardioWeek, goalMin: number): string {
  return goalMin > 0 ? `${nl(week.minutes)} van ${nl(goalMin)} min` : `${nl(week.minutes)} min`;
}
