// Normen bij een meting van de lichaamssamenstelling, zoals het rapport van een weegschaal met acht elektrodes ze
// toont: per waarde een standaardbereik, een oordeel, een doelgewicht en per lichaamsdeel een procent van de norm.
//
// Alles hangt af van het ideale gewicht bij je lengte: BMI 22 voor een man, 21,5 voor een vrouw. De standaard vetmassa
// is 15% daarvan (vrouw 23%). De verhoudingen hieronder zijn teruggerekend uit de bereiken die zo'n rapport voor een
// man toont; ze zijn van de lengte afhankelijk en niet van iemands meting. Voor een vrouw is er geen rapport om tegen
// na te kijken: daar staan alleen gewicht en vet, volgens de gangbare afspraak.
//
// Bewust niet hier: visceraal vet, onderhuids vet, lichaamsleeftijd, taille-heupverhouding en de score. Die rekent de
// fabrikant met eigen formules uit die niet uit een rapport af te leiden zijn.

import type { Segments } from './types';

type Sex = 'm' | 'v';

export type Level = 'laag' | 'standaard' | 'hoog' | 'uitstekend';
export type NormKey = 'gewicht' | 'vet' | 'bot' | 'eiwit' | 'water' | 'spier' | 'skeletspier';

const IDEAL_BMI: Record<Sex, number> = { m: 22, v: 21.5 };
const STANDARD_FAT: Record<Sex, number> = { m: 0.15, v: 0.23 };
/** Standaard skeletspier van een man als deel van het ideale gewicht; het bereik is 90 tot 110% hiervan. */
const STANDARD_SKELETAL = 0.48;

/** Verschillen kleiner dan dit zijn afrondruis, geen andere uitkomst. */
const EPSILON = 1e-6;

const validHeight = (heightCm: number) => Number.isFinite(heightCm) && heightCm > 0;

export function idealWeightKg(heightCm: number, sex: Sex): number {
  return IDEAL_BMI[sex] * (heightCm / 100) ** 2;
}

/** Bereik als deel van het ideale gewicht, en hoe een waarde erboven heet. */
type Spec = { key: NormKey; label: string; low: number; high: number; above: 'hoog' | 'uitstekend' };

function specs(sex: Sex): Spec[] {
  const fat = STANDARD_FAT[sex];
  const shared: Spec[] = [
    { key: 'gewicht', label: 'Gewicht', low: 0.85, high: 1.15, above: 'hoog' },
    { key: 'vet', label: 'Vet', low: 0.8 * fat, high: 1.6 * fat, above: 'hoog' },
  ];
  if (sex === 'v') return shared;
  return [
    ...shared,
    { key: 'bot', label: 'Bot', low: 0.0498, high: 0.0608, above: 'uitstekend' },
    { key: 'eiwit', label: 'Eiwit', low: 0.1453, high: 0.1813, above: 'hoog' },
    { key: 'water', label: 'Water', low: 0.535, high: 0.666, above: 'uitstekend' },
    { key: 'spier', label: 'Spiermassa', low: 0.68, high: 0.85, above: 'uitstekend' },
    { key: 'skeletspier', label: 'Skeletspier', low: 0.9 * STANDARD_SKELETAL, high: 1.1 * STANDARD_SKELETAL, above: 'uitstekend' },
  ];
}

function levelOf(value: number, low: number, high: number, above: 'hoog' | 'uitstekend'): Level {
  if (value < low - EPSILON) return 'laag';
  return value > high + EPSILON ? above : 'standaard';
}

export interface NormRow {
  key: NormKey;
  label: string;
  kg: number;
  lowKg: number;
  highKg: number;
  level: Level;
}

/** Per waarde die de meting heeft: het standaardbereik in kg bij deze lengte en het oordeel. */
export function compositionRows(values: Partial<Record<NormKey, number>>, heightCm: number, sex: Sex): NormRow[] {
  if (!validHeight(heightCm)) return [];
  const ideal = idealWeightKg(heightCm, sex);
  const rows: NormRow[] = [];
  for (const spec of specs(sex)) {
    const kg = values[spec.key];
    if (kg === undefined || !Number.isFinite(kg)) continue;
    const lowKg = spec.low * ideal;
    const highKg = spec.high * ideal;
    rows.push({ key: spec.key, label: spec.label, kg, lowKg, highKg, level: levelOf(kg, lowKg, highKg, spec.above) });
  }
  return rows;
}

/** Plek van een waarde op de balk, van 0 tot 1. Het standaardbereik is het middelste derde. */
export function barPosition(value: number, low: number, high: number): number {
  const span = high - low;
  if (!(span > 0)) return 0.5;
  return Math.min(1, Math.max(0, (value - (low - span)) / (3 * span)));
}

export interface WeightControl {
  /** Gewicht waarbij vet en spier op de standaard zitten. */
  targetKg: number;
  /** Wat er in totaal bij of af moet: vet plus spier. */
  weightKg: number;
  /** Negatief: zoveel vet eraf tot de standaard. */
  fatKg: number;
  /** Zoveel skeletspier erbij tot de standaard; 0 als je er al boven zit. */
  muscleKg: number;
}

/**
 * Gewichtscontrole: vet naar de standaard, en spier erbij als die onder de standaard zit. Dat laatste is een aanname:
 * het rapport waar dit van is afgeleid toonde alleen iemand met meer spier dan de standaard.
 */
export function weightControl(
  input: { weightKg: number; fatKg: number | undefined; skeletalKg: number | undefined },
  heightCm: number,
  sex: Sex,
): WeightControl | null {
  const { weightKg, fatKg, skeletalKg } = input;
  if (sex !== 'm' || !validHeight(heightCm) || fatKg === undefined || skeletalKg === undefined) return null;
  const ideal = idealWeightKg(heightCm, sex);
  const fat = STANDARD_FAT[sex] * ideal - fatKg;
  const muscle = Math.max(0, STANDARD_SKELETAL * ideal - skeletalKg);
  return { targetKg: weightKg + fat + muscle, weightKg: fat + muscle, fatKg: fat, muscleKg: muscle };
}

export type WeightClass = 'Dun' | 'Standaard' | 'Overgewicht' | 'Ernstig overgewicht';

export function bmiClass(bmi: number): WeightClass {
  if (bmi < 18.5) return 'Dun';
  if (bmi < 25) return 'Standaard';
  return bmi < 30 ? 'Overgewicht' : 'Ernstig overgewicht';
}

/** Vetpercentage: voor een man is 10 tot 20 standaard, voor een vrouw 18 tot 28. */
export function fatClass(fatPct: number, sex: Sex): WeightClass {
  const shift = sex === 'v' ? 8 : 0;
  if (fatPct < 10 + shift) return 'Dun';
  if (fatPct <= 20 + shift) return 'Standaard';
  return fatPct <= 25 + shift ? 'Overgewicht' : 'Ernstig overgewicht';
}

/** Gewicht als procent van het ideale gewicht: onder 90 laag, boven 110 hoog. */
export function obesity(weightKg: number, heightCm: number, sex: Sex): { pct: number; level: 'Laag' | 'Normaal' | 'Hoog' } | null {
  if (!validHeight(heightCm)) return null;
  const pct = Math.round((weightKg / idealWeightKg(heightCm, sex)) * 100);
  return { pct, level: pct < 90 ? 'Laag' : pct > 110 ? 'Hoog' : 'Normaal' };
}

export type SegmentNorm = { pct: number; level: Level };
export type SegmentNorms = Record<keyof Segments, SegmentNorm>;

type SegmentSpec = { arm: number; trunk: number; leg: number; armRange: [number, number]; restRange: [number, number] };

/** Spier per lichaamsdeel als deel van het ideale gewicht. */
const MUSCLE: SegmentSpec = { arm: 0.0494, trunk: 0.3947, leg: 0.1377, armRange: [80, 160], restRange: [90, 110] };
/** Vet per lichaamsdeel als deel van de standaard vetmassa. */
const FAT: SegmentSpec = { arm: 0.0628, trunk: 0.4267, leg: 0.169, armRange: [80, 160], restRange: [80, 160] };

function segmentNorms(segments: Segments, base: number, spec: SegmentSpec): SegmentNorms {
  const norm = (kg: number, share: number, [low, high]: [number, number]): SegmentNorm => {
    const pct = (kg / (share * base)) * 100;
    return { pct, level: levelOf(pct, low, high, 'hoog') };
  };
  return {
    armLeftKg: norm(segments.armLeftKg, spec.arm, spec.armRange),
    armRightKg: norm(segments.armRightKg, spec.arm, spec.armRange),
    trunkKg: norm(segments.trunkKg, spec.trunk, spec.restRange),
    legLeftKg: norm(segments.legLeftKg, spec.leg, spec.restRange),
    legRightKg: norm(segments.legRightKg, spec.leg, spec.restRange),
  };
}

/** Spiermassa per lichaamsdeel tegenover de norm: armen 80 tot 160% is standaard, romp en benen 90 tot 110%. */
export function segmentMuscleNorms(segments: Segments, heightCm: number, sex: Sex): SegmentNorms | null {
  if (sex !== 'm' || !validHeight(heightCm)) return null;
  return segmentNorms(segments, idealWeightKg(heightCm, sex), MUSCLE);
}

/** Vet per lichaamsdeel tegenover de norm: overal is 80 tot 160% standaard. */
export function segmentFatNorms(fat: Segments, heightCm: number, sex: Sex): SegmentNorms | null {
  if (sex !== 'm' || !validHeight(heightCm)) return null;
  return segmentNorms(fat, STANDARD_FAT[sex] * idealWeightKg(heightCm, sex), FAT);
}
