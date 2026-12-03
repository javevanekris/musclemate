import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { decimal } from '@/domain/format';
import { kitchenScale, type KitchenScaleDevice } from '@/services/kitchenScale';
import { colors, radius, space } from '@/theme/tokens';
import { Button, Cond, Txt } from '@/ui';

export const SCALE_TIMEOUT_MS = 15000;

type Reading = { grams: number; stable: boolean };
const round1 = (n: number) => Math.round(n * 10) / 10;

/**
 * Weegt met de keukenweegschaal: zoekt een schaal, toont de grammen live, Tarra onthoudt de huidige waarde als nul.
 * Zonder schaal na 15 seconden blijft alles met de hand in te typen; dit paneel is alleen een gemak.
 */
export function KitchenScalePanel({ onUse, onClose }: { onUse: (grams: number) => void; onClose: () => void }) {
  const [attempt, setAttempt] = useState(0);
  const [device, setDevice] = useState<KitchenScaleDevice | null>(null);
  const [timedOut, setTimedOut] = useState(false);
  const [reading, setReading] = useState<Reading | null>(null);
  const [tare, setTare] = useState(0);

  useEffect(() => {
    setDevice(null);
    setTimedOut(false);
    const stop = kitchenScale.scan((d) => setDevice((current) => current ?? d));
    const timer = setTimeout(() => setTimedOut(true), SCALE_TIMEOUT_MS);
    return () => {
      stop();
      clearTimeout(timer);
    };
  }, [attempt]);

  const deviceId = device?.id;
  useEffect(() => {
    if (!deviceId) return;
    return kitchenScale.watch(deviceId, (grams, stable) => {
      if (Number.isFinite(grams)) setReading({ grams, stable });
    });
  }, [deviceId]);

  const shown = reading ? Math.max(0, round1(reading.grams - tare)) : null;
  const lost = !device && timedOut;

  return (
    <View style={styles.panel}>
      {lost ? (
        <>
          <Txt weight={600}>Geen keukenweegschaal gevonden</Txt>
          <Txt muted size={15}>
            Zet de weegschaal aan en probeer het opnieuw, of typ het gewicht zelf in.
          </Txt>
          <View style={styles.buttons}>
            <Button title="Opnieuw zoeken" variant="secondary" onPress={() => setAttempt((a) => a + 1)} />
            <Button title="Sluiten" variant="text" onPress={onClose} />
          </View>
        </>
      ) : (
        <>
          <Txt muted size={15}>
            {!device ? 'Zoeken naar keukenweegschaal...' : !reading ? 'Wacht op de weegschaal...' : reading.stable ? 'Stabiel' : 'Aan het wegen...'}
          </Txt>
          <Cond size={56}>{shown === null ? '-' : `${decimal(shown)} g`}</Cond>
          <View style={styles.buttons}>
            <Button
              title="Tarra"
              variant="secondary"
              disabled={!reading}
              onPress={() => reading && setTare(reading.grams)}
            />
            <Button title="Gebruik dit gewicht" disabled={shown === null || shown <= 0} onPress={() => shown && onUse(shown)} />
            <Button title="Sluiten" variant="text" onPress={onClose} />
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { padding: space.lg, borderRadius: radius.button + 2, backgroundColor: colors.raised, rowGap: space.sm },
  buttons: { rowGap: space.sm },
});
