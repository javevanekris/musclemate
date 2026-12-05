import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { location } from '@/services/location';
import { space } from '@/theme/tokens';
import { Button, Txt } from '@/ui';

type Count = { n: number; last: number; acc: number } | null;

const clock = (t: number) => new Date(t).toLocaleTimeString('nl-NL', { hour12: false });

/** Tijdelijke proef: telt gps-punten met de telefoon op slot. Verdwijnt weer in de laatste taak van de ritten-functie. */
export function LocationTrial() {
  const [running, setRunning] = useState(false);
  const [count, setCount] = useState<Count>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(
    () =>
      location.subscribe((fixes) => {
        const last = fixes[fixes.length - 1];
        if (last) setCount((c) => ({ n: (c?.n ?? 0) + fixes.length, last: last.t, acc: last.acc }));
      }),
    [],
  );

  if (!location.supported()) return null;

  const start = async () => {
    setMessage(null);
    if ((await location.requestPermission()) !== 'granted') {
      setMessage('Geen toestemming voor locatie.');
      return;
    }
    setCount(null);
    await location.start('wandelen');
    setRunning(true);
  };
  const stop = async () => {
    await location.stop();
    setRunning(false);
  };

  return (
    <View style={styles.section}>
      <Txt muted size={15} accessibilityRole="header" style={styles.title}>
        Locatieproef
      </Txt>
      <Txt muted size={14} style={styles.note}>
        Start de proef, zet je telefoon op slot en loop een paar minuten. De teller hoort door te lopen.
      </Txt>
      <View style={styles.actions}>
        <Button title="Start proef" variant="secondary" onPress={start} />
        <Button title="Stop proef" variant="text" onPress={stop} />
      </View>
      <Txt style={styles.note}>
        {count ? `${count.n} punten, laatste ${clock(count.last)}, nauwkeurigheid ${Math.round(count.acc)} m` : running ? 'Wacht op het eerste punt...' : 'Nog geen punten'}
      </Txt>
      {message ? (
        <Txt style={styles.note} accessibilityRole="alert">
          {message}
        </Txt>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { paddingTop: space.lg },
  title: { paddingBottom: 6 },
  note: { paddingTop: space.sm, lineHeight: 20 },
  actions: { paddingTop: space.md, rowGap: space.sm },
});
