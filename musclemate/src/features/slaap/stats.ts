import { addDays, isoWeek, startOfWeek, toISODate, weekdayLongNl, weekdayNl } from '@/domain/dates';
import { averageMinutes } from '@/domain/sleep';
import type { ISODate, SleepNight } from '@/domain/types';

import { parseClock } from './clock';

const pad = (n: number) => String(n).padStart(2, '0');

/** Lokale datum uit 'YYYY-MM-DD'. */
export function dayOf(date: ISODate): Date {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Minuten sinds middernacht als 'uu:mm'. */
export function clockText(minutesOfDay: number): string {
  const m = ((Math.round(minutesOfDay) % 1440) + 1440) % 1440;
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
}

const MIDDAY = 12 * 60;

/** Bedtijd als minuten sinds middernacht, met tijden na middernacht en vóór de middag bij de avond ervoor (00:12 telt als 24:12). */
export function eveningMinutes(minutesOfDay: number): number {
  return minutesOfDay < MIDDAY ? minutesOfDay + 1440 : minutesOfDay;
}

const localMinutes = (iso: string) => {
  const d = new Date(iso);
  return d.getHours() * 60 + d.getMinutes();
};

/** De nachten van de laatste `days` dagen tot en met vandaag (op datum van opstaan). */
export function nightsIn(nights: SleepNight[], now: Date, days: number): SleepNight[] {
  const from = toISODate(addDays(now, -(days - 1)));
  const to = toISODate(now);
  return nights.filter((n) => n.date >= from && n.date <= to);
}

export type SleepStats = {
  count: number;
  averageMin: number;
  averageBed: string;
  earliestBed: string;
  latestBed: string;
  averageWake: string;
  goalNights: number;
  /** Nachten waarin je later naar bed ging dan je doel. */
  lateNights: number;
};

/** Cijfers over de laatste `days` dagen; null zonder nachten. */
export function sleepStats(nights: SleepNight[], now: Date, days: number, bedtimeGoal: string, goalMin: number): SleepStats | null {
  const list = nightsIn(nights, now, days);
  if (list.length === 0) return null;
  const beds = list.map((n) => eveningMinutes(localMinutes(n.bedAt)));
  const wakes = list.map((n) => localMinutes(n.wakeAt));
  const goalBedRaw = parseClock(bedtimeGoal);
  const goalBed = goalBedRaw === null ? null : eveningMinutes(goalBedRaw);
  const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;
  return {
    count: list.length,
    averageMin: averageMinutes(list),
    averageBed: clockText(mean(beds)),
    earliestBed: clockText(Math.min(...beds)),
    latestBed: clockText(Math.max(...beds)),
    averageWake: clockText(mean(wakes)),
    goalNights: list.filter((n) => n.minutes >= goalMin).length,
    lateNights: goalBed === null ? 0 : beds.filter((b) => b > goalBed).length,
  };
}

export type WeekBar = { label: string; value: number | null; highlight: boolean };

/** Gemiddelde slaap per week (maandag tot zondag) voor de laatste `weeks` weken; value null zonder nachten. */
export function weekBars(nights: SleepNight[], now: Date, weeks: number): WeekBar[] {
  const bars: WeekBar[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const start = addDays(startOfWeek(now), -7 * i);
    const from = toISODate(start);
    const to = toISODate(addDays(start, 6));
    const inWeek = nights.filter((n) => n.date >= from && n.date <= to);
    bars.push({
      label: `week ${isoWeek(start)}`,
      value: inWeek.length ? averageMinutes(inWeek) : null,
      highlight: i === 0,
    });
  }
  return bars;
}

export type DayBar = { label: string; value: number | null; highlight: boolean };

/** Slaap per dag voor de laatste 7 dagen tot en met vandaag. */
export function dayBars(nights: SleepNight[], now: Date): DayBar[] {
  const byDate = new Map(nights.map((n) => [n.date, n]));
  return Array.from({ length: 7 }, (_, i) => {
    const day = addDays(now, i - 6);
    const night = byDate.get(toISODate(day));
    return { label: weekdayNl(day), value: night ? night.minutes : null, highlight: i === 6 };
  });
}

/** Uren van een doel: 480 wordt "8", 450 wordt "7,5". */
export function hoursText(minutes: number): string {
  const h = minutes / 60;
  return Number.isInteger(h) ? String(h) : h.toFixed(1).replace('.', ',');
}

/** "Naar bed, gisteren": de dag waarop je echt naar bed ging. Na middernacht naar bed is vannacht, niet gisteren. */
export function bedLabel(bedAt: string, now: Date): string {
  const bed = new Date(bedAt);
  const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const daysAgo = Math.round((midnight(now) - midnight(bed)) / 86400000);
  if (daysAgo === 0) return 'Naar bed, vannacht';
  if (daysAgo === 1) return 'Naar bed, gisteren';
  return `Naar bed, ${weekdayLongNl(bed)}`;
}
