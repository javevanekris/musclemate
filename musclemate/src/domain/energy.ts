import { cardioMinutes } from './cardio';
import type { ActivityLevel, GoalType, Profile, Workout } from './types';

/*
 * De kcal-calculator: rustverbruik, plus dagelijks leven, krachttraining en cardio, plus of min het tempo van het doel.
 * Elke stap is een schatting uit een formule; de uitkomst is een startpunt dat je bijstelt op wat de weegschaal na
 * twee tot drie weken laat zien.
 */

/** Energie in een kilo lichaamsgewicht: de vuistregel voor afvallen en aankomen. */
export const KCAL_PER_KG = 7700;

/** Dagelijks leven zonder sport, als factor op het rustverbruik. */
export const ACTIVITY: { level: ActivityLevel; label: string; hint: string; factor: number }[] = [
  { level: 'zittend', label: 'Zittend', hint: 'Bureauwerk en weinig lopen', factor: 1.2 },
  { level: 'licht', label: 'Licht actief', hint: 'Staand werk of veel lopen', factor: 1.35 },
  { level: 'actief', label: 'Actief', hint: 'Lichamelijk werk', factor: 1.5 },
  { level: 'zwaar', label: 'Zwaar werk', hint: 'De hele dag zwaar lichamelijk werk', factor: 1.7 },
];

/** Krachttraining met rust tussen de sets, uit het Compendium of Physical Activities. */
export const STRENGTH_MET = 4;
/** Duur van een training als het logboek nog niets zegt. */
export const DEFAULT_WORKOUT_MIN = 60;

/** Tempo's in kg per week die de calculator aanbiedt. */
export const RATES: Record<GoalType, number[]> = { afvallen: [0.25, 0.5, 0.75], behouden: [], opbouwen: [0.25, 0.5] };

/** Eiwit in gram per kg lichaamsgewicht: hoger bij afvallen, om spier te houden. */
export const PROTEIN_PER_KG: Record<GoalType, number> = { afvallen: 2.2, behouden: 1.8, opbouwen: 2 };

/** Een tekort boven dit deel van het verbruik kost sneller spier en is moeilijk vol te houden. */
export const MAX_DEFICIT_SHARE = 0.25;

export type Resting = { kcal: number; formula: 'katch' | 'mifflin' };

/**
 * Rustverbruik per dag. Met een vetpercentage: Katch-McArdle op de vetvrije massa, wat bij veel spiermassa beter
 * klopt. Zonder: Mifflin-St Jeor op gewicht, lengte, leeftijd en geslacht. Null als geen van beide kan.
 */
export function restingKcal(input: { weightKg: number; fatPct?: number; profile: Profile; now: Date }): Resting | null {
  const { weightKg, fatPct, profile, now } = input;
  if (!(weightKg > 0)) return null;
  if (fatPct !== undefined && fatPct >= 3 && fatPct <= 60) {
    return { kcal: Math.round(370 + 21.6 * weightKg * (1 - fatPct / 100)), formula: 'katch' };
  }
  const { heightCm, birthYear, sex } = profile;
  if (heightCm === null || birthYear === null || sex === null) return null;
  const age = now.getFullYear() - birthYear;
  return { kcal: Math.round(10 * weightKg + 6.25 * heightCm - 5 * age + (sex === 'm' ? 5 : -161)), formula: 'mifflin' };
}

/**
 * Gemiddelde duur in minuten van de laatste vijf afgeronde trainingen, of de standaard als er geen zijn. Cardio binnen
 * een training gaat eraf: die minuten telt de calculator bij cardio.
 */
export function workoutMinutes(workouts: Workout[]): number {
  const durations = workouts
    .filter((w) => w.finishedAt !== null)
    .slice(-5)
    .map((w) => (new Date(w.finishedAt as string).getTime() - new Date(w.startedAt).getTime()) / 60000 - cardioMinutes(w.sets))
    .filter((m) => m >= 10 && m <= 240);
  if (durations.length === 0) return DEFAULT_WORKOUT_MIN;
  return Math.round(durations.reduce((a, m) => a + m, 0) / durations.length);
}

/** Het tempo dat bij het doel hoort: het gekozen tempo als het doel dat aanbiedt, anders het dichtstbijzijnde. */
export function rateFor(goalType: GoalType, rateKg: number): number {
  const options = RATES[goalType];
  if (options.length === 0) return 0;
  return options.reduce((best, r) => (Math.abs(r - rateKg) < Math.abs(best - rateKg) ? r : best), options[0]);
}

export interface EnergyPlan {
  resting: Resting;
  /** Wat het dagelijks leven bovenop rust kost. */
  life: number;
  strength: number;
  cardio: number;
  /** Verbruik per dag: rust, leven, kracht en cardio samen. */
  burn: number;
  /** Tekort (negatief) of overschot per dag dat bij het tempo hoort. */
  adjust: number;
  /** Het advies, afgerond op tientallen. */
  target: number;
  /** Het tekort is meer dan een kwart van het verbruik. */
  steep: boolean;
  proteinG: number;
}

export function energyPlan(input: {
  resting: Resting;
  weightKg: number;
  activity: ActivityLevel;
  workoutsPerWeek: number;
  workoutMin: number;
  /** Cardio bovenop rust, in kcal per dag. */
  cardioPerDay: number;
  goalType: GoalType;
  rateKg: number;
}): EnergyPlan {
  const { resting, weightKg, goalType } = input;
  const factor = (ACTIVITY.find((a) => a.level === input.activity) ?? ACTIVITY[0]).factor;
  const life = Math.round(resting.kcal * (factor - 1));
  const strength = Math.round(((STRENGTH_MET - 1) * weightKg * (input.workoutMin / 60) * input.workoutsPerWeek) / 7);
  const cardio = Math.round(input.cardioPerDay);
  const burn = resting.kcal + life + strength + cardio;
  const sign = goalType === 'afvallen' ? -1 : goalType === 'opbouwen' ? 1 : 0;
  const adjust = Math.round((sign * rateFor(goalType, input.rateKg) * KCAL_PER_KG) / 7);
  const target = Math.round((burn + adjust) / 10) * 10;
  return {
    resting,
    life,
    strength,
    cardio,
    burn,
    adjust,
    target,
    steep: -adjust > MAX_DEFICIT_SHARE * burn,
    proteinG: Math.round((PROTEIN_PER_KG[goalType] * weightKg) / 5) * 5,
  };
}
