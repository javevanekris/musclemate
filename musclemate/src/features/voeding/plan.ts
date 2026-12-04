import { monthNl, toISODate, weekdayLongNl } from '@/domain/dates';
import type { PlannedMeal } from '@/domain/types';

/**
 * Een datum 'YYYY-MM-DD' uit de route als lokale datum om 00:00. Onzin en niet-bestaande dagen (2026-02-30) geven
 * null; een route kan ook een lijst geven als de parameter twee keer voorkomt, dan telt de eerste.
 */
export function dateFromParam(param: string | string[] | undefined): Date | null {
  const text = Array.isArray(param) ? param[0] : param;
  const m = text ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(text) : null;
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return toISODate(d) === text ? d : null;
}

/** Wat er voor een dag gepland staat, in de volgorde van inplannen. */
export function plannedOn(planned: PlannedMeal[], date: string): PlannedMeal[] {
  return planned.filter((p) => p.date === date);
}

/** "maandag 7 december". */
export function dayLong(d: Date): string {
  return `${weekdayLongNl(d)} ${d.getDate()} ${monthNl(d)}`;
}
