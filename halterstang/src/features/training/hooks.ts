import { useEffect, useState } from 'react';
import { useWindowDimensions } from 'react-native';

import { useTraining } from '@/data';
import type { Exercise, ID } from '@/domain/types';
import { space } from '@/theme/tokens';

/**
 * De huidige tijd in milliseconden, elke `intervalMs` opnieuw. Timers rekenen hiermee vanaf tijdstempels,
 * zodat ze na een tijd op de achtergrond meteen weer kloppen.
 */
export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

// Breedte van de ontwerpen (414 min 2 × 24); op bredere schermen niet breder.
const DESIGN_WIDTH = 366;

/** Breedte tussen de zijmarges, voor tekeningen als de halterstang. */
export function useContentWidth(): number {
  const { width } = useWindowDimensions();
  return Math.max(0, Math.min(DESIGN_WIDTH, width - 2 * space.side));
}

/** Oefening bij id uit de store. */
export function useExercise(id: ID | undefined): Exercise | undefined {
  return useTraining((s) => (id ? s.exercises.find((e) => e.id === id) : undefined));
}

/** Naam van een oefening; een verwijderde oefening houdt haar id als naam. */
export function nameOf(exercises: Exercise[], id: ID): string {
  return exercises.find((e) => e.id === id)?.name ?? id;
}
