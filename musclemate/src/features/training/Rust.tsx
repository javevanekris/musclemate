import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useSettings, useTraining } from '@/data';
import { kg } from '@/domain/format';
import { platesPerSide } from '@/domain/plates';
import { colors, radius, space } from '@/theme/tokens';
import { Barbell, Button, Cond, ProgressBar, Screen, Segments, Tap, Txt, useContentWidth } from '@/ui';

import { nameOf, useNow } from './hooks';
import { NoWorkout } from './NoWorkout';
import { itemsDone, nextPlannedSet, previousSessionSets, restSecFor, startValues } from './session';
import { clock, platesLong, setsSummary, weightText } from './text';
import { WorkoutHeader } from './WorkoutHeader';

const STEP_SEC = 15;

/**
 * B-Rust: aftellen tussen twee sets. Het einde volgt uit de tijd van de laatste set plus de rusttijd (van het
 * schema, anders uit de instellingen), dus na
 * een tijd op de achtergrond klopt de klok meteen weer. Het scherm blijft aan; op nul tikt de telefoon.
 */
export function Rust() {
  useKeepAwake(undefined, { suppressDeactivateWarnings: true });
  const active = useTraining((s) => s.active);
  const routines = useTraining((s) => s.routines);
  const workouts = useTraining((s) => s.workouts);
  const exercises = useTraining((s) => s.exercises);
  const settings = useSettings((s) => s.settings);
  const now = useNow(250);
  const width = useContentWidth();
  // Zonder gelogde set (direct geopend) loopt de rust vanaf het openen.
  const [openedAt] = useState(() => Date.now());
  const [adjustSec, setAdjustSec] = useState(0);
  const buzzed = useRef(false);

  const last = active?.sets[active.sets.length - 1];
  const routine = active?.routineId ? routines.find((r) => r.id === active.routineId) : undefined;
  const totalSec = Math.max(0, restSecFor(routine, settings.restSec) + adjustSec);
  const restStart = last ? Date.parse(last.doneAt) : openedAt;
  const leftSec = Math.max(0, (restStart + totalSec * 1000 - now) / 1000);
  const over = leftSec <= 0;

  useEffect(() => {
    if (!active) return;
    if (!over) {
      buzzed.current = false;
    } else if (!buzzed.current) {
      buzzed.current = true;
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    }
  }, [active, over]);

  if (!active) return <NoWorkout />;

  const items = routine?.items ?? [];
  const next = nextPlannedSet(items, active.sets);
  const nextExercise = next ? exercises.find((e) => e.id === next.exerciseId) : undefined;
  const nextValues = next ? startValues(next, previousSessionSets(workouts, next.exerciseId)) : null;
  const finished = itemsDone(items, active.sets);
  const lastSets = last ? active.sets.filter((s) => s.exerciseId === last.exerciseId) : [];

  const goOn = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/training/sessie');
  };

  return (
    <Screen scroll>
      <WorkoutHeader workout={active} />
      <View style={styles.segments}>
        <Segments total={items.length} done={finished} label={`${finished} van ${items.length} oefeningen klaar`} />
      </View>

      <View style={styles.timer}>
        <Txt muted size={18}>
          {over ? 'Rust voorbij' : 'Rust'}
        </Txt>
        <Cond size={200} accessibilityLabel={`Nog ${clock(leftSec)} rust`}>
          {clock(leftSec)}
        </Cond>
        <View style={styles.bar}>
          <ProgressBar value={totalSec > 0 ? leftSec / totalSec : 0} height={10} />
        </View>
      </View>

      <View style={styles.buttons}>
        <RestButton title={`−${STEP_SEC} s`} onPress={() => setAdjustSec((a) => a - STEP_SEC)} />
        <RestButton title={`+${STEP_SEC} s`} onPress={() => setAdjustSec((a) => a + STEP_SEC)} />
        <RestButton title={over ? 'Verder' : 'Overslaan'} onPress={goOn} primary />
      </View>

      <View style={styles.next}>
        <Txt muted size={15}>
          Hierna
        </Txt>
        {next && nextValues ? (
          <>
            <Cond size={40}>{nextExercise?.name ?? next.exerciseId}</Cond>
            <Txt>
              {next.minutes !== undefined
                ? `${next.minutes} min cardio`
                : `Set ${next.setNumber} van ${next.setsTotal}, ${weightText(nextValues.weightKg)} × ${nextValues.reps}`}
            </Txt>
            {nextExercise?.equipment === 'barbell' ? (
              <NextBarbell weight={nextValues.weightKg} barKg={settings.barKg} platesKg={settings.platesKg} width={width} />
            ) : null}
          </>
        ) : (
          <Txt>Alle geplande sets zijn gedaan.</Txt>
        )}
      </View>

      {last ? (
        <View style={styles.summary}>
          <Txt muted size={16} style={styles.shrink}>
            {nameOf(exercises, last.exerciseId)} {next?.exerciseId === last.exerciseId ? 'tot nu toe' : 'klaar'}
          </Txt>
          <Txt size={16} style={styles.shrink}>
            {setsSummary(lastSets)}
          </Txt>
        </View>
      ) : null}

      <View style={styles.fill} />
      <View style={styles.footer}>
        {/* Vervangen, niet erbovenop: anders blijft dit scherm bestaan en trilt de rust nog achter Training klaar. */}
        <Button title="Training nu afronden" variant="text" onPress={() => router.replace('/training/klaar')} />
      </View>
    </Screen>
  );
}

function NextBarbell({ weight, barKg, platesKg, width }: { weight: number; barKg: number; platesKg: number[]; width: number }) {
  const plates = platesPerSide(weight, barKg, platesKg);
  return (
    <>
      <View style={styles.nextBarbell}>
        <Barbell perSide={plates.perSide} width={width} height={64} />
      </View>
      <Txt muted size={15}>
        Stang {kg(barKg)}, per kant {platesLong(plates.perSide)}
      </Txt>
    </>
  );
}

function RestButton({ title, onPress, primary = false }: { title: string; onPress: () => void; primary?: boolean }) {
  return (
    <Tap onPress={onPress} style={[styles.restButton, primary ? styles.primary : styles.secondary]}>
      <Cond size={24} weight={primary ? 700 : 600} numberOfLines={1} style={primary ? styles.primaryLabel : null}>
        {title}
      </Cond>
    </Tap>
  );
}

const styles = StyleSheet.create({
  segments: { paddingTop: space.sm },
  timer: { paddingTop: 22 },
  bar: { marginTop: space.md },
  buttons: { paddingTop: space.lg, flexDirection: 'row', columnGap: space.sm },
  restButton: {
    flex: 1,
    height: 56,
    paddingHorizontal: space.xs,
    borderRadius: radius.button,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: { backgroundColor: colors.text },
  secondary: { backgroundColor: colors.raised },
  primaryLabel: { color: colors.dark },
  next: {
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    rowGap: 6,
  },
  nextBarbell: { marginTop: space.xs },
  summary: {
    marginTop: 14,
    minHeight: 48,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: space.md,
  },
  shrink: { flexShrink: 1 },
  fill: { flex: 1, minHeight: space.lg },
  footer: { paddingBottom: space.lg },
});
