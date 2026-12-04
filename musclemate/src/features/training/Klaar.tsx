import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { useTraining } from '@/data';
import { monthNl, timeHM, weekdayLongNl } from '@/domain/dates';
import { isCardioItem } from '@/domain/cardio';
import { nl } from '@/domain/format';
import { advice, volumeKg, workoutEnd } from '@/domain/strength';
import type { ID } from '@/domain/types';
import { colors, fonts, space } from '@/theme/tokens';
import { Button, Cond, Header, Screen, Txt } from '@/ui';

import { shareWorkout } from '../start/healthSync';
import { nameOf, useNow } from './hooks';
import { NoWorkout } from './NoWorkout';
import { newRecords, recordText } from './newRecords';
import { setsByItem } from './session';
import { adviceText, capitalize, setsSummary } from './text';

/**
 * B-Klaar: samenvatting van de lopende training. Opslaan rondt hem af; weggooien kan ook, met sets pas na
 * bevestiging zodat één tik geen gelogd werk wist.
 */
export function Klaar() {
  const active = useTraining((s) => s.active);
  const routines = useTraining((s) => s.routines);
  const workouts = useTraining((s) => s.workouts);
  const exercises = useTraining((s) => s.exercises);
  const finishWorkout = useTraining((s) => s.finishWorkout);
  const cancelWorkout = useTraining((s) => s.cancelWorkout);
  const now = useNow();
  const [note, setNote] = useState<string | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  if (!active) return <NoWorkout title="Training klaar" />;

  const start = new Date(active.startedAt);
  const end = workoutEnd(active.sets, new Date(now));
  const minutes = Math.max(0, Math.round((end.getTime() - start.getTime()) / 60000));
  const routine = routines.find((r) => r.id === active.routineId);
  const records = newRecords(active.sets, workouts);

  // Volgorde van het schema, daarna wat er buiten het schema gedaan is.
  const order: ID[] = [];
  for (const id of [...(routine?.items.map((i) => i.exerciseId) ?? []), ...active.sets.map((s) => s.exerciseId)]) {
    if (!order.includes(id) && active.sets.some((s) => s.exerciseId === id)) order.push(id);
  }

  const byItem = setsByItem(routine?.items ?? [], active.sets);
  const advices = (routine?.items ?? [])
    .map((item, i) => {
      const done = byItem[i];
      if (done.length === 0 || isCardioItem(item)) return null;
      const increment = exercises.find((e) => e.id === item.exerciseId)?.incrementKg ?? 0;
      return adviceText(nameOf(exercises, item.exerciseId), item, advice(item, done, increment));
    })
    .filter((t): t is string => t !== null);

  const hasSets = active.sets.length > 0;
  // Een cardioblok is geen set.
  const strengthSets = active.sets.filter((s) => !s.cardio).length;
  const save = () => {
    const text = note?.trim();
    const done = finishWorkout(text ? text : undefined);
    if (done) shareWorkout(done);
    router.dismissTo('/');
  };
  // Weggooien: niets opslaan en terug naar het trainingsoverzicht.
  const discard = () => {
    cancelWorkout();
    router.dismissTo('/training');
  };

  return (
    <Screen scroll>
      <Header close="/" title="Training klaar" />
      <View style={styles.head}>
        <Txt muted size={15}>
          {capitalize(weekdayLongNl(start))} {start.getDate()} {monthNl(start)}, {timeHM(start)} tot {timeHM(end)}
        </Txt>
        <Cond size={84} accessibilityRole="header">
          {active.name}
        </Cond>
      </View>

      <View style={styles.stats}>
        <Stat value={String(minutes)} label={minutes === 1 ? 'minuut' : 'minuten'} />
        <Stat value={nl(volumeKg(active.sets))} label="kg volume" />
        <Stat value={String(strengthSets)} label={strengthSets === 1 ? 'set' : 'sets'} />
      </View>

      {records.length ? (
        <View style={styles.record}>
          <Txt size={14} weight={600} style={styles.yellow}>
            {records.length === 1 ? 'Record' : 'Records'}
          </Txt>
          {records.map((r) => (
            <Txt key={r.exerciseId} size={16} style={styles.lh}>
              {recordText(r, nameOf(exercises, r.exerciseId))}
            </Txt>
          ))}
        </View>
      ) : null}

      {order.length ? (
        <View style={styles.list}>
          {order.map((id, i) => (
            <View key={id} style={[styles.row, i > 0 && styles.rowLine]}>
              <Txt style={styles.shrink}>{nameOf(exercises, id)}</Txt>
              <Txt muted size={15} style={styles.shrink}>
                {setsSummary(active.sets.filter((s) => s.exerciseId === id))}
              </Txt>
            </View>
          ))}
        </View>
      ) : (
        <Txt muted size={16} style={styles.empty}>
          Nog geen sets gelogd. Zonder sets wordt er niets opgeslagen.
        </Txt>
      )}

      {advices.length ? (
        <View style={styles.advice}>
          <Txt muted size={15}>
            Volgende keer
          </Txt>
          <Txt size={16} style={styles.lh}>
            {advices.join(' ')}
          </Txt>
        </View>
      ) : null}

      <View style={styles.fill} />
      <View style={styles.footer}>
        {!hasSets ? (
          // Zonder sets valt er niets te verliezen: meteen stoppen.
          <Button title="Stoppen zonder opslaan" onPress={discard} />
        ) : confirmDiscard ? (
          <View style={styles.confirm} accessibilityRole="alert">
            <Txt size={16} style={styles.lh}>
              Training weggooien? De gelogde sets gaan verloren.
            </Txt>
            <Button title="Weggooien" variant="secondary" onPress={discard} />
            <View style={styles.center}>
              <Button title="Annuleren" variant="text" onPress={() => setConfirmDiscard(false)} />
            </View>
          </View>
        ) : (
          <>
            {note !== null ? (
              <TextInput
                value={note}
                onChangeText={setNote}
                placeholder="Hoe ging het?"
                placeholderTextColor={colors.muted}
                accessibilityLabel="Notitie"
                multiline
                style={styles.note}
              />
            ) : null}
            <Button title="Opslaan" onPress={save} />
            <View style={styles.links}>
              {note === null ? <Button title="Notitie toevoegen" variant="text" onPress={() => setNote('')} /> : null}
              <Button title="Training weggooien" variant="text" onPress={() => setConfirmDiscard(true)} />
            </View>
          </>
        )}
      </View>
    </Screen>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.stat}>
      <Cond size={48}>{value}</Cond>
      <Txt muted size={14}>
        {label}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { paddingTop: 6, rowGap: space.xs },
  stats: { paddingTop: 14, flexDirection: 'row', columnGap: space.md },
  stat: { flex: 1 },
  record: {
    marginTop: space.lg,
    paddingVertical: space.md,
    paddingHorizontal: 14,
    borderWidth: 2,
    borderColor: colors.yellow,
    borderRadius: 10,
    rowGap: space.xs,
  },
  yellow: { color: colors.yellow },
  lh: { lineHeight: 22 },
  list: { paddingTop: space.md },
  row: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: space.md,
  },
  rowLine: { borderTopWidth: 1, borderTopColor: colors.line },
  shrink: { flexShrink: 1 },
  empty: { paddingTop: space.lg },
  advice: { paddingTop: space.md, borderTopWidth: 1, borderTopColor: colors.line, rowGap: space.xs },
  fill: { flex: 1, minHeight: space.xl },
  footer: { paddingBottom: space.lg, rowGap: space.sm },
  note: {
    minHeight: 88,
    padding: space.md,
    borderRadius: 10,
    backgroundColor: colors.raised,
    color: colors.text,
    fontFamily: fonts.body[400],
    fontSize: 16,
    textAlignVertical: 'top',
  },
  center: { alignItems: 'center' },
  links: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: space.md },
  confirm: {
    paddingVertical: space.md,
    paddingHorizontal: 14,
    borderWidth: 2,
    borderColor: colors.yellow,
    borderRadius: 10,
    rowGap: space.sm,
  },
});
