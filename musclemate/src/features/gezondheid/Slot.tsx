import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { space } from '@/theme/tokens';
import { Button, Cond, Screen, Txt } from '@/ui';

import { useLock } from './lock';
import { PHONE, UNLOCK } from '@/platform/names';

/**
 * Het slot om Gezondheid. Zolang het dicht is staat er niets van de inhoud op het scherm. Bij het openen van het
 * tabblad vraagt de app één keer om Face ID; lukt dat niet, dan blijft de knop staan.
 */
export function Slot({ children }: { children: ReactNode }) {
  const status = useLock((s) => s.status);
  const busy = useLock((s) => s.busy);
  const unlock = useLock((s) => s.unlock);
  // Eén vraag per keer dat je het tabblad opent: na annuleren niet meteen opnieuw.
  const asked = useRef(false);

  useFocusEffect(
    useCallback(() => {
      if (status === 'locked' && !asked.current) {
        asked.current = true;
        void unlock();
      }
      if (status === 'open') asked.current = false;
    }, [status, unlock]),
  );
  useFocusEffect(
    useCallback(
      () => () => {
        asked.current = false;
      },
      [],
    ),
  );

  if (status === 'open' || status === 'unprotected') return <>{children}</>;

  return (
    <Screen tabBar>
      <View style={styles.root}>
        <Cond size={40} accessibilityRole="header">
          Gezondheid
        </Cond>
        {status === 'locked' ? (
          <>
            <Txt muted size={16} style={styles.text}>
              Dit onderdeel zit op slot. Ontgrendel het met {UNLOCK} of de toegangscode van je {PHONE}.
            </Txt>
            <View style={styles.action}>
              <Button title="Ontgrendel" disabled={busy} onPress={() => void unlock()} />
            </View>
          </>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  root: { paddingTop: space.xl, rowGap: space.sm },
  text: { lineHeight: 22 },
  action: { marginTop: space.md },
});
