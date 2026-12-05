import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { newId, useSettings, useTraining } from '@/data';
import { cardioEntries, cardioWeek } from '@/domain/cardio';
import { isoWeek, sinceNl } from '@/domain/dates';
import { nl } from '@/domain/format';
import { volumeKg } from '@/domain/strength';
import type { Routine, RoutineItem, Workout } from '@/domain/types';
import { colors, space } from '@/theme/tokens';
import { Button, Cond, EmptyState, Row, Screen, Tap, Txt, useFreshNow } from '@/ui';

import { RitKnoppen } from '../rit/RitKnoppen';
import { AgendaSportdagen } from './AgendaSportdagen';
import { cardioGoalText } from './cardioText';
import { nameOf } from './hooks';
import { estimateMinutes, exerciseCount, itemText, routineDay } from './text';
import { restSecFor } from './session';
import { featuredRoutine, nextRoutine, trainedToday, weekStrip, workoutsThisWeek, type WeekDay } from './week';

/**
 * B-Schema: de week, het schema van vandaag met Start training, en alle schema's. Is er vandaag al getraind,
 * dan toont de kaart die training, met de mogelijkheid om nog een training te starten.
 */
export function Overzicht() {
  const routines = useTraining((s) => s.routines);
  const workouts = useTraining((s) => s.workouts);
  const exercises = useTraining((s) => s.exercises);
  const active = useTraining((s) => s.active);
  const startWorkout = useTraining((s) => s.startWorkout);
  const saveRoutine = useTraining((s) => s.saveRoutine);
  const cardio = useTraining((s) => s.cardio);
  const settings = useSettings((s) => s.settings);

  const now = useFreshNow();
  const days = weekStrip(now, workouts, routines);
  const featured = featuredRoutine(routines, now, active?.routineId);
  const today = active ? null : trainedToday(now, workouts);
  // Cardio uit de lopende training telt al mee.
  const week = cardioWeek(cardioEntries(active ? [...workouts, active] : workouts, cardio), now);

  const start = (routine: Routine) => {
    startWorkout(routine.id);
    router.push('/training/sessie');
  };

  const createRoutine = () => {
    const id = newId();
    saveRoutine({ id, name: 'Nieuw schema', weekday: null, restSec: settings.restSec, items: [] });
    router.push({ pathname: '/training/schema/[id]', params: { id } });
  };

  return (
    <View style={styles.root}>
      <Screen tabBar scroll>
        <View style={styles.top}>
          <Txt muted size={16} weight={500}>
            Week {isoWeek(now)}, {workoutsThisWeek(now, workouts)} van {settings.workoutsPerWeek} gedaan
          </Txt>
          <View style={styles.links}>
            <TextLink title="Geschiedenis" href="/training/historie" />
            <TextLink title="Records" href="/training/records" />
          </View>
        </View>
        <Cond size={64} accessibilityRole="header">
          Training
        </Cond>

        <Week days={days} />

        {active ? (
          <Card
            title={active.name}
            subtitle={`Bezig sinds ${sinceNl(new Date(active.startedAt), now)}`}
            items={routines.find((r) => r.id === active.routineId)?.items ?? []}
            exerciseName={(id) => nameOf(exercises, id)}
            action={<Button title="Ga verder met training" onPress={() => router.push('/training/sessie')} />}
          />
        ) : today ? (
          <TodayCard workout={today} next={nextRoutine(routines, now, workouts)?.routine ?? null} onStart={start} />
        ) : featured ? (
          <Card
            title={featured.routine.name}
            subtitle={duration(featured.when, estimateMinutes(featured.routine, restSecFor(featured.routine, settings.restSec)))}
            items={featured.routine.items}
            exerciseName={(id) => nameOf(exercises, id)}
            action={
              <Button
                title="Start training"
                disabled={featured.routine.items.length === 0}
                onPress={() => start(featured.routine)}
              />
            }
          />
        ) : null}

        {routines.length === 0 ? (
          <EmptyState
            title="Nog geen schema's"
            hint="Maak een schema met je oefeningen, sets en gewichten. Daarna start je hier je training."
            action={{ title: 'Schema maken', onPress: createRoutine }}
          />
        ) : (
          <View style={styles.list}>
            <View style={styles.listHead}>
              <Txt muted size={15} accessibilityRole="header">
                {"Schema's"}
              </Txt>
              <TextLink title="Schema maken" onPress={createRoutine} />
            </View>
            {routines.map((r) => (
              <Row
                key={r.id}
                label={r.name || 'Naamloos schema'}
                value={`${routineDay(r.weekday)}, ${exerciseCount(r.items.length)}`}
                href={`/training/schema/${r.id}`}
              />
            ))}
          </View>
        )}

        <AgendaSportdagen />

        <View style={styles.cardio}>
          <Row label="Cardio deze week" value={cardioGoalText(week, settings.cardioGoalMin)} href="/training/cardio" />
        </View>
      </Screen>
      <RitKnoppen />
    </View>
  );
}

function duration(when: string, minutes: number): string {
  const about = `ongeveer ${minutes} min`;
  return when ? `${when}, ${about}` : `Ongeveer ${minutes} min`;
}

function TextLink({ title, href, onPress }: { title: string; href?: string; onPress?: () => void }) {
  return (
    <Tap href={href} onPress={onPress} style={styles.link}>
      <Txt size={15} weight={500} style={styles.underline}>
        {title}
      </Txt>
    </Tap>
  );
}

function Week({ days }: { days: WeekDay[] }) {
  const spoken = days
    .map((d) => `${d.long}${d.today ? ' (vandaag)' : ''}: ${d.done ? `${d.done} gedaan` : (d.planned ?? 'rust')}`)
    .join(', ');
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={spoken} style={styles.week}>
      {days.map((d) => {
        const name = d.done ?? d.planned ?? 'rust';
        const past = !d.today && d.date.getTime() < Date.now();
        const dim = !d.done && !d.today && (d.planned === null || past);
        return (
          <View key={d.label} style={styles.day}>
            <Txt size={13} muted={!d.today} weight={d.today ? 600 : 400}>
              {d.label}
            </Txt>
            <View style={[styles.block, d.done ? styles.blockDone : d.today ? null : styles.blockIdle, d.today && styles.blockToday]} />
            <Txt size={12} muted={dim} weight={d.today ? 600 : 400} numberOfLines={1}>
              {name}
            </Txt>
          </View>
        );
      })}
    </View>
  );
}

function Card({
  title,
  subtitle,
  items,
  exerciseName,
  action,
}: {
  title: string;
  subtitle: string;
  items: RoutineItem[];
  exerciseName: (id: string) => string;
  action: ReactNode;
}) {
  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <Cond size={44} numberOfLines={1} style={styles.shrink}>
          {title}
        </Cond>
        <Txt muted size={15}>
          {subtitle}
        </Txt>
      </View>
      {items.map((item, i) => (
        <Tap key={`${item.exerciseId}-${i}`} href={`/training/oefening/${item.exerciseId}`} style={styles.item}>
          <Txt size={16} numberOfLines={1} style={[styles.underline, styles.shrink]}>
            {exerciseName(item.exerciseId)}
          </Txt>
          <Txt muted size={16}>
            {itemText(item)}
          </Txt>
        </Tap>
      ))}
      {items.length === 0 ? (
        <Txt muted size={15} style={styles.cardHint}>
          Nog geen oefeningen in dit schema.
        </Txt>
      ) : null}
      <View style={styles.cardAction}>{action}</View>
    </View>
  );
}

/** Kaart na een opgeslagen training van vandaag: wat er gedaan is, en eventueel nog een training. */
function TodayCard({ workout, next, onStart }: { workout: Workout; next: Routine | null; onStart: (r: Routine) => void }) {
  const end = workout.finishedAt ? Date.parse(workout.finishedAt) : Number.NaN;
  const minutes = Number.isFinite(end) ? Math.max(0, Math.round((end - Date.parse(workout.startedAt)) / 60000)) : 0;
  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <Cond size={44} numberOfLines={1} style={styles.shrink}>
          {workout.name}
        </Cond>
        <Txt muted size={15}>
          Vandaag getraind
        </Txt>
      </View>
      <Txt size={16} style={styles.todayStats}>
        {`${minutes} min, ${nl(volumeKg(workout.sets))} kg volume`}
      </Txt>
      <TextLink title="Bekijk geschiedenis" href="/training/historie" />
      {next ? (
        <View style={styles.cardAction}>
          <Txt muted size={15}>
            {`Volgende: ${next.name || 'Naamloos schema'}`}
          </Txt>
          <Button
            title="Nog een training starten"
            variant="secondary"
            disabled={next.items.length === 0}
            onPress={() => onStart(next)}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  todayStats: { paddingTop: space.xs },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', columnGap: space.md },
  links: { flexDirection: 'row', columnGap: 14 },
  link: { height: space.touch, justifyContent: 'center' },
  underline: { textDecorationLine: 'underline' },
  shrink: { flexShrink: 1 },
  week: { paddingTop: 14, flexDirection: 'row', columnGap: 6 },
  day: { flex: 1, minWidth: 0, alignItems: 'center', rowGap: 5 },
  block: { alignSelf: 'stretch', height: 40, borderRadius: 6 },
  blockDone: { backgroundColor: colors.text },
  blockIdle: { backgroundColor: colors.raised },
  blockToday: { borderWidth: 3, borderColor: colors.yellow },
  card: {
    marginTop: space.lg,
    paddingTop: 14,
    paddingHorizontal: space.lg,
    paddingBottom: space.lg,
    borderRadius: 12,
    backgroundColor: colors.panel,
  },
  cardHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', columnGap: space.md },
  item: {
    minHeight: space.touch,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: space.md,
  },
  cardHint: { paddingVertical: space.sm },
  cardAction: { marginTop: space.md, rowGap: space.sm },
  list: { paddingTop: 14 },
  cardio: { paddingTop: space.lg },
  listHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: space.xs },
});
