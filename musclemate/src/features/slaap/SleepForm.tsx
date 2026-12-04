import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useSleep } from '@/data';
import { colors, space } from '@/theme/tokens';
import { Button, Field, Txt } from '@/ui';

import { nightFromTimes } from './clock';

/** Een nacht met de hand invoeren: naar bed en opgestaan als uu:mm. Opstaan is vandaag. */
export function SleepForm({ onDone }: { onDone: () => void }) {
  const upsertNight = useSleep((s) => s.upsertNight);
  const [bed, setBed] = useState('');
  const [wake, setWake] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    const result = nightFromTimes(bed, wake, new Date());
    if (!result.ok) return setError(result.error);
    upsertNight(result.night);
    onDone();
  };

  return (
    <View style={styles.root}>
      <Txt weight={600}>Nacht invoeren</Txt>
      <Txt muted size={15}>
        Vul in hoe laat je naar bed ging en vanochtend opstond.
      </Txt>
      <Field label="Naar bed" value={bed} onChange={setBed} placeholder="23:38" keyboard="numbers-and-punctuation" />
      <Field label="Opgestaan" value={wake} onChange={setWake} placeholder="06:50" keyboard="numbers-and-punctuation" />
      {error ? (
        <Txt style={styles.error} accessibilityRole="alert">
          {error}
        </Txt>
      ) : null}
      <Button title="Opslaan" onPress={submit} />
      <Button title="Annuleren" variant="text" onPress={onDone} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { rowGap: space.md, paddingTop: space.md },
  error: { color: colors.yellow },
});
