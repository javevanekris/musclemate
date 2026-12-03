import type { ISODate } from './types';

const WEEKDAYS = ['zo', 'ma', 'di', 'wo', 'do', 'vr', 'za'];
const WEEKDAYS_LONG = ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag'];
const MONTHS = [
  'januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december',
];
const MONTHS_SHORT = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];

const pad = (n: number) => String(n).padStart(2, '0');

/** Lokale datum als 'YYYY-MM-DD'. */
export function toISODate(d: Date): ISODate {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function addDays(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
}

/** Maandag van de week van d, om 00:00 lokale tijd. */
export function startOfWeek(d: Date): Date {
  const back = (d.getDay() + 6) % 7;
  return addDays(d, -back);
}

/** ISO-8601 weeknummer. */
export function isoWeek(d: Date): number {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNum);
  const yearStart = Date.UTC(date.getUTCFullYear(), 0, 1);
  return Math.ceil(((date.getTime() - yearStart) / 86400000 + 1) / 7);
}

/** Korte weekdagnaam: ma, di, wo, do, vr, za, zo. */
export function weekdayNl(d: Date): string {
  return WEEKDAYS[d.getDay()];
}

/** Volledige weekdagnaam: maandag … zondag. */
export function weekdayLongNl(d: Date): string {
  return WEEKDAYS_LONG[d.getDay()];
}

/** Maandnaam: januari … december. */
export function monthNl(d: Date): string {
  return MONTHS[d.getMonth()];
}

/** Dag en korte maand: '26 nov', '5 mrt'. */
export function shortDateNl(d: Date): string {
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
}

/** Lokale tijd als 'HH:mm'. */
export function timeHM(d: Date): string {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
