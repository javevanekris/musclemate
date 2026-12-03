import { useEffect, useState } from 'react';

import type { Food } from '@/domain/types';
import { searchFoods } from '@/services/food/off';

export const SEARCH_DELAY_MS = 400;
export const SEARCH_MIN_CHARS = 3;

type State = { foods: Food[]; loading: boolean; error: string | null };
const idle: State = { foods: [], loading: false, error: null };

/** Zoekt na 400 ms stilte in Open Food Facts, pas vanaf 3 tekens; een oudere zoekopdracht overschrijft niets. */
export function useOffSearch(query: string): State & { active: boolean } {
  const q = query.trim();
  const active = q.length >= SEARCH_MIN_CHARS;
  const [state, setState] = useState<State>(idle);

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
          if (!stale) setState({ foods, loading: false, error: null });
        },
        (e: unknown) => {
          if (!stale) setState({ foods: [], loading: false, error: e instanceof Error ? e.message : 'Geen verbinding met Open Food Facts' });
        },
      );
    }, SEARCH_DELAY_MS);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [q, active]);

  return { ...state, active };
}
