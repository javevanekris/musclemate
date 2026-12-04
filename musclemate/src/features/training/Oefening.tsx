import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useBody, useSettings, useTraining } from '@/data';
import { addDays, isoWeek, shortDateNl, startOfWeek } from '@/domain/dates';
import { decimal, kg, nl } from '@/domain/format';
import { platesPerSide } from '@/domain/plates';
import { bestSet, epley1RM } from '@/domain/strength';
import type { Exercise, LoggedSet, Workout } from '@/domain/types';
import { colors, space } from '@/theme/tokens';
import { Barbell, BigNumber, Cond, EmptyState, Header, Row, Screen, Txt, useContentWidth, useFreshNow } from '@/ui';

import { CycleChart } from '../gezondheid/CycleChart';
import { restSecFor } from './session';
import { clock, platesLong, weightText } from './text';

const WEEKS = 12;

type Session = { date: Date; sets: LoggedSet[]; topKg: number };

/** B-Oefening: verloop van één oefening over de laatste twaalf weken. */
export function Oefening() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const exercise = useTraining((s) => s.exercises.find((e) => e.id === id));
  const workouts = useTraining((s) => s.workouts);
  const weights = useBody((s) => s.weights);
  const settings = useSettings((s) => s.settings);
  // Tijdens een training geldt de rust van het schema; daarbuiten kent dit scherm geen schema en geldt de instelling.
  const routine = useTraining((s) => s.routines.find((r) => r.id === s.active?.routineId));
  const width = useContentWidth();
  const now = useFreshNow();

  if (!exercise) {
    return (
      <Screen>
        <Header back={{ label: 'Training', href: '/training' }} />
        <EmptyState
          title="Oefening niet gevonden"
          hint="Deze oefening bestaat niet (meer)."
          action={{ title: 'Naar training', href: '/training' }}
        />
      </Screen>
    );
  }

  if (exercise.muscle === 'cardio') return <CardioDetail exercise={exercise} workouts={workouts} />;

  // Nieuwste eerst.
  const sessions: Session[] = workouts
    .map((w) => ({ date: new Date(w.startedAt), sets: w.sets.filter((s) => s.exerciseId === exercise.id) }))
    .filter((s) => s.sets.length > 0)
    .map((s) => ({ ...s, topKg: Math.max(...s.sets.map((x) => x.weightKg)) }))
    .reverse();

  const firstWeek = addDays(startOfWeek(now), -7 * (WEEKS - 1));
  const recent = sessions.filter((s) => s.date >= firstWeek);
  const recentSets = recent.flatMap((s) => s.sets);
  const heaviest = recentSets.length ? Math.max(...recentSets.map((s) => s.weightKg)) : null;
  const best = bestSet(recentSets);
  const bodyKg = weights.length ? weights[weights.length - 1].weightKg : null;

  // Zwaarste gewicht per week, oudste eerst; weken zonder sessie vallen weg.
  const weekly: number[] = [];
  const weekTimes: number[] = [];
  for (let i = 0; i < WEEKS; i++) {
    const from = addDays(firstWeek, 7 * i);
    const to = addDays(from, 7);
    const inWeek = recent.filter((s) => s.date >= from && s.date < to);
    if (inWeek.length) {
      weekly.push(Math.max(...inWeek.map((s) => s.topKg)));
      weekTimes.push(from.getTime());
    }
  }

  const ratio = heaviest !== null && heaviest > 0 && bodyKg ? `${nl(heaviest / bodyKg, 2)} × lichaamsgewicht` : null;
  const max = best && best.weightKg > 0 ? `geschat maximum ${nl(epley1RM(best.weightKg, best.reps))} kg` : null;
  const working = sessions[0]?.topKg ?? null;

  return (
    <Screen scroll>
      <Header
        back={{ label: 'Training', href: '/training' }}
        right={
          <Txt muted size={15} style={styles.headRight}>
            Laatste {WEEKS} weken
          </Txt>
        }
      />
      <View style={styles.head}>
        <Cond size={56} accessibilityRole="header">
          {exercise.name}
        </Cond>
        {heaviest !== null ? (
          <>
            {heaviest > 0 ? (
              <BigNumber value={decimal(heaviest)} unit="kg, zwaarste set" size={120} />
            ) : (
              <BigNumber value={String(Math.max(...recentSets.map((s) => s.reps)))} unit="herhalingen, meeste" size={120} />
            )}
            {ratio || max ? (
              <Txt muted size={16}>
                {[ratio, max].filter(Boolean).join(', ')}
              </Txt>
            ) : null}
          </>
        ) : null}
      </View>

      {weekly.length > 1 ? (
        <View style={styles.chart}>
          <CycleChart
            times={weekTimes}
            values={weekly}
            width={width}
            height={94}
            label={`Zwaarste set ${exercise.name.toLowerCase()} van ${weightText(weekly[0])} naar ${weightText(weekly[weekly.length - 1])}`}
          >
            <View style={styles.axis}>
              <Txt muted size={12}>
                week {isoWeek(firstWeek)}
              </Txt>
              <Txt muted size={12}>
                week {isoWeek(now)}
              </Txt>
            </View>
          </CycleChart>
        </View>
      ) : null}

      {exercise.equipment === 'barbell' && working !== null && working > 0 ? (
        <WorkingWeight weight={working} barKg={settings.barKg} platesKg={settings.platesKg} width={width} />
      ) : null}

      <View style={styles.list}>
        {sessions.length ? (
          <>
            <Txt muted size={15} accessibilityRole="header" style={styles.heading}>
              Vorige sessies
            </Txt>
            {sessions.slice(0, 4).map((s) => (
              <View key={s.date.toISOString()} style={styles.session}>
                <Txt muted style={styles.dateCol}>
                  {shortDateNl(s.date)}
                </Txt>
                <Txt style={styles.kgCol} numberOfLines={1}>
                  {weightText(s.topKg)}
                </Txt>
                <Txt style={styles.repsCol}>
                  {s.sets.filter((x) => x.weightKg === s.topKg).map((x) => x.reps).join(', ')}
                </Txt>
              </View>
            ))}
          </>
        ) : (
          <EmptyState
            title="Nog geen sessies"
            hint="Na je eerste training met deze oefening zie je hier je zwaarste set, het verloop en je vorige sessies."
          />
        )}
        <Row label="Stap omhoog" value={exercise.incrementKg > 0 ? kg(exercise.incrementKg) : 'geen'} muted />
        <Row label="Rust tussen sets" value={clock(restSecFor(routine, settings.restSec))} muted />
      </View>
    </Screen>
  );
}

const CARDIO_SHOWN = 8;

/** Een cardio-oefening heeft geen gewicht of maximum: de langste duur en de laatste keren. */
function CardioDetail({ exercise, workouts }: { exercise: Exercise; workouts: Workout[] }) {
  // Nieuwste eerst.
  const blocks = workouts
    .flatMap((w) => w.sets.flatMap((s) => (s.exerciseId === exercise.id && s.cardio ? [{ at: s.doneAt, block: s.cardio }] : [])))
    .reverse();
  return (
    <Screen scroll>
      <Header back={{ label: 'Training', href: '/training' }} />
      <View style={styles.head}>
        <Cond size={56} accessibilityRole="header">
          {exercise.name}
        </Cond>
        {blocks.length ? (
          <BigNumber value={String(Math.max(...blocks.map((b) => b.block.minutes)))} unit="min, langste keer" size={120} />
        ) : null}
      </View>
      <View style={styles.list}>
        {blocks.length ? (
          <>
            <Txt muted size={15} accessibilityRole="header" style={styles.heading}>
              Vorige keren
            </Txt>
            {blocks.slice(0, CARDIO_SHOWN).map((b) => (
              <View key={b.at} style={styles.session}>
                <Txt muted style={styles.dateCol}>
                  {shortDateNl(new Date(b.at))}
                </Txt>
                <Txt style={styles.kgCol} numberOfLines={1}>
                  {`${b.block.minutes} min`}
                </Txt>
                <Txt style={styles.repsCol}>{`${nl(b.block.kcal)} kcal`}</Txt>
              </View>
            ))}
          </>
        ) : (
          <EmptyState title="Nog geen sessies" hint="Na je eerste training met deze cardio zie je hier hoe lang je bezig was." />
        )}
      </View>
    </Screen>
  );
}

function WorkingWeight({ weight, barKg, platesKg, width }: { weight: number; barKg: number; platesKg: number[]; width: number }) {
  const plates = platesPerSide(weight, barKg, platesKg);
  return (
    <View style={styles.working}>
      <Barbell perSide={plates.perSide} width={width} height={56} />
      <Txt muted size={15}>
        Werkgewicht {kg(weight)}: stang {kg(barKg)}, per kant {platesLong(plates.perSide)}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  headRight: { paddingRight: space.md },
  head: { paddingTop: 6, rowGap: space.xs },
  chart: { marginTop: space.md },
  axis: { flexDirection: 'row', justifyContent: 'space-between' },
  working: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    rowGap: 6,
  },
  list: { paddingTop: space.md },
  heading: { marginBottom: 6 },
  session: {
    minHeight: space.touch,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    flexDirection: 'row',
    alignItems: 'center',
  },
  dateCol: { width: 76 },
  kgCol: { width: 90 },
  repsCol: { flex: 1, textAlign: 'right' },
});
