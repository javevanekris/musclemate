import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

/**
 * De tijd van nu, voor schermen die blijven bestaan (de tabbladen). Zo'n scherm tekent alleen opnieuw als zijn gegevens
 * veranderen: na een nacht op de achtergrond stond het nog op gisteren. Deze hook tekent het scherm opnieuw zodra de
 * app weer naar voren komt.
 */
export function useFreshNow(): Date {
  const [, setTick] = useState(0);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setTick((n) => n + 1);
    });
    return () => subscription.remove();
  }, []);
  return new Date();
}
