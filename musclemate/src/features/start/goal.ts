import { DEFAULT_CARBS_FAT, gramsFromProtein } from '@/domain/macros';
import type { GoalType } from '@/domain/types';

export const GOAL_LABELS: { type: GoalType; label: string }[] = [
  { type: 'afvallen', label: 'Afvallen en sterker worden' },
  { type: 'opbouwen', label: 'Spiermassa opbouwen' },
  { type: 'behouden', label: 'Op gewicht blijven' },
];

/**
 * Voorstel per doel. Mifflin-St Jeor kan niet zonder gegevens van de gebruiker, dus de kcal staan vast per doel;
 * Instellingen past ze aan. Koolhydraten en vet delen wat na het eiwit overblijft in de standaardverhouding, zodat de
 * grammen optellen tot het kcal-doel en een eerdere keuze het voorstel van een volgende niet verschuift.
 */
export function goalProposal(type: GoalType): { kcal: number; proteinG: number; carbsG: number; fatG: number } {
  const kcal = type === 'afvallen' ? 2400 : type === 'opbouwen' ? 2900 : 2650;
  const { proteinG, carbsG, fatG } = gramsFromProtein(kcal, 160, DEFAULT_CARBS_FAT);
  return { kcal, proteinG, carbsG, fatG };
}
