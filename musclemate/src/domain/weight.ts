import { addDays, startOfWeek, toISODate } from './dates';
import type { ISODate, WeightEntry } from './types';

const DAY_MS = 86400000;

/** Buiten deze grenzen is een lichaamsgewicht een meetfout: het wordt niet bewaard en niet getoond. */
export const MIN_WEIGHT_KG = 20;
export const MAX_WEIGHT_KG = 400;

export function plausibleWeight(weightKg: unknown): weightKg is number {
  return typeof weightKg === 'number' && Number.isFinite(weightKg) && weightKg >= MIN_WEIGHT_KG && weightKg <= MAX_WEIGHT_KG;
}
/** Sleutel voor "een meting in deze minuut" ('m:<minuten sinds 1970>'); NaN bij een onleesbaar tijdstip. */
export const minuteKey = (iso: string) => `m:${Math.floor(Date.parse(iso) / 60000)}`;

/** Korter dan dit zegt een trendlijn niets: twee metingen op één ochtend gaven anders honderden kilo's per week. */
const MIN_TREND_DAYS = 6;

/** Gemiddeld gewicht per week (maandag als begin), oplopend op datum. */
export function weeklyAverages(entries: WeightEntry[]): { weekStart: ISODate; avgKg: number; count: number }[] {
  const groups = new Map<ISODate, number[]>();
  for (const e of entries) {
    const key = toISODate(startOfWeek(new Date(e.at)));
    groups.set(key, [...(groups.get(key) ?? []), e.weightKg]);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([weekStart, list]) => ({
      weekStart,
      avgKg: list.reduce((s, w) => s + w, 0) / list.length,
      count: list.length,
    }));
}

function inWindow(entries: WeightEntry[], now: Date, days: number): WeightEntry[] {
  const to = now.getTime();
  const from = to - days * DAY_MS;
  return entries
    .filter((e) => {
      const t = new Date(e.at).getTime();
      return t >= from && t <= to;
    })
    .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
}

/**
 * Trend in kg per week: kleinste-kwadratenlijn door de metingen van de afgelopen `weeks` weken. Null bij minder dan twee
 * metingen of als de eerste en laatste minder dan zes dagen uit elkaar liggen.
 */
export function ratePerWeek(entries: WeightEntry[], now: Date, weeks: number): number | null {
  const list = inWindow(entries, now, weeks * 7);
  if (list.length < 2) return null;
  const t0 = new Date(list[0].at).getTime();
  if (new Date(list[list.length - 1].at).getTime() - t0 < MIN_TREND_DAYS * DAY_MS) return null;
  const xs = list.map((e) => (new Date(e.at).getTime() - t0) / (7 * DAY_MS));
  const ys = list.map((e) => e.weightKg);
  const n = list.length;
  const mx = xs.reduce((s, x) => s + x, 0) / n;
  const my = ys.reduce((s, y) => s + y, 0) / n;
  const sxx = xs.reduce((s, x) => s + (x - mx) ** 2, 0);
  if (sxx === 0) return null;
  const sxy = xs.reduce((s, x, i) => s + (x - mx) * (ys[i] - my), 0);
  return sxy / sxx;
}

/** Verwachte datum waarop het doelgewicht bereikt wordt, of null als de trend nul is of van het doel af wijst. */
export function forecast(currentKg: number, goalKg: number, rateKgPerWeek: number, from: Date): Date | null {
  const gap = goalKg - currentKg;
  if (rateKgPerWeek === 0 || gap * rateKgPerWeek < 0) return null;
  const days = Math.round((Math.abs(gap) / Math.abs(rateKgPerWeek)) * 7);
  return new Date(from.getFullYear(), from.getMonth(), from.getDate() + days);
}

/** Verschil tussen de laatste meting en de oudste meting binnen de afgelopen `days` dagen. */
export function deltaKg(entries: WeightEntry[], now: Date, days: number): number | null {
  const list = inWindow(entries, now, days);
  if (list.length < 2) return null;
  return list[list.length - 1].weightKg - list[0].weightKg;
}

/** De laatste meting op tijdstip, ook als de lijst niet gesorteerd is. */
export function latestEntry(entries: WeightEntry[]): WeightEntry | null {
  return entries.reduce<WeightEntry | null>((best, w) => (!best || w.at > best.at ? w : best), null);
}

/** Het vetpercentage van de laatste meting die er een heeft, als die hooguit `days` dagen oud is. */
export function recentFatPct(entries: WeightEntry[], now: Date, days = 30): number | undefined {
  const withFat = latestEntry(entries.filter((w) => w.fatPct !== undefined));
  if (!withFat || now.getTime() - new Date(withFat.at).getTime() > days * DAY_MS) return undefined;
  return withFat.fatPct;
}
