import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useBody, useSettings, useTraining } from '@/data';
import { cardioKcal, FALLBACK_WEIGHT_KG, INTENSITIES } from '@/domain/cardio';
import { decimal, kg, nl, parseDecimal } from '@/domain/format';
import { platesPerSide } from '@/domain/plates';
import type { CardioBlock, Exercise, Intensity, LoggedSet, Settings } from '@/domain/types';
import { latestEntry } from '@/domain/weight';
import { colors, radius, space } from '@/theme/tokens';
import { Barbell, Button, Chip, Cond, EmptyState, Field, Screen, Segments, Stepper, Tap, Txt, useContentWidth } from '@/ui';

import { NoWorkout } from './NoWorkout';
import { cardioStart, nextPlannedSet, previousSessionSets, restSecFor, setsByItem, startValues, type PlannedSet } from './session';
import { clock, platesShort, weightText } from './text';
import { WorkoutHeader } from './WorkoutHeader';

const CARDIO_STEP = 5;
const MAX_CARDIO_MIN = 600;
const MAX_KM = 500;

/** B-Training: de volgende geplande set loggen, of het cardioblok van het schema. */
export function SetLoggen() {
  const active = useTraining((s) => s.active);
  const routines = useTraining((s) => s.routines);
  const workouts = useTraining((s) => s.workouts);
  const exercises = useTraining((s) => s.exercises);
  const logSet = useTraining((s) => s.logSet);
  const undoSet = useTraining((s) => s.undoSet);
  const settings = useSettings((s) => s.settings);
  const weights = useBody((s) => s.weights);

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
        {active.sets.length ? (
          <View style={styles.footer}>
            <Button title="Laatste set ongedaan maken" variant="text" onPress={undoSet} />
          </View>
        ) : null}
      </Screen>
    );
  }

  const isLast = next.itemIndex === items.length - 1 && next.setNumber === next.setsTotal;
  const done = setsByItem(items, active.sets)[next.itemIndex];
  const exercise = exercises.find((e) => e.id === next.exerciseId);
  const previous = previousSessionSets(workouts, next.exerciseId);

  return (
    <Screen scroll>
      <WorkoutHeader workout={active} />
      <View style={styles.segments}>
        <Segments total={items.length} done={next.itemIndex + 1} label={`Oefening ${next.itemIndex + 1} van ${items.length}`} />
      </View>
      {/* Nieuwe sleutel per set: de stappers beginnen dan opnieuw bij de beginwaarden. */}
      {next.minutes !== undefined ? (
        <CardioForm
          key={`${active.id}-${active.sets.length}`}
          next={next}
          exercise={exercise}
          start={cardioStart(next, previous)}
          weightKg={latestEntry(weights)?.weightKg ?? FALLBACK_WEIGHT_KG}
          isLast={isLast}
          onDone={(cardio) => {
            logSet({ exerciseId: next.exerciseId, weightKg: 0, reps: 0, cardio });
            // Na cardio is er geen rust: het volgende onderdeel staat meteen klaar.
            if (isLast) router.push('/training/klaar');
          }}
        />
      ) : (
        <SetForm
          key={`${active.id}-${active.sets.length}`}
          next={next}
          exercise={exercise}
          start={startValues(next, previous)}
          settings={settings}
          restSec={restSecFor(routine, settings.restSec)}
          isLast={isLast}
          done={done}
          onDone={(weightKg, reps) => {
            logSet({ exerciseId: next.exerciseId, weightKg, reps, planKg: next.weightKg });
            router.push(isLast ? '/training/klaar' : '/training/rust');
          }}
        />
      )}
      {/* Altijd een uitweg, ook voor een per ongeluk gestarte training: Klaar bewaart of gooit weg. */}
      <View style={styles.fill} />
      <View style={styles.footer}>
        {active.sets.length ? <Button title="Laatste set ongedaan maken" variant="text" onPress={undoSet} /> : null}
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

/** Een cardioblok uit het schema: minuten en intensiteit, de afstand mag erbij. De kcal schat de app uit het gewicht. */
function CardioForm({
  next,
  exercise,
  start,
  weightKg,
  isLast,
  onDone,
}: {
  next: PlannedSet;
  exercise: Exercise | undefined;
  start: { minutes: number; intensity: Intensity };
  weightKg: number;
  isLast: boolean;
  onDone: (cardio: CardioBlock) => void;
}) {
  const [minutes, setMinutes] = useState(start.minutes);
  const [intensity, setIntensity] = useState<Intensity>(start.intensity);
  const [distance, setDistance] = useState('');
  const [error, setError] = useState(false);
  const kind = exercise?.cardioKind ?? 'anders';
  const kcal = cardioKcal(kind, intensity, minutes, weightKg);

  const typeMinutes = (text: string) => {
    const n = parseDecimal(text);
    if (n !== null && n >= 1 && n <= MAX_CARDIO_MIN) setMinutes(Math.round(n));
  };
  const finish = () => {
    const km = distance.trim() === '' ? undefined : parseDecimal(distance);
    if (km === null || (km !== undefined && (km <= 0 || km > MAX_KM))) return setError(true);
    onDone({ kind, intensity, minutes, ...(km !== undefined ? { distanceKm: km } : {}), kcal });
  };

  return (
    <>
      <View style={styles.title}>
        <Cond size={48} accessibilityRole="header">
          {exercise?.name ?? next.exerciseId}
        </Cond>
        <Txt muted size={18}>
          {`Cardio, ${next.minutes} min gepland`}
        </Txt>
      </View>

      <View style={styles.cardioStepper}>
        <Stepper
          label="Minuten"
          value={`${minutes} min`}
          minusLabel={`−${CARDIO_STEP}`}
          plusLabel={`+${CARDIO_STEP}`}
          onMinus={() => setMinutes((m) => Math.max(1, m - CARDIO_STEP))}
          onPlus={() => setMinutes((m) => Math.min(MAX_CARDIO_MIN, m + CARDIO_STEP))}
          onEdit={typeMinutes}
          inputMode="numeric"
        />
      </View>

      <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="Intensiteit">
        {INTENSITIES.map((i) => (
          <Chip key={i.intensity} label={i.label} selected={i.intensity === intensity} onPress={() => setIntensity(i.intensity)} />
        ))}
      </View>

      <View style={styles.distance}>
        <Field
          label="Afstand in km (mag leeg)"
          value={distance}
          onChange={(text) => {
            setError(false);
            setDistance(text);
          }}
        />
        {error ? (
          <Txt size={15} style={styles.error} accessibilityRole="alert">
            Vul de afstand in kilometers in, of laat het veld leeg
          </Txt>
        ) : null}
      </View>

      <View style={styles.action}>
        <Tap onPress={finish} style={styles.doneButton}>
          <Cond size={30} style={styles.doneLabel}>
            Cardio klaar
          </Cond>
        </Tap>
        <Txt muted size={16} style={styles.center}>
          {`Ongeveer ${nl(kcal)} kcal. ${isLast ? 'Daarna ben je klaar' : 'Daarna het volgende onderdeel'}`}
        </Txt>
      </View>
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
  cardioStepper: { paddingTop: 20 },
  chips: { paddingTop: space.lg, flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  distance: { paddingTop: space.lg, rowGap: space.sm },
  error: { color: colors.yellow },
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
