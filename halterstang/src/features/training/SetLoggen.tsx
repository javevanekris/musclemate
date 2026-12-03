import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useSettings, useTraining } from '@/data';
import { decimal, kg, parseDecimal } from '@/domain/format';
import { platesPerSide } from '@/domain/plates';
import type { Exercise, LoggedSet, Settings } from '@/domain/types';
import { colors, radius, space } from '@/theme/tokens';
import { Barbell, Button, Cond, EmptyState, Screen, Segments, Stepper, Tap, Txt } from '@/ui';

import { useContentWidth } from './hooks';
import { NoWorkout } from './NoWorkout';
import { nextPlannedSet, previousSessionSets, restSecFor, startValues, type PlannedSet } from './session';
import { clock, platesShort, weightText } from './text';
import { WorkoutHeader } from './WorkoutHeader';

/** B-Training: de volgende geplande set loggen. */
export function SetLoggen() {
  const active = useTraining((s) => s.active);
  const routines = useTraining((s) => s.routines);
  const workouts = useTraining((s) => s.workouts);
  const exercises = useTraining((s) => s.exercises);
  const logSet = useTraining((s) => s.logSet);
  const settings = useSettings((s) => s.settings);

  if (!active) return <NoWorkout />;

  const routine = active.routineId ? routines.find((r) => r.id === active.routineId) : undefined;
  const items = routine?.items ?? [];
  const next = nextPlannedSet(items, active.sets);

  if (!next) {
    return (
      <Screen scroll>
        <WorkoutHeader workout={active} />
        <EmptyState
          title={items.length ? 'Alle sets gedaan' : 'Geen oefeningen in dit schema'}
          hint={
            items.length
              ? 'Rond de training af om je sets op te slaan.'
              : 'Voeg oefeningen toe aan het schema, of rond de training af.'
          }
          action={{ title: 'Training afronden', onPress: () => router.push('/training/klaar') }}
        />
      </Screen>
    );
  }

  const isLast = next.itemIndex === items.length - 1 && next.setNumber === next.setsTotal;
  const done = active.sets.filter((s) => s.exerciseId === next.exerciseId);

  return (
    <Screen scroll>
      <WorkoutHeader workout={active} />
      <View style={styles.segments}>
        <Segments total={items.length} done={next.itemIndex + 1} label={`Oefening ${next.itemIndex + 1} van ${items.length}`} />
      </View>
      {/* Nieuwe sleutel per set: de stappers beginnen dan opnieuw bij de beginwaarden. */}
      <SetForm
        key={`${active.id}-${active.sets.length}`}
        next={next}
        exercise={exercises.find((e) => e.id === next.exerciseId)}
        start={startValues(next, previousSessionSets(workouts, next.exerciseId))}
        settings={settings}
        restSec={restSecFor(routine, settings.restSec)}
        isLast={isLast}
        done={done}
        onDone={(weightKg, reps) => {
          logSet({ exerciseId: next.exerciseId, weightKg, reps });
          router.push(isLast ? '/training/klaar' : '/training/rust');
        }}
      />
      {/* Altijd een uitweg, ook voor een per ongeluk gestarte training: Klaar bewaart of gooit weg. */}
      <View style={styles.fill} />
      <View style={styles.footer}>
        <Button
          title={active.sets.length ? 'Training nu afronden' : 'Training stoppen'}
          variant="text"
          onPress={() => router.push('/training/klaar')}
        />
      </View>
    </Screen>
  );
}

const round2 = (n: number) => Math.round(n * 100) / 100;

// Grote cijfers passen in een halve schermbreedte tot ongeveer drie tekens op 88.
function numberSize(...values: string[]): number {
  const longest = Math.max(...values.map((v) => v.length));
  return longest <= 3 ? 88 : longest === 4 ? 76 : 64;
}

function SetForm({
  next,
  exercise,
  start,
  settings,
  restSec,
  isLast,
  done,
  onDone,
}: {
  next: PlannedSet;
  exercise: Exercise | undefined;
  start: { weightKg: number; reps: number };
  settings: Settings;
  restSec: number;
  isLast: boolean;
  done: LoggedSet[];
  onDone: (weightKg: number, reps: number) => void;
}) {
  const [weight, setWeight] = useState(start.weightKg);
  const [reps, setReps] = useState(start.reps);
  const width = useContentWidth();
  const step = exercise?.incrementKg || 2.5;
  const size = numberSize(decimal(weight), String(reps));

  const typeWeight = (text: string) => {
    const n = parseDecimal(text);
    if (n !== null && n >= 0 && n < 1000) setWeight(round2(n));
  };
  const typeReps = (text: string) => {
    const n = parseDecimal(text);
    if (n !== null && n >= 0 && n < 1000) setReps(Math.round(n));
  };

  return (
    <>
      <View style={styles.title}>
        <Cond size={48} accessibilityRole="header">
          {exercise?.name ?? next.exerciseId}
        </Cond>
        <Txt muted size={18}>
          Set {next.setNumber} van {next.setsTotal}
        </Txt>
      </View>

      {exercise?.equipment === 'barbell' ? <BarbellInfo weight={weight} settings={settings} width={width} /> : null}

      <View style={styles.steppers}>
        <View style={styles.half}>
          <Stepper
            label="Gewicht"
            value={`${decimal(weight)} kg`}
            minusLabel={`−${decimal(step)}`}
            plusLabel={`+${decimal(step)}`}
            onMinus={() => setWeight((w) => Math.max(0, round2(w - step)))}
            onPlus={() => setWeight((w) => round2(w + step))}
            onEdit={typeWeight}
            inputMode="decimal"
            size={size}
          />
        </View>
        <View style={styles.half}>
          <Stepper
            label="Herhalingen"
            value={`${reps} keer`}
            minusLabel="−1"
            plusLabel="+1"
            onMinus={() => setReps((r) => Math.max(0, r - 1))}
            onPlus={() => setReps((r) => r + 1)}
            onEdit={typeReps}
            inputMode="numeric"
            size={size}
          />
        </View>
      </View>

      <View style={styles.action}>
        <Tap onPress={() => onDone(weight, reps)} style={styles.doneButton}>
          <Cond size={30} style={styles.doneLabel}>
            Set klaar
          </Cond>
        </Tap>
        <Txt muted size={16} style={styles.center}>
          {isLast ? 'Daarna ben je klaar' : `Daarna ${clock(restSec)} rust`}
        </Txt>
      </View>

      {done.length ? (
        <View style={styles.list}>
          {done.map((s, i) => (
            <View key={`${s.doneAt}-${i}`} style={styles.setRow}>
              <Txt muted size={16}>
                Set {i + 1}
              </Txt>
              <Txt size={16}>
                {weightText(s.weightKg)} × {s.reps}
              </Txt>
            </View>
          ))}
        </View>
      ) : null}
    </>
  );
}

function BarbellInfo({ weight, settings, width }: { weight: number; settings: Settings; width: number }) {
  const plates = platesPerSide(weight, settings.barKg, settings.platesKg);
  const text =
    `Stang ${kg(settings.barKg)}, per kant ${platesShort(plates.perSide)}` +
    (plates.exact ? '' : `, samen ${kg(plates.totalKg)}`);
  return (
    <View style={styles.barbell}>
      <Barbell perSide={plates.perSide} width={width} height={110} />
      <View style={styles.barbellText}>
        <Txt muted size={16} style={styles.shrink}>
          {text}
        </Txt>
        <Tap href={`/training/schijven?kg=${weight}`} style={styles.link}>
          <Txt size={16} weight={500} style={styles.underline}>
            Schijven rekenen
          </Txt>
        </Tap>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  segments: { paddingTop: space.sm },
  title: { paddingTop: 20, rowGap: space.xs },
  barbell: { paddingTop: space.lg, rowGap: space.sm },
  barbellText: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', columnGap: space.md },
  shrink: { flexShrink: 1 },
  link: { minHeight: space.touch, justifyContent: 'center' },
  underline: { textDecorationLine: 'underline' },
  steppers: { paddingTop: 20, flexDirection: 'row', columnGap: space.lg },
  half: { flex: 1, minWidth: 0 },
  action: { paddingTop: 20, rowGap: 10 },
  doneButton: {
    height: 68,
    borderRadius: radius.button,
    backgroundColor: colors.text,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneLabel: { color: colors.dark, letterSpacing: 0.3 },
  center: { textAlign: 'center' },
  list: { paddingTop: 14 },
  fill: { flex: 1, minHeight: space.lg },
  footer: { paddingBottom: space.lg },
  setRow: {
    minHeight: 36,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
