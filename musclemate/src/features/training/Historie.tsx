import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useTraining } from '@/data';
import { addDays, monthNl, shortDateNl, startOfWeek, toISODate, weekdayNl } from '@/domain/dates';
import { nl } from '@/domain/format';
import { volumeKg } from '@/domain/strength';
import { colors, space } from '@/theme/tokens';
import type { Exercise, Workout } from '@/domain/types';
import { Button, Cond, EmptyState, Header, Screen, Tap, Txt, useFreshNow } from '@/ui';

import { nameOf } from './hooks';
import { capitalize, cardioBlockText, joinNl, weightText } from './text';

const HEADS = ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'];
const RECENT = 10;

/** B-Historie: kalender van een maand met de trainingsdagen, en de recente trainingen. */
export function Historie() {
  const workouts = useTraining((s) => s.workouts);
  const exercises = useTraining((s) => s.exercises);
  const removeWorkout = useTraining((s) => s.removeWorkout);
  const removeSet = useTraining((s) => s.removeSet);
  const [openId, setOpenId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  // 0 is deze maand, −1 de vorige.
  const [offset, setOffset] = useState(0);

  const now = useFreshNow();
  const month = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const trained = new Set(workouts.map((w) => toISODate(new Date(w.startedAt))));
  const today = toISODate(now);

  // Volle weken van maandag tot zondag rond de maand.
  const first = startOfWeek(month);
  const last = addDays(new Date(month.getFullYear(), month.getMonth() + 1, 1), -1);
  const cells: Date[] = [];
  for (let d = first; d <= last || cells.length % 7 !== 0; d = addDays(d, 1)) cells.push(d);

  const trainedInMonth = cells.filter((d) => d.getMonth() === month.getMonth() && trained.has(toISODate(d)));
  const title = `${capitalize(monthNl(month))} ${month.getFullYear()}`;
  const spoken =
    `Kalender van ${monthNl(month)} ${month.getFullYear()}. ` +
    (trainedInMonth.length
      ? `Getraind op ${joinNl(trainedInMonth.map((d) => `${d.getDate()} ${monthNl(d)}`))}.`
      : 'Geen trainingen deze maand.');

  const recent = [...workouts].reverse().slice(0, RECENT);

  return (
    <Screen tabBar scroll>
      <Header back={{ label: 'Training', href: '/training' }} />
      <Cond size={56} accessibilityRole="header" style={styles.title}>
        Geschiedenis
      </Cond>

      <View style={styles.monthBar}>
        <Txt weight={600} accessibilityRole="header">
          {title}
        </Txt>
        <View style={styles.monthButtons}>
          <MonthButton label="Vorige maand" direction="left" onPress={() => setOffset((o) => o - 1)} />
          <MonthButton label="Volgende maand" direction="right" onPress={() => setOffset((o) => o + 1)} />
        </View>
      </View>

      <View accessible accessibilityRole="image" accessibilityLabel={spoken} style={styles.calendar}>
        <View style={styles.week}>
          {HEADS.map((h) => (
            <Txt key={h} muted size={13} style={styles.head}>
              {h}
            </Txt>
          ))}
        </View>
        {Array.from({ length: cells.length / 7 }, (_, row) => (
          <View key={row} style={styles.week}>
            {cells.slice(row * 7, row * 7 + 7).map((d) => {
              const iso = toISODate(d);
              const done = trained.has(iso);
              const outside = d.getMonth() !== month.getMonth();
              return (
                <View key={iso} style={[styles.cell, done && styles.cellDone, iso === today && styles.cellToday]}>
                  <Txt
                    size={16}
                    weight={done || iso === today ? 600 : 400}
                    muted={outside && !done}
                    style={done ? styles.darkText : null}
                  >
                    {d.getDate()}
                  </Txt>
                </View>
              );
            })}
          </View>
        ))}
      </View>

      <View style={styles.list}>
        {recent.length ? (
          <>
            <Txt muted size={15} accessibilityRole="header" style={styles.heading}>
              Recente trainingen
            </Txt>
            {recent.map((w) => {
              const start = new Date(w.startedAt);
              const minutes = w.finishedAt ? Math.round((Date.parse(w.finishedAt) - start.getTime()) / 60000) : null;
              return (
                <View key={w.id} style={styles.entry}>
                  <Tap
                    onPress={() => {
                      setOpenId(openId === w.id ? null : w.id);
                      setConfirmId(null);
                    }}
                    accessibilityLabel={`${w.name}, ${weekdayNl(start)} ${shortDateNl(start)}`}
                    accessibilityState={{ expanded: openId === w.id }}
                    style={styles.row}
                  >
                    <Txt muted size={15} style={styles.dateCol}>
                      {weekdayNl(start)} {shortDateNl(start)}
                    </Txt>
                    <Txt numberOfLines={1} style={styles.name}>
                      {w.name}
                    </Txt>
                    <Txt muted size={15}>
                      {minutes !== null ? `${minutes} min, ` : ''}
                      {nl(volumeKg(w.sets))} kg
                    </Txt>
                  </Tap>
                  {openId === w.id ? (
                    <Detail
                      workout={w}
                      exercises={exercises}
                      confirming={confirmId === w.id}
                      onConfirm={(on) => setConfirmId(on ? w.id : null)}
                      onRemoveSet={(index) => removeSet(w.id, index)}
                      onRemove={() => {
                        removeWorkout(w.id);
                        setOpenId(null);
                        setConfirmId(null);
                      }}
                    />
                  ) : null}
                </View>
              );
            })}
          </>
        ) : (
          <EmptyState title="Nog geen trainingen" hint="Afgeronde trainingen verschijnen hier en in de kalender." />
        )}
      </View>
    </Screen>
  );
}

/** De sets van één training, elk te verwijderen, en de training zelf met een bevestiging. */
function Detail({
  workout,
  exercises,
  confirming,
  onConfirm,
  onRemoveSet,
  onRemove,
}: {
  workout: Workout;
  exercises: Exercise[];
  confirming: boolean;
  onConfirm: (on: boolean) => void;
  onRemoveSet: (index: number) => void;
  onRemove: () => void;
}) {
  return (
    <View style={styles.detail}>
      {workout.sets.length === 0 ? (
        <Txt muted size={15} style={styles.noSets}>
          Geen sets in deze training
        </Txt>
      ) : null}
      {workout.sets.map((s, i) => {
        const name = nameOf(exercises, s.exerciseId);
        const what = s.cardio ? cardioBlockText(s.cardio) : `${weightText(s.weightKg)} × ${s.reps}`;
        return (
          <View key={`${s.doneAt}-${i}`} style={styles.setRow}>
            <Txt size={15} numberOfLines={1} style={styles.name}>
              {name}
            </Txt>
            <Txt muted size={15}>
              {what}
            </Txt>
            <Tap onPress={() => onRemoveSet(i)} accessibilityLabel={`${name}, ${what} verwijderen`} style={styles.setRemove}>
              <Txt size={15} weight={500} style={styles.underline}>
                Verwijder
              </Txt>
            </Tap>
          </View>
        );
      })}
      {confirming ? (
        <View style={styles.actions}>
          <Button title="Ja, verwijder training" variant="text" onPress={onRemove} />
          <Button title="Annuleren" variant="text" onPress={() => onConfirm(false)} />
        </View>
      ) : (
        <View style={styles.actions}>
          <Button title="Training verwijderen" variant="text" onPress={() => onConfirm(true)} />
        </View>
      )}
    </View>
  );
}

function MonthButton({ label, direction, onPress }: { label: string; direction: 'left' | 'right'; onPress: () => void }) {
  return (
    <Tap onPress={onPress} accessibilityLabel={label} style={styles.monthButton}>
      <Svg width={10} height={18} viewBox="0 0 10 18">
        <Path
          d={direction === 'left' ? 'M9 1L1 9l8 8' : 'M1 1l8 8-8 8'}
          stroke={colors.text}
          strokeWidth={2.4}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </Svg>
    </Tap>
  );
}

const styles = StyleSheet.create({
  title: { marginTop: space.xs },
  monthBar: { paddingTop: 6, minHeight: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  monthButtons: { flexDirection: 'row', columnGap: 6 },
  monthButton: {
    width: space.touch,
    height: space.touch,
    borderRadius: 8,
    backgroundColor: colors.raised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calendar: { paddingTop: space.sm, rowGap: space.xs },
  week: { flexDirection: 'row', columnGap: 6 },
  head: { flex: 1, textAlign: 'center', lineHeight: 20 },
  cell: { flex: 1, height: 38, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  cellDone: { backgroundColor: colors.text },
  cellToday: { borderWidth: 3, borderColor: colors.yellow },
  darkText: { color: colors.dark },
  list: { paddingTop: space.lg },
  heading: { marginBottom: 6 },
  entry: { borderTopWidth: 1, borderTopColor: colors.line },
  detail: { paddingBottom: space.sm },
  noSets: { paddingVertical: space.sm },
  setRow: { minHeight: space.touch, flexDirection: 'row', alignItems: 'center', columnGap: space.md },
  setRemove: { minHeight: space.touch, justifyContent: 'center' },
  underline: { textDecorationLine: 'underline' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.lg, alignItems: 'center' },
  row: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: space.sm,
  },
  dateCol: { width: 76 },
  name: { flex: 1 },
});
