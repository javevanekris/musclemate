import { shortDateNl, startOfWeek, timeHM } from '@/domain/dates';
import { estimateComposition, validFat } from '@/domain/bodycomp';
import { calibratedComposition } from '@/domain/calibration';
import { parseDecimal } from '@/domain/format';
import { segmentsAt50 } from '@/domain/impedance';
import type { Profile, ScaleReference, Segments, WeightEntry } from '@/domain/types';
import { MAX_WEIGHT_KG, MIN_WEIGHT_KG } from '@/domain/weight';

export { MAX_WEIGHT_KG, MIN_WEIGHT_KG };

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
const CONTACT_NOTE = 'Geen meting via de handgreep ontvangen. Alleen het gewicht is opgeslagen.';

const round = (n: number, decimals: number) => Math.round(n * 10 ** decimals) / 10 ** decimals;

type ScaleOutcome = { weightKg: number; impedanceOhm: number | null; impedancesOhm?: number[] };
type Composed = Partial<Omit<WeightEntry, 'id'>>;

const roundSegments = (s: Segments): Segments => ({
  armLeftKg: round(s.armLeftKg, 2),
  armRightKg: round(s.armRightKg, 2),
  trunkKg: round(s.trunkKg, 2),
  legLeftKg: round(s.legLeftKg, 2),
  legRightKg: round(s.legRightKg, 2),
});

/** De algemene formules: vet, water en rustverbruik (Sun) en skeletspier (Janssen). Null als de uitkomst niet kan. */
function estimated(result: ScaleOutcome & { impedanceOhm: number }, heightCm: number, age: number, sex: 'm' | 'v'): Composed | null {
  const c = estimateComposition({ weightKg: result.weightKg, impedanceOhm: result.impedanceOhm, heightCm, age, sex });
  if (!c || !validFat(c.fatPct) || !Number.isFinite(c.waterPct) || !Number.isFinite(c.bmrKcal)) return null;
  return {
    fatPct: round(c.fatPct, 1),
    ...(c.skeletalKg > 0 && c.skeletalKg < result.weightKg ? { skeletalKg: round(c.skeletalKg, 1) } : {}),
    waterPct: round(c.waterPct, 1),
    bmrKcal: Math.round(c.bmrKcal),
  };
}

/** Met een ijking: alles wat het rapport van de fabrikant ook geeft. Null als de uitkomst niet kan. */
function calibrated(result: ScaleOutcome, heightCm: number, sex: 'm' | 'v', reference: ScaleReference): Composed | null {
  const c = calibratedComposition({ weightKg: result.weightKg, impedancesOhm: result.impedancesOhm, heightCm, sex }, reference);
  if (!c || !validFat(c.fatPct)) return null;
  return {
    fatPct: round(c.fatPct, 2),
    muscleKg: round(c.muscleKg, 2),
    skeletalKg: round(c.skeletalKg, 2),
    waterPct: round(c.waterPct, 2),
    boneKg: round(c.boneKg, 2),
    bmrKcal: Math.round(c.bmrKcal),
    segments: roundSegments(c.segments),
    fatSegments: roundSegments(c.fatSegments),
  };
}

/**
 * Wat er van een weging bewaard wordt. Met impedantie en een compleet profiel komt de lichaamssamenstelling erbij: met
 * een ijking en tien weerstanden alles wat het rapport van de fabrikant geeft, anders vet, skeletspier, water en
 * rustverbruik uit de algemene formules. Een vetpercentage buiten 3 tot 60 telt als "geen betrouwbare meting" en dan
 * blijft alleen het gewicht over. De tien weerstanden van een weegschaal met acht elektrodes gaan altijd mee: het zijn
 * de ruwe metingen, waar later meer uit te rekenen valt dan nu.
 */
export function measurementEntry(
  result: ScaleOutcome,
  profile: Profile,
  now: Date,
  reference: ScaleReference | null = null,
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

  const composition =
    reference && segmentsAt50(result.impedancesOhm)
      ? calibrated(result, heightCm, sex, reference)
      : estimated({ ...result, impedanceOhm: result.impedanceOhm }, heightCm, age, sex);
  if (!composition) return { entry: base, composed: false, note: UNRELIABLE_NOTE };
  return { entry: { ...base, ...composition, impedanceOhm: result.impedanceOhm }, composed: true, note: null };
}

export interface BodyDetails {
  fatKg?: number;
  ffmKg?: number;
  waterKg?: number;
  /** Vetvrije massa zonder water en bot. */
  proteinKg?: number;
  bmi?: number;
  /** Spierindex: spier van armen en benen per vierkante meter lengte. */
  smi?: number;
}

/**
 * Wat uit een bewaarde meting en de lengte af te leiden is, zonder het apart te bewaren. Met vet, water, eiwit en bot
 * samen is het hele gewicht verdeeld: vet + water + eiwit + bot = gewicht.
 */
export function bodyDetails(entry: WeightEntry, heightCm: number | null): BodyDetails {
  const d: BodyDetails = {};
  if (validFat(entry.fatPct)) {
    d.fatKg = (entry.weightKg * entry.fatPct) / 100;
    d.ffmKg = entry.weightKg - d.fatKg;
    if (entry.waterPct !== undefined) {
      d.waterKg = (entry.weightKg * entry.waterPct) / 100;
      const protein = entry.boneKg === undefined ? null : d.ffmKg - d.waterKg - entry.boneKg;
      if (protein !== null && protein > 0) d.proteinKg = protein;
    }
  }
  if (heightCm !== null && heightCm > 0) {
    const m2 = (heightCm / 100) ** 2;
    d.bmi = entry.weightKg / m2;
    const s = entry.segments;
    if (s) d.smi = (s.armLeftKg + s.armRightKg + s.legLeftKg + s.legRightKg) / m2;
  }
  return d;
}

export type ImpedanceRow = { label: string; lowOhm: number; highOhm: number };

/** Plek van elk lichaamsdeel in de waarden van de weegschaal (romp, linkerarm, rechterarm, linkerbeen, rechterbeen). */
const IMPEDANCE_PARTS: readonly (readonly [string, number])[] = [
  ['Arm links', 1],
  ['Arm rechts', 2],
  ['Romp', 0],
  ['Been links', 3],
  ['Been rechts', 4],
];

/** De tien weerstanden per lichaamsdeel, op de lage en de hoge frequentie; null zonder tien bruikbare waarden. */
export function impedanceRows(impedancesOhm: number[] | undefined): ImpedanceRow[] | null {
  if (!impedancesOhm || !segmentsAt50(impedancesOhm)) return null;
  return IMPEDANCE_PARTS.map(([label, at]) => ({ label, lowOhm: impedancesOhm[at], highOhm: impedancesOhm[at + 5] }));
}

