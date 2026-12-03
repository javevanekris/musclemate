import { useEffect, useState } from 'react';

import { useTraining } from '@/data';
import type { Exercise, ID } from '@/domain/types';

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

/** Oefening bij id uit de store. */
export function useExercise(id: ID | undefined): Exercise | undefined {
  return useTraining((s) => (id ? s.exercises.find((e) => e.id === id) : undefined));
}

/** Naam van een oefening; een verwijderde oefening houdt haar id als naam. */
export function nameOf(exercises: Exercise[], id: ID): string {
  return exercises.find((e) => e.id === id)?.name ?? id;
}
