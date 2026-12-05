import { useEffect } from 'react';
import { AppState } from 'react-native';

import { flushRide, useHydrated, useRide } from '@/data';
import { location } from '@/services/location';

/**
 * Houdt een lopende rit bij vanuit de root. Pas na de hydratie naar locatie luisteren, anders valt addFixes op een
 * nog lege store. Gaat de app naar de achtergrond, dan wordt de rit meteen weggeschreven. Staat bij het openen een
 * rit gepauzeerd met closedAt (de app was gesloten), dan stoppen de metingen; Hervatten start ze weer.
 * Zonder rit staat de GPS altijd uit.
 */
export function useRideKeeper(): void {
  const hydrated = useHydrated();

  useEffect(() => {
    if (!hydrated) return;
    const ride = useRide.getState().ride;
    // Geen rit, of een rit die de app sloot: dan hoort de GPS (die iOS bij het opstarten herstelt) uit te staan.
    if (!ride || (ride.paused && ride.closedAt !== null)) location.stop().catch(() => undefined);
    const unsubscribe = location.subscribe((fixes) => useRide.getState().addFixes(fixes));
    // Geen rit betekent geen GPS: ook als de rit wegvalt buiten opslaan of weggooien om (Alles wissen).
    const unwatch = useRide.subscribe((state, prev) => {
      if (prev.ride && !state.ride) location.stop().catch(() => undefined);
    });
    return () => {
      unsubscribe();
      unwatch();
    };
  }, [hydrated]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') flushRide();
    });
    return () => sub.remove();
  }, []);
}
