import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { newId, useBody } from '@/data';
import type { WeightEntry } from '@/domain/types';
import { colors, space } from '@/theme/tokens';
import { Button, Field, Txt } from '@/ui';

import { shareWeight } from '../start/healthSync';
import { parseWeight } from './body';

/** Gewicht met de hand invoeren, met komma of punt ("82,4" of "82.4"). */
export function ManualWeightForm({ onSaved, onCancel }: { onSaved: (weightKg: number) => void; onCancel?: () => void }) {
  const addWeight = useBody((s) => s.addWeight);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    const weightKg = parseWeight(text);
    if (weightKg === null) return setError('Vul een gewicht in kg in');
    const entry: WeightEntry = { id: newId(), at: new Date().toISOString(), weightKg, source: 'handmatig' };
    addWeight(entry);
    shareWeight(entry);
    onSaved(weightKg);
  };

  return (
    <View style={styles.root}>
      <Field label="Gewicht in kg" value={text} onChange={setText} placeholder="82,4" />
      {error ? (
        <Txt style={styles.error} accessibilityRole="alert">
          {error}
        </Txt>
      ) : null}
      <Button title="Opslaan" onPress={submit} />
      {onCancel ? <Button title="Annuleren" variant="text" onPress={onCancel} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { rowGap: space.md },
  error: { color: colors.yellow },
});
