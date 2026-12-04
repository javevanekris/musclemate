import { useEffect, useState } from 'react';

import type { Food } from '@/domain/types';
import { isArtifact } from '@/platform/target';
import { searchFoods } from '@/services/food/off';

export const SEARCH_DELAY_MS = 400;
export const SEARCH_MIN_CHARS = 3;

type State = { foods: Food[]; loading: boolean; error: string | null };
/** `query` is de zoektekst waar de uitkomst bij hoort. */
type Result = State & { query: string };
const idle: Result = { foods: [], loading: false, error: null, query: '' };

/**
 * Zoekt na 400 ms stilte in Open Food Facts, pas vanaf 3 tekens; een oudere zoekopdracht overschrijft niets.
 * `available` is onwaar in het artifact, dat Open Food Facts niet kan bereiken: dan wordt er nooit gezocht.
 */
export function useOffSearch(query: string): State & { active: boolean; available: boolean } {
  const q = query.trim();
  const available = !isArtifact();
  const active = available && q.length >= SEARCH_MIN_CHARS;
  const [state, setState] = useState<Result>(idle);

  useEffect(() => {
    if (!active) {
      setState(idle);
      return;
    }
    let stale = false;
    const timer = setTimeout(() => {
      setState((s) => ({ ...s, loading: true, error: null }));
      searchFoods(q).then(
        (foods) => {
          if (!stale) setState({ foods, loading: false, error: null, query: q });
        },
        (e: unknown) => {
          if (!stale) setState({ foods: [], loading: false, error: e instanceof Error ? e.message : 'Geen verbinding met Open Food Facts', query: q });
        },
      );
    }, SEARCH_DELAY_MS);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [q, active]);

  // Tijdens de 400 ms stilte en het zoeken hoort de vorige uitkomst niet bij deze tekst: dat telt als laden,
  // anders staat er even "Geen producten gevonden" voordat er gezocht is.
  const settled = state.query === q && !state.loading;
  if (active && !settled) return { foods: [], loading: true, error: null, active, available };
  return { foods: state.foods, loading: false, error: state.error, active, available };
}
