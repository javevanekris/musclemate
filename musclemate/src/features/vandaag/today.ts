import { shortDateNl, toISODate, weekdayLongNl, monthNl } from '@/domain/dates';
import { sumMacros } from '@/domain/nutrition';
import type { MealEntry, Routine, SleepNight, WeightEntry } from '@/domain/types';

import { byTime, latestEntry } from '../lichaam/body';
import { capitalize } from '../training/text';
import { weekdayOf } from '../training/week';

/** "Donderdag 3 december". */
export function dateTitle(now: Date): string {
  return `${capitalize(weekdayLongNl(now))} ${now.getDate()} ${monthNl(now)}`;
}

export type KcalSummary = {
  eaten: number;
  /** Wat er over is, of hoeveel erboven (altijd positief; `over` zegt welke van de twee). */
  left: number;
  over: boolean;
  /** 0..1 */
  fraction: number;
};

/** Gegeten kcal vandaag tegen het doel. Een doel van 0 geeft geen NaN. */
export function kcalSummary(entries: MealEntry[], goalKcal: number, now: Date): KcalSummary {
  const today = toISODate(now);
  const eaten = Math.round(sumMacros(entries.filter((e) => e.date === today)).kcal);
  const diff = goalKcal - eaten;
  const fraction = goalKcal > 0 ? Math.min(1, eaten / goalKcal) : eaten > 0 ? 1 : 0;
  return { eaten, left: Math.abs(diff), over: diff < 0, fraction };
}

/** Het schema dat op de weekdag van vandaag staat, of null. */
export function todayRoutine(routines: Routine[], now: Date): Routine | null {
  const day = weekdayOf(now);
  return routines.find((r) => r.weekday === day) ?? null;
}

/** De nacht waarin je vandaag bent opgestaan, of null. */
export function lastNight(nights: SleepNight[], now: Date): SleepNight | null {
  const today = toISODate(now);
  return nights.find((n) => n.date === today) ?? null;
}

/**
 * Hoever je van de eerste meting naar het doelgewicht bent (0..1), in beide richtingen. Null zonder doel of
 * zonder metingen; is het doel al de eerste meting, dan telt alleen "bereikt" (1) of niet (0).
 */
export function weightProgress(weights: WeightEntry[], goalKg: number | null): number | null {
  const latest = latestEntry(weights);
  if (goalKg === null || !latest) return null;
  const start = byTime(weights)[0].weightKg;
  const span = goalKg - start;
  if (Math.abs(span) < 0.05) return Math.abs(latest.weightKg - goalKg) < 0.05 ? 1 : 0;
  const fraction = (latest.weightKg - start) / span;
  return Number.isFinite(fraction) ? Math.min(1, Math.max(0, fraction)) : 0;
}

/** Wat er achter het gewicht staat: "kg vanochtend", "kg vandaag" of "kg op 26 nov". */
export function weightCaption(entry: WeightEntry, now: Date): string {
  const at = new Date(entry.at);
  const sameDay = toISODate(at) === toISODate(now);
  if (!sameDay) return `kg op ${shortDateNl(at)}`;
  return at.getHours() < 12 ? 'kg vanochtend' : 'kg vandaag';
}
