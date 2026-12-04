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

/** Een tijdstip tegenover nu: '07:05' voor vandaag, 'gisteren 22:10', en daarvoor '26 nov 09:00'. */
export function sinceNl(at: Date, now: Date): string {
  const time = timeHM(at);
  if (toISODate(at) === toISODate(now)) return time;
  return toISODate(at) === toISODate(addDays(now, -1)) ? `gisteren ${time}` : `${shortDateNl(at)} ${time}`;
}

/** Lokale middernacht van een 'YYYY-MM-DD'. */
export function fromISODate(iso: ISODate): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Een datum voor een invoerveld: '3-12-2026'. */
export function dateNl(iso: ISODate): string {
  const d = fromISODate(iso);
  return `${d.getDate()}-${d.getMonth() + 1}-${d.getFullYear()}`;
}

/** Leest '3-12-2026', '03/12/2026' of '3.12.2026'. Een datum die niet bestaat geeft null. */
export function parseDateNl(text: string): ISODate | null {
  const m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(text.trim());
  if (!m) return null;
  const [day, month, year] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const d = new Date(year, month - 1, day);
  return d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day ? toISODate(d) : null;
}

/** Hele dagen van a naar b; negatief als b eerder is. */
export function daysBetween(a: ISODate, b: ISODate): number {
  return Math.round((fromISODate(b).getTime() - fromISODate(a).getTime()) / 86400000);
}

/** Een dag om te lezen: '3 dec', met het jaar erbij als dat een ander jaar is dan nu. */
export function dayNl(iso: ISODate, now: Date): string {
  const d = fromISODate(iso);
  return d.getFullYear() === now.getFullYear() ? shortDateNl(d) : `${shortDateNl(d)} ${d.getFullYear()}`;
}

/** Lokale tijd als 'HH:mm'. */
export function timeHM(d: Date): string {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
