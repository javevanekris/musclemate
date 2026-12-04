import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useSleep } from '@/data';
import { dateNl, fromISODate, parseDateNl, toISODate } from '@/domain/dates';
import { colors, space } from '@/theme/tokens';
import { Button, Field, Txt } from '@/ui';

import { nightFromTimes } from './clock';

const DATE_ERROR = 'Vul de datum in als dag-maand-jaar, bijvoorbeeld 3-12-2026';

/**
 * Een nacht met de hand invoeren: naar bed en opgestaan als uu:mm. De datum is de dag van opstaan en staat op vandaag;
 * met een eerdere datum vul je een gemiste nacht in. Een nacht die er al staat voor die dag wordt vervangen.
 */
export function SleepForm({ onDone }: { onDone: () => void }) {
  const upsertNight = useSleep((s) => s.upsertNight);
  const [day, setDay] = useState(() => dateNl(toISODate(new Date())));
  const [bed, setBed] = useState('');
  const [wake, setWake] = useState('');
  const [error, setError] = useState<string | null>(null);

  const edit = (set: (v: string) => void) => (v: string) => {
    setError(null);
    set(v);
  };

  const submit = () => {
    const iso = parseDateNl(day);
    if (iso === null) return setError(DATE_ERROR);
    if (iso > toISODate(new Date())) return setError('Die datum ligt in de toekomst');
    const result = nightFromTimes(bed, wake, fromISODate(iso));
    if (!result.ok) return setError(result.error);
    if (Date.parse(result.night.wakeAt) > Date.now()) return setError('Dat tijdstip van opstaan ligt in de toekomst');
    upsertNight(result.night);
    onDone();
  };

  return (
    <View style={styles.root}>
      <Txt weight={600}>Nacht invoeren</Txt>
      <Txt muted size={15}>
        Vul in hoe laat je naar bed ging en opstond. Voor een eerdere nacht pas je de datum aan.
      </Txt>
      <Field label="Opgestaan op" value={day} onChange={edit(setDay)} keyboard="numbers-and-punctuation" />
      <Field label="Naar bed" value={bed} onChange={edit(setBed)} placeholder="23:38" keyboard="numbers-and-punctuation" />
      <Field label="Opgestaan" value={wake} onChange={edit(setWake)} placeholder="06:50" keyboard="numbers-and-punctuation" />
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
