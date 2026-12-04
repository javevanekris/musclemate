import type { Supplement, SupplementMoment } from '@/domain/types';

/** De momenten in de volgorde van een dag, met het label voor de keuzeknoppen. */
export const MOMENTS: { moment: SupplementMoment; label: string }[] = [
  { moment: 'ochtend', label: 'Ochtend' },
  { moment: 'voor training', label: 'Voor training' },
  { moment: 'na training', label: 'Na training' },
  { moment: 'avond', label: 'Avond' },
];

const order = (m: SupplementMoment) => MOMENTS.findIndex((x) => x.moment === m);

/** Op moment van de dag en daarbinnen op naam. */
export function sortSupplements(list: Supplement[]): Supplement[] {
  return [...list].sort((a, b) => order(a.moment) - order(b.moment) || a.name.localeCompare(b.name, 'nl'));
}

/** "5 g, ochtend"; zonder dosis alleen het moment. */
export function supplementDetail(s: Supplement): string {
  return s.dose.trim() === '' ? s.moment : `${s.dose.trim()}, ${s.moment}`;
}
