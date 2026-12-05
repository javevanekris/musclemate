import { useEffect } from 'react';
import { AppState } from 'react-native';

import { flushRide, useHydrated, useRide } from '@/data';
import { location } from '@/services/location';

/**
 * Houdt een lopende rit bij vanuit de root. Pas na de hydratie naar locatie luisteren, anders valt addFixes op een
 * nog lege store. Gaat de app naar de achtergrond, dan wordt de rit meteen weggeschreven. Staat bij het openen een
 * rit gepauzeerd met closedAt (de app was gesloten), dan stoppen de metingen; Hervatten start ze weer.
 */
export function useRideKeeper(): void {
  const hydrated = useHydrated();

  useEffect(() => {
    if (!hydrated) return;
    const ride = useRide.getState().ride;
    if (ride?.paused && ride.closedAt !== null) location.stop().catch(() => undefined);
    return location.subscribe((fixes) => useRide.getState().addFixes(fixes));
  }, [hydrated]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') flushRide();
    });
    return () => sub.remove();
  }, []);
}
