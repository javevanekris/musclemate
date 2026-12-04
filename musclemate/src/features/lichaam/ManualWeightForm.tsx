import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { newId, useBody } from '@/data';
import { MAX_FAT_PCT, MIN_FAT_PCT, validFat } from '@/domain/bodycomp';
import { parseDecimal } from '@/domain/format';
import type { WeightEntry } from '@/domain/types';
import { colors, space } from '@/theme/tokens';
import { Button, Field, Txt } from '@/ui';

import { shareWeight } from '../start/healthSync';
import { parseWeight } from './body';

const FAT_ERROR = `Vul een vetpercentage van ${MIN_FAT_PCT} tot ${MAX_FAT_PCT} in, bijvoorbeeld 18,6`;

/** Gewicht met de hand invoeren, met komma of punt ("82,4" of "82.4"), en eventueel het vetpercentage. */
export function ManualWeightForm({ onSaved, onCancel }: { onSaved: (weightKg: number) => void; onCancel?: () => void }) {
  const addWeight = useBody((s) => s.addWeight);
  const [text, setText] = useState('');
  const [fatText, setFatText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    const weightKg = parseWeight(text);
    if (weightKg === null) return setError('Vul een gewicht in kg in');
    // Leeg is geen vetpercentage; wel iets ingevuld dan moet het kloppen.
    let fatPct: number | undefined;
    if (fatText.trim() !== '') {
      const fat = parseDecimal(fatText);
      if (fat === null || !validFat(fat)) return setError(FAT_ERROR);
      fatPct = Math.round(fat * 10) / 10;
    }
    const entry: WeightEntry = {
      id: newId(), at: new Date().toISOString(), weightKg, ...(fatPct === undefined ? {} : { fatPct }), source: 'handmatig',
    };
    addWeight(entry);
    shareWeight(entry);
    onSaved(weightKg);
  };

  return (
    <View style={styles.root}>
      <Field label="Gewicht in kg" value={text} onChange={setText} placeholder="82,4" />
      <Field label="Vetpercentage" value={fatText} onChange={setFatText} placeholder="18,6" />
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
