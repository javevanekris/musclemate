// IJken op een rapport van de app van de fabrikant. De weegschaal levert alleen gewicht en weerstand; hoe de fabrikant
// daar vet en spier uit rekent is niet openbaar en wordt niet overgenomen. Eén rapport van dezelfde persoon is wel
// genoeg als ankerpunt: de vetvrije massa volgt daarna de gepubliceerde formule van Sun (2003), verschoven zodat de
// meting van het rapport precies het rapport geeft. Bot, water en skeletspier houden hun aandeel in de vetvrije massa
// uit het rapport, en spier per lichaamsdeel schuift mee met de weerstand van dat deel (meer weerstand, minder spier).
// Het is een schatting rond één meting: hoe verder gewicht en weerstand van het rapport af liggen, hoe minder zeker.

import { katchMcArdleKcal, sunFfmKg } from './bodycomp';
import { handToFoot, segmentsAt50 } from './impedance';
import type { ScaleReference, Segments } from './types';

export interface CalibratedComposition {
  ffmKg: number;
  fatPct: number;
  waterPct: number;
  boneKg: number;
  /** Alle spier: vetvrije massa zonder bot, zoals "Spier" in het rapport. */
  muscleKg: number;
  skeletalKg: number;
  bmrKcal: number;
  /** Spier per lichaamsdeel. */
  segments: Segments;
  fatSegments: Segments;
}

/** Lichaamsdelen in de volgorde van Segments, met hun plek in de waarden van de weegschaal. */
const PARTS: readonly (readonly [keyof Segments, number])[] = [
  ['armLeftKg', 1],
  ['armRightKg', 2],
  ['trunkKg', 0],
  ['legLeftKg', 3],
  ['legRightKg', 4],
];

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
const segmentList = (s: Segments) => PARTS.map(([key]) => s[key]);
const toSegments = (values: number[]): Segments =>
  Object.fromEntries(PARTS.map(([key], i) => [key, values[i]])) as unknown as Segments;

export function calibratedComposition(
  input: { weightKg: number; impedancesOhm: number[] | undefined; heightCm: number; sex: 'm' | 'v' },
  ref: ScaleReference,
): CalibratedComposition | null {
  const now = segmentsAt50(input.impedancesOhm);
  const then = segmentsAt50(ref.impedancesOhm);
  if (!now || !then || !(input.weightKg > 0) || !(input.heightCm > 0)) return null;

  const sun = (weightKg: number, five: number[]) => sunFfmKg(weightKg, handToFoot(five), input.heightCm, input.sex);
  const ffmKg = sun(input.weightKg, now) + (ref.ffmKg - sun(ref.weightKg, then));
  if (!(ffmKg > 0 && ffmKg < input.weightKg)) return null;

  const share = ffmKg / ref.ffmKg;
  const boneKg = ref.boneKg * share;
  const muscleKg = ffmKg - boneKg;
  const fatKg = input.weightKg - ffmKg;

  // Spier per deel: de waarde uit het rapport, omgekeerd evenredig met de weerstand van dat deel, en daarna samen
  // teruggebracht tot het aandeel dat de vijf delen in het rapport in alle spier hebben.
  const raw = PARTS.map(([key, at]) => (ref.muscle[key] * then[at]) / now[at]);
  const muscleTarget = (sum(segmentList(ref.muscle)) / (ref.ffmKg - ref.boneKg)) * muscleKg;
  const fatShare = fatKg / (ref.weightKg - ref.ffmKg);

  return {
    ffmKg,
    fatPct: (fatKg / input.weightKg) * 100,
    waterPct: ((ref.waterKg * share) / input.weightKg) * 100,
    boneKg,
    muscleKg,
    skeletalKg: ref.skeletalKg * share,
    bmrKcal: katchMcArdleKcal(ffmKg),
    segments: toSegments(raw.map((v) => (v * muscleTarget) / sum(raw))),
    fatSegments: toSegments(segmentList(ref.fat).map((v) => v * fatShare)),
  };
}

const CODE_PREFIX = 'MM1';
/** Ruimte voor afronding in het rapport: de delen mogen samen zoveel boven het geheel uitkomen. */
const ROUNDING_KG = 0.5;

const number = (text: string) => (/^\d+(\.\d+)?$/.test(text) ? Number(text) : NaN);
const numbers = (text: string, count: number, min: number): number[] | null => {
  const values = text.split(',').map(number);
  return values.length === count && values.every((v) => v >= min) ? values : null;
};

/**
 * Een ijkcode lezen: "MM1;gewicht;tien weerstanden;vetvrij;bot;water;skeletspier;spier per deel;vet per deel", met
 * punten als decimaalteken, de weerstanden in de volgorde van de weegschaal en de delen in die van Segments. Zo komen
 * de waarden van iemands rapport in de app zonder dat ze in de broncode staan. Null als de code niet klopt.
 */
export function parseReference(code: string): ScaleReference | null {
  const parts = code.replace(/\s+/g, '').split(';');
  if (parts.length !== 9 || parts[0].toUpperCase() !== CODE_PREFIX) return null;
  const [weightKg, ffmKg, boneKg, waterKg, skeletalKg] = [parts[1], parts[3], parts[4], parts[5], parts[6]].map(number);
  const impedancesOhm = numbers(parts[2], 10, Number.MIN_VALUE);
  const muscle = numbers(parts[7], 5, Number.MIN_VALUE);
  const fat = numbers(parts[8], 5, 0);
  if (!impedancesOhm || !muscle || !fat) return null;

  const ok =
    weightKg >= 20 &&
    weightKg <= 400 &&
    ffmKg > 0 &&
    ffmKg < weightKg &&
    boneKg > 0 &&
    waterKg > 0 &&
    boneKg + waterKg < ffmKg &&
    skeletalKg > 0 &&
    skeletalKg < ffmKg &&
    sum(muscle) <= ffmKg - boneKg + ROUNDING_KG &&
    sum(fat) <= weightKg - ffmKg + ROUNDING_KG;
  if (!ok) return null;

  return { weightKg, impedancesOhm, ffmKg, boneKg, waterKg, skeletalKg, muscle: toSegments(muscle), fat: toSegments(fat) };
}
