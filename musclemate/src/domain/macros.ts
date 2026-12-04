import type { Settings } from './types';

/** Verdeling van de calorieën over eiwit, koolhydraten en vet, in hele procenten. */
export interface MacroSplit { proteinPct: number; carbsPct: number; fatPct: number }
export interface MacroGrams { proteinG: number; carbsG: number; fatG: number }

const KCAL_PER_G = { protein: 4, carbs: 4, fat: 9 } as const;

/** Zonder grammen valt er niets te verdelen; dan geldt de verdeling van Behouden. */
const FALLBACK: MacroSplit = { proteinPct: 30, carbsPct: 40, fatPct: 30 };

/** Hele grammen voor een kcal-doel en een verdeling: 2400 kcal met 30 procent eiwit is 180 g. */
export function gramsFromSplit(kcal: number, split: MacroSplit): MacroGrams {
  return {
    proteinG: Math.round((kcal * split.proteinPct) / 100 / KCAL_PER_G.protein),
    carbsG: Math.round((kcal * split.carbsPct) / 100 / KCAL_PER_G.carbs),
    fatG: Math.round((kcal * split.fatPct) / 100 / KCAL_PER_G.fat),
  };
}

/**
 * Het deel van de calorieën uit deze grammen, in hele procenten. Gewoon afronden kan op 99 of 101 uitkomen; daarom
 * wordt elk deel eerst naar beneden afgerond en gaan de procenten die dan overblijven naar de grootste resten.
 */
export function splitFromGrams(grams: MacroGrams): MacroSplit {
  const kcal = [grams.proteinG * KCAL_PER_G.protein, grams.carbsG * KCAL_PER_G.carbs, grams.fatG * KCAL_PER_G.fat];
  const total = kcal[0] + kcal[1] + kcal[2];
  if (!(total > 0)) return FALLBACK;
  const exact = kcal.map((k) => (k / total) * 100);
  const pct = exact.map(Math.floor);
  const left = 100 - (pct[0] + pct[1] + pct[2]);
  const byRest = [0, 1, 2].sort((a, b) => exact[b] - pct[b] - (exact[a] - pct[a]));
  for (let i = 0; i < left; i++) pct[byRest[i]] += 1;
  return { proteinPct: pct[0], carbsPct: pct[1], fatPct: pct[2] };
}

/** De verdeling die de gramdoelen uit de instellingen nu hebben. */
export function goalSplit(s: Pick<Settings, 'goalProteinG' | 'goalCarbsG' | 'goalFatG'>): MacroSplit {
  return splitFromGrams({ proteinG: s.goalProteinG, carbsG: s.goalCarbsG, fatG: s.goalFatG });
}

/** "27 / 44 / 29": eiwit, koolhydraten en vet. */
export function splitText(split: MacroSplit): string {
  return `${split.proteinPct} / ${split.carbsPct} / ${split.fatPct}`;
}

/** Een stap van 5 procent omhoog (1) of omlaag (-1), naar het volgende veelvoud van 5, binnen 0 tot 100. */
export function stepPercent(pct: number, direction: 1 | -1): number {
  const next = direction === 1 ? Math.floor(pct / 5) * 5 + 5 : Math.ceil(pct / 5) * 5 - 5;
  return Math.min(100, Math.max(0, next));
}
