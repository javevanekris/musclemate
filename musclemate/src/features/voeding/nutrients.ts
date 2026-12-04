import { nl } from '@/domain/format';
import { DETAIL_KEYS, energyShares } from '@/domain/nutrition';
import type { DetailKey, Macros } from '@/domain/types';

type MacroKey = 'protein' | 'carbs' | 'fat';

/** Eén regel van de voedingswaarden van een gerecht of een portie. */
export interface NutrientRow {
  key: MacroKey | DetailKey;
  label: string;
  /** "48,2 g", of "minstens 3,0 g" als de waarde niet van elk ingrediënt bekend is. */
  value: string;
  /** Deel van de energie, alleen bij eiwit, koolhydraten en vet: "31%". */
  share?: string;
  /** Hoort bij de regel erboven, zoals suikers bij koolhydraten. */
  sub: boolean;
  /** De hele regel voor VoiceOver. */
  spoken: string;
}

const DETAIL_LABEL: Record<DetailKey, string> = {
  sugar: 'waarvan suikers',
  satFat: 'waarvan verzadigd',
  fiber: 'Vezels',
  salt: 'Zout',
};
const DETAIL_NAME: Record<DetailKey, string> = { sugar: 'suikers', satFat: 'verzadigd vet', fiber: 'vezels', salt: 'zout' };
const SUB: readonly DetailKey[] = ['sugar', 'satFat'];

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * De voedingswaarden als regels, in de volgorde van een etiket: eiwit, koolhydraten met suikers, vet met verzadigd vet,
 * vezels en zout. Een extra waarde die onbekend is krijgt geen regel; `unknownNote` noemt haar.
 */
export function nutrientRows(m: Macros): NutrientRow[] {
  const shares = energyShares(m);
  const macro = (key: MacroKey, label: string): NutrientRow => {
    const amount = nl(m[key], 1);
    return {
      key,
      label,
      value: `${amount} g`,
      ...(shares ? { share: `${shares[key]}%` } : {}),
      sub: false,
      spoken: shares ? `${label} ${amount} gram, ${shares[key]} procent van de calorieën` : `${label} ${amount} gram`,
    };
  };
  const detail = (key: DetailKey): NutrientRow[] => {
    const value = m[key];
    if (value === undefined) return [];
    const least = m.incomplete?.includes(key) ? 'minstens ' : '';
    const amount = nl(value, 1);
    const label = DETAIL_LABEL[key];
    return [{ key, label, value: `${least}${amount} g`, sub: SUB.includes(key), spoken: `${cap(label)} ${least}${amount} gram` }];
  };
  return [
    macro('protein', 'Eiwit'),
    macro('carbs', 'Koolhydraten'),
    ...detail('sugar'),
    macro('fat', 'Vet'),
    ...detail('satFat'),
    ...detail('fiber'),
    ...detail('salt'),
  ];
}

/** "Niet bekend: suikers, vezels", of null als elke extra waarde bekend is. */
export function unknownNote(m: Macros): string | null {
  const missing = DETAIL_KEYS.filter((key) => m[key] === undefined).map((key) => DETAIL_NAME[key]);
  return missing.length > 0 ? `Niet bekend: ${missing.join(', ')}` : null;
}

/** Korte regel bij een ingrediënt: "148 kcal · E 26 g · K 9 g · V 1 g". */
export function compactMacros(m: Macros): string {
  return `${nl(m.kcal)} kcal · E ${nl(Math.round(m.protein))} g · K ${nl(Math.round(m.carbs))} g · V ${nl(Math.round(m.fat))} g`;
}

/** Dezelfde regel voluit, voor VoiceOver. */
export function spokenMacros(m: Macros): string {
  return `${nl(m.kcal)} kcal, eiwit ${nl(Math.round(m.protein))} gram, koolhydraten ${nl(Math.round(m.carbs))} gram, vet ${nl(Math.round(m.fat))} gram`;
}
