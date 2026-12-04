import { shortDateNl, startOfWeek, timeHM } from '@/domain/dates';
import { estimateComposition, validFat } from '@/domain/bodycomp';
import { parseDecimal } from '@/domain/format';
import type { Profile, WeightEntry } from '@/domain/types';

export const MIN_WEIGHT_KG = 20;
export const MAX_WEIGHT_KG = 400;

/** Een getypt gewicht in kg ("82,4" of "82.4"); null buiten 20 tot 400 kg of bij onzin. */
export function parseWeight(text: string): number | null {
  const n = parseDecimal(text);
  return n !== null && n >= MIN_WEIGHT_KG && n <= MAX_WEIGHT_KG ? Math.round(n * 100) / 100 : null;
}

/** De laatste meting op tijdstip, of null. */
export function latestEntry(weights: WeightEntry[]): WeightEntry | null {
  let latest: WeightEntry | null = null;
  for (const w of weights) if (latest === null || w.at > latest.at) latest = w;
  return latest;
}

/** Metingen van oud naar nieuw. */
export function byTime(weights: WeightEntry[]): WeightEntry[] {
  return [...weights].sort((a, b) => a.at.localeCompare(b.at));
}

const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/** "Gemeten om 07:05" voor een meting van vandaag, anders "Gemeten op 26 nov". */
export function measuredText(entry: WeightEntry, now: Date): string {
  const at = new Date(entry.at);
  return sameDay(at, now) ? `Gemeten om ${timeHM(at)}` : `Gemeten op ${shortDateNl(at)}`;
}

/** Verschil tussen de laatste en de eerste meting sinds maandag; null bij minder dan twee. */
export function weekDelta(weights: WeightEntry[], now: Date): number | null {
  const from = startOfWeek(now).getTime();
  const list = byTime(weights).filter((w) => new Date(w.at).getTime() >= from && new Date(w.at).getTime() <= now.getTime());
  return list.length < 2 ? null : list[list.length - 1].weightKg - list[0].weightKg;
}

export type Measurement = { entry: Omit<WeightEntry, 'id'>; composed: boolean; note: string | null };

const PROFILE_NOTE =
  'Vul je lengte, geboortejaar en geslacht in bij Instellingen > Weegschaal voor de lichaamssamenstelling. Alleen het gewicht is opgeslagen.';
const UNRELIABLE_NOTE = 'Geen betrouwbare meting van de lichaamssamenstelling. Alleen het gewicht is opgeslagen.';
const CONTACT_NOTE = 'Geen contact met de handgreep. Alleen het gewicht is opgeslagen.';

const round = (n: number, decimals: number) => Math.round(n * 10 ** decimals) / 10 ** decimals;

/**
 * Wat er van een weging bewaard wordt. Met impedantie en een compleet profiel komen vet, spiermassa, water en
 * rustverbruik erbij; een vetpercentage buiten 3 tot 60 telt als "geen betrouwbare meting" en dan blijft alleen het
 * gewicht over. De tien segmentwaarden van een weegschaal met acht elektrodes gaan altijd mee: het zijn de ruwe
 * metingen, waar later meer uit te rekenen valt dan nu.
 */
export function measurementEntry(
  result: { weightKg: number; impedanceOhm: number | null; impedancesOhm?: number[] },
  profile: Profile,
  now: Date,
): Measurement {
  const base: Omit<WeightEntry, 'id'> = {
    at: now.toISOString(),
    weightKg: round(result.weightKg, 2),
    source: 'weegschaal',
    ...(result.impedancesOhm ? { impedancesOhm: result.impedancesOhm } : {}),
  };
  if (result.impedanceOhm === null) return { entry: base, composed: false, note: CONTACT_NOTE };

  const { heightCm, birthYear, sex } = profile;
  const age = birthYear === null ? null : now.getFullYear() - birthYear;
  if (heightCm === null || sex === null || age === null || age < 5 || age > 120) {
    return { entry: base, composed: false, note: PROFILE_NOTE };
  }

  const c = estimateComposition({ weightKg: result.weightKg, impedanceOhm: result.impedanceOhm, heightCm, age, sex });
  if (!c || !validFat(c.fatPct) || !Number.isFinite(c.waterPct) || !Number.isFinite(c.bmrKcal)) {
    return { entry: base, composed: false, note: UNRELIABLE_NOTE };
  }
  return {
    entry: {
      ...base,
      fatPct: round(c.fatPct, 1),
      ...(c.muscleKg > 0 && c.muscleKg < result.weightKg ? { muscleKg: round(c.muscleKg, 1) } : {}),
      waterPct: round(c.waterPct, 1),
      bmrKcal: Math.round(c.bmrKcal),
      impedanceOhm: result.impedanceOhm,
    },
    composed: true,
    note: null,
  };
}

