import { toISODate } from '@/domain/dates';
import { sleepMinutes } from '@/domain/sleep';
import type { SleepNight } from '@/domain/types';

const MAX_NIGHT_MIN = 16 * 60;

/**
 * "23:38" naar minuten sinds middernacht. Ook "23.38" en drie of vier cijfers zonder scheiding ("730" is 7:30,
 * "2330" is 23:30) tellen, want een cijfertoetsenbord op de iPhone heeft geen dubbele punt. Met een scheiding zijn
 * twee cijfers voor het uur verplicht; al het andere (7:05, 24:00, 12:60, 99) geeft null.
 */
export function parseClock(text: string): number | null {
  const match = /^(?:([01]\d|2[0-3])[:.]([0-5]\d)|([01]?\d|2[0-3])([0-5]\d))$/.exec(text.trim());
  if (!match) return null;
  return Number(match[1] ?? match[3]) * 60 + Number(match[2] ?? match[4]);
}

export const CLOCK_ERROR = 'Vul de tijden in als uu:mm, bijvoorbeeld 23:38';
export const LENGTH_ERROR = 'Die nacht duurt langer dan 16 uur of is nul minuten';

/**
 * Een nacht uit twee getypte tijden. Opstaan is op `wakeDay`; naar bed is de dag ervoor als die tijd later op de klok
 * staat dan opstaan (23:38 en 06:50), anders dezelfde dag (01:00 en 07:00).
 */
export function nightFromTimes(
  bed: string,
  wake: string,
  wakeDay: Date,
): { ok: true; night: SleepNight } | { ok: false; error: string } {
  const bedMin = parseClock(bed);
  const wakeMin = parseClock(wake);
  if (bedMin === null || wakeMin === null) return { ok: false, error: CLOCK_ERROR };
  const at = (dayOffset: number, minutes: number) =>
    new Date(wakeDay.getFullYear(), wakeDay.getMonth(), wakeDay.getDate() + dayOffset, Math.floor(minutes / 60), minutes % 60);
  const wakeAt = at(0, wakeMin);
  const bedAt = at(bedMin > wakeMin ? -1 : 0, bedMin);
  const minutes = sleepMinutes(bedAt.toISOString(), wakeAt.toISOString());
  if (minutes <= 0 || minutes > MAX_NIGHT_MIN) return { ok: false, error: LENGTH_ERROR };
  return {
    ok: true,
    night: { date: toISODate(wakeAt), bedAt: bedAt.toISOString(), wakeAt: wakeAt.toISOString(), minutes, source: 'handmatig' },
  };
}
