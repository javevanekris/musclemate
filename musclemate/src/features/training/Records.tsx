import { StyleSheet, View } from 'react-native';

import { useTraining } from '@/data';
import { shortDateNl, toISODate } from '@/domain/dates';
import { nl } from '@/domain/format';
import { epley1RM, recordsByExercise } from '@/domain/strength';
import { colors, space } from '@/theme/tokens';
import { Cond, EmptyState, Header, Screen, Tap, Txt, useFreshNow } from '@/ui';

import { nameOf } from './hooks';
import { newRecords, recordText } from './newRecords';
import { weightText } from './text';

/** B-Records: per oefening de beste set (op geschat maximum), met de records van vandaag bovenaan. */
export function Records() {
  const workouts = useTraining((s) => s.workouts);
  const exercises = useTraining((s) => s.exercises);

  const today = toISODate(useFreshNow());
  const firstToday = workouts.findIndex((w) => toISODate(new Date(w.startedAt)) === today);
  const fresh =
    firstToday === -1 ? [] : newRecords(workouts.slice(firstToday).flatMap((w) => w.sets), workouts.slice(0, firstToday));

  // Nieuwste record eerst.
  const list = Object.entries(recordsByExercise(workouts))
    .map(([exerciseId, set]) => ({ exerciseId, set }))
    .sort((a, b) => b.set.doneAt.localeCompare(a.set.doneAt));

  return (
    <Screen tabBar scroll>
      <Header back={{ label: 'Training', href: '/training' }} />
      <Cond size={56} accessibilityRole="header" style={styles.title}>
        Records
      </Cond>
      <Txt muted size={16}>
        Beste set en geschat maximum
      </Txt>

      {fresh.length ? (
        <View style={styles.fresh}>
          <Txt size={14} weight={600} style={styles.yellow}>
            Nieuw vandaag
          </Txt>
          {fresh.map((r) => (
            <Txt key={r.exerciseId} size={16} style={styles.lh}>
              {recordText(r, nameOf(exercises, r.exerciseId))}
            </Txt>
          ))}
        </View>
      ) : null}

      {list.length ? (
        <View style={styles.list}>
          {list.map(({ exerciseId, set }, i) => {
            const max = set.weightKg > 0 ? epley1RM(set.weightKg, set.reps) : null;
            return (
              <Tap key={exerciseId} href={`/training/oefening/${exerciseId}`} style={[styles.row, i > 0 && styles.rowLine]}>
                <View style={styles.shrink}>
                  <Txt style={styles.lh}>{nameOf(exercises, exerciseId)}</Txt>
                  <Txt muted size={14}>
                    {shortDateNl(new Date(set.doneAt))}
                  </Txt>
                </View>
                <View style={styles.right}>
                  <Cond size={26} weight={600}>
                    {set.weightKg > 0 ? `${weightText(set.weightKg)} × ${set.reps}` : `${set.reps} keer`}
                  </Cond>
                  {max !== null ? (
                    <Txt muted size={14}>
                      max {nl(max)} kg
                    </Txt>
                  ) : null}
                </View>
              </Tap>
            );
          })}
        </View>
      ) : (
        <EmptyState title="Nog geen records" hint="Rond een training af; per oefening komt je beste set hier te staan." />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { marginTop: space.xs },
  fresh: {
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
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: space.md,
  },
  rowLine: { borderTopWidth: 1, borderTopColor: colors.line },
  shrink: { flexShrink: 1 },
  right: { alignItems: 'flex-end' },
});
