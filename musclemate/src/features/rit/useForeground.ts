import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { useRide } from '@/data';
import type { ActiveRide } from '@/data';

/** Zichtbaar: actief, of nog niet bekend (de app is net gestart, of de test kent geen stand). "inactive" en "background" tellen niet mee. */
function visible(): boolean {
  const state = AppState.currentState;
  return typeof state !== 'string' || state === 'active';
}

/**
 * De lopende rit zoals het scherm hem tekent: alleen zolang de app zichtbaar is volgt dit de store. In de
 * achtergrond (telefoon op slot) blijft de laatste stand staan, zodat kaart en samenvatting niet elke seconde
 * opnieuw rekenen; bij terugkomen is hij meteen bij. De metingen zelf gaan gewoon door in de store.
 */
export function useForegroundRide(): ActiveRide | null {
  const [ride, setRide] = useState(() => useRide.getState().ride);
  useEffect(() => {
    const sync = () => setRide(useRide.getState().ride);
    sync();
    const unwatch = useRide.subscribe(() => {
      if (visible()) sync();
    });
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') sync();
    });
    return () => {
      unwatch();
      sub.remove();
    };
  }, []);
  return ride;
}

/** Tikt elke `ms` milliseconden zolang de app zichtbaar is; in de achtergrond staat de klok stil. */
export function useForegroundTick(ms: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    let id: ReturnType<typeof setInterval> | undefined;
    const start = () => {
      if (id !== undefined) return;
      setNow(Date.now());
      id = setInterval(() => setNow(Date.now()), ms);
    };
    const stop = () => {
      clearInterval(id);
      id = undefined;
    };
    if (visible()) start();
    const sub = AppState.addEventListener('change', (state) => (state === 'active' ? start() : stop()));
    return () => {
      stop();
      sub.remove();
    };
  }, [ms]);
  return now;
}
