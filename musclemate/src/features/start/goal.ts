import type { GoalType } from '@/domain/types';

export const GOAL_LABELS: { type: GoalType; label: string }[] = [
  { type: 'afvallen', label: 'Afvallen en sterker worden' },
  { type: 'opbouwen', label: 'Spiermassa opbouwen' },
  { type: 'behouden', label: 'Op gewicht blijven' },
];

/**
 * Voorstel per doel. Mifflin-St Jeor kan niet zonder gegevens van de gebruiker, dus de kcal staan vast per doel;
 * Instellingen past ze aan.
 */
export function goalProposal(type: GoalType): { kcal: number; proteinG: number } {
  const kcal = type === 'afvallen' ? 2400 : type === 'opbouwen' ? 2900 : 2650;
  return { kcal, proteinG: 160 };
}
