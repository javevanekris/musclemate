// Lichaamssamenstelling uit gewicht en impedantie.
// Vetvrije massa (FFM) en lichaamswater (TBW): Sun SS, Chumlea WC, Heymsfield SB, et al. (2003),
//   "Development of bioelectrical impedance analysis prediction equations for body composition
//   with the use of a multicomponent model for use in epidemiologic surveys", Am J Clin Nutr 77:331-340.
// Coefficienten gecontroleerd tegen openScale, StandardImpedanceLib.kt
//   (android_app/app/src/main/java/com/health/openscale/core/bluetooth/libs/ in github.com/oliexdev/openScale).
// BMR: Katch-McArdle zoals in dezelfde bibliotheek (21,6 x FFM + 370).
// Skeletspiermassa: Janssen I, Heymsfield SB, Baumgartner RN, Ross R (2000), "Estimation of skeletal muscle mass by
//   bioelectrical impedance analysis", J Appl Physiol 89:465-471: lengte²/R x 0,401 + 3,825 (man) - 0,071 x leeftijd + 5,102.
// Beide formules zijn gemaakt voor een meting van hand naar voet op 50 kHz. Op welke frequentie de weegschaal meet
// is niet bekend; de uitkomst is een schatting en kan van de app van de fabrikant afwijken.

export interface CompositionInput {
  weightKg: number;
  impedanceOhm: number;
  heightCm: number;
  age: number;
  sex: 'm' | 'v';
}

export interface Composition { fatPct: number; ffmKg: number; muscleKg: number; waterPct: number; bmrKcal: number }

const MIN_OHM = 200;
const MAX_OHM = 1200;

export function estimateComposition(input: CompositionInput): Composition | null {
  const { weightKg, impedanceOhm: r, heightCm: h, age, sex } = input;
  if (!(r >= MIN_OHM && r <= MAX_OHM) || !(weightKg > 0) || !(h > 0)) return null;
  const h2r = (h * h) / r;
  const male = sex === 'm';
  const ffmKg = male
    ? -10.68 + 0.65 * h2r + 0.26 * weightKg + 0.02 * r
    : -9.53 + 0.69 * h2r + 0.17 * weightKg + 0.02 * r;
  const liters = male ? 1.2 + 0.45 * h2r + 0.18 * weightKg : 3.75 + 0.45 * h2r + 0.11 * weightKg;
  return {
    fatPct: (1 - ffmKg / weightKg) * 100,
    ffmKg,
    muscleKg: h2r * 0.401 + (male ? 3.825 : 0) - 0.071 * age + 5.102,
    waterPct: ((0.99513 * liters) / weightKg) * 100,
    bmrKcal: ffmKg * 21.6 + 370,
  };
}

export const MIN_FAT_PCT = 3;
export const MAX_FAT_PCT = 60;

/** Een vetpercentage van 3 tot 60 telt als meting; alles daarbuiten (ook ontbrekend) niet. */
export function validFat(fatPct: number | undefined): fatPct is number {
  return fatPct !== undefined && Number.isFinite(fatPct) && fatPct >= MIN_FAT_PCT && fatPct <= MAX_FAT_PCT;
}
