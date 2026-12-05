import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { useBody, useMedical, useNutrition, useSettings, useSleep, useTraining } from '@/data';
import { sinceNl } from '@/domain/dates';
import { bodyKg, decimal, hm, nl } from '@/domain/format';
import { platesPerSide } from '@/domain/plates';
import { volumeKg } from '@/domain/strength';
import type { Routine, Workout } from '@/domain/types';
import { colors, space } from '@/theme/tokens';
import { Barbell, BigNumber, Button, Cond, EmptyState, ProgressBar, Tap, Txt, Screen, useContentWidth, useFreshNow } from '@/ui';

import { warnings } from '../gezondheid/warnings';
import { latestEntry } from '../lichaam/body';
import { activityText, useHealthToday } from '../start/healthSync';
import { hoursText } from '../slaap/stats';
import { HEALTH } from '@/platform/names';
import { nameOf } from '../training/hooks';
import { restSecFor } from '../training/session';
import { estimateMinutes, exerciseCount, routineDay, weightText } from '../training/text';
import { featuredRoutine, trainedToday } from '../training/week';
import { dateTitle, kcalSummary, lastNight, todayRoutine, weightCaption, weightProgress } from './today';

/**
 * B-Vandaag: het programma van vandaag (of de lopende of gedane training) met Start training, en daaronder
 * kcal over, slaap van vannacht en het laatste gewicht, elk met een link naar zijn tab.
 */
export function Vandaag() {
  const routines = useTraining((s) => s.routines);
  const workouts = useTraining((s) => s.workouts);
  const active = useTraining((s) => s.active);
  const entries = useNutrition((s) => s.entries);
  const nights = useSleep((s) => s.nights);
  const weights = useBody((s) => s.weights);
  const settings = useSettings((s) => s.settings);
  const healthToday = useHealthToday();
  const labs = useMedical((s) => s.labs);
  const planned = useMedical((s) => s.planned);
  const pressures = useMedical((s) => s.pressures);

  const now = useFreshNow();
  const kcal = kcalSummary(entries, settings.goalKcal, now);
  const night = lastNight(nights, now);
  const weight = latestEntry(weights);
  const progress = weightProgress(weights, settings.goalWeightKg);
  const activity = settings.healthEnabled ? activityText(healthToday, now) : null;
  // Android: stappen en verbrande calorieën als eigen rij zodra er iets binnen is. De iPhone houdt de tekstregel.
  const android = Platform.OS === 'android';
  const moved = android && activity !== null ? healthToday : null;
  // Buiten het slot staat alleen dat er iets is, niet wat.
  const attention = warnings({ labs, planned, pressures }, now).length > 0;

  return (
    <Screen tabBar scroll>
      <View style={styles.top}>
        <Txt muted size={16} weight={500}>
          {dateTitle(now)}
        </Txt>
        <Tap href="/instellingen" accessibilityLabel="Instellingen" style={android ? styles.gearLabelled : styles.gear}>
          {android ? (
            <Txt size={15} weight={500}>
              Instellingen
            </Txt>
          ) : null}
          <Svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke={colors.text} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
            <Path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
            <Circle cx={16} cy={7} r={2} />
            <Circle cx={8} cy={17} r={2} />
          </Svg>
        </Tap>
      </View>

      <Program routines={routines} workouts={workouts} active={active} now={now} />

      <View style={styles.rows}>
        <Metric
          href="/voeding"
          value={nl(kcal.left)}
          unit={kcal.over ? 'kcal erover' : 'kcal over'}
          side={`${nl(kcal.eaten)} van ${nl(settings.goalKcal)}`}
          bar={{ value: kcal.fraction, color: colors.yellow }}
        />
        {night ? (
          <Metric
            href="/slaap"
            value={hm(night.minutes)}
            unit="uur geslapen"
            side={`Doel ${hoursText(settings.goalSleepMin)} uur`}
            bar={{ value: settings.goalSleepMin > 0 ? night.minutes / settings.goalSleepMin : 0, color: colors.sleep }}
          />
        ) : (
          <Metric
            href="/slaap"
            empty="Nog geen slaap ingevoerd"
            side={`Doel ${hoursText(settings.goalSleepMin)} uur`}
            bar={{ value: 0, color: colors.sleep }}
          />
        )}
        {weight ? (
          <Metric
            href="/gewicht"
            value={bodyKg(weight.weightKg)}
            unit={weightCaption(weight, now)}
            side={settings.goalWeightKg === null ? 'Geen doelgewicht' : `Doel ${decimal(settings.goalWeightKg, 1)} kg`}
            bar={{ value: progress ?? 0, color: colors.text }}
          />
        ) : (
          <Metric
            href="/gewicht"
            empty="Nog niet gewogen"
            side={settings.goalWeightKg === null ? 'Geen doelgewicht' : `Doel ${decimal(settings.goalWeightKg, 1)} kg`}
            bar={{ value: 0, color: colors.text }}
          />
        )}
        {moved ? (
          <Metric
            href="/start/health"
            value={nl(moved.steps ?? moved.activeKcal ?? 0)}
            unit={moved.steps !== null ? 'stappen' : 'kcal verbrand'}
            side={moved.steps !== null && moved.activeKcal !== null ? `${nl(moved.activeKcal)} kcal verbrand` : `Uit ${HEALTH}`}
            bar={{ value: moved.steps !== null ? moved.steps / STEP_GOAL : 0, color: colors.bar2 }}
          />
        ) : null}
      </View>
      {moved ? (
        <Txt muted size={13} style={styles.source}>
          Beweging van vandaag uit {HEALTH}, balk tot {nl(STEP_GOAL)} stappen
        </Txt>
      ) : activity ? (
        <Txt muted size={15} style={styles.activity}>
          {activity}
        </Txt>
      ) : null}
      {attention ? (
        <Tap href="/gezondheid" style={styles.attention}>
          <View style={styles.attentionDot} />
          <Txt size={15} style={styles.attentionText}>
            Gezondheid vraagt je aandacht
          </Txt>
        </Tap>
      ) : null}
    </Screen>
  );
}

function Program({ routines, workouts, active, now }: { routines: Routine[]; workouts: Workout[]; active: Workout | null; now: Date }) {
  const exercises = useTraining((s) => s.exercises);
  const startWorkout = useTraining((s) => s.startWorkout);
  const settings = useSettings((s) => s.settings);
  const barWidth = useContentWidth();

  if (active) {
    return (
      <Block label="Training bezig" title={active.name} line={`Bezig sinds ${sinceNl(new Date(active.startedAt), now)}`}>
        <Button title="Ga verder met training" onPress={() => router.push('/training/sessie')} />
      </Block>
    );
  }

  const done = trainedToday(now, workouts);
  if (done) {
    const end = done.finishedAt ? Date.parse(done.finishedAt) : Number.NaN;
    const minutes = Number.isFinite(end) ? Math.max(0, Math.round((end - Date.parse(done.startedAt)) / 60000)) : 0;
    return (
      <Block label="Vandaag getraind" title={done.name} line={`${minutes} min, ${nl(volumeKg(done.sets))} kg volume`}>
        <Button title="Bekijk geschiedenis" variant="secondary" href="/training/historie" />
      </Block>
    );
  }

  const routine = todayRoutine(routines, now);
  if (!routine) {
    const next = featuredRoutine(routines, now);
    return (
      <EmptyState
        title="Nog geen schema voor vandaag"
        hint={
          next
            ? `Je volgende training is ${next.routine.name || 'een schema zonder naam'}${next.routine.weekday ? `, ${routineDay(next.routine.weekday)}` : ''}. Je kunt ook een schema aan vandaag koppelen.`
            : 'Maak een schema met je oefeningen, sets en gewichten. Daarna start je hier je training.'
        }
        action={{ title: 'Schema maken', href: '/training' }}
      />
    );
  }

  const first = routine.items[0];
  const exercise = first ? exercises.find((e) => e.id === first.exerciseId) : undefined;
  const minutes = estimateMinutes(routine, restSecFor(routine, settings.restSec));
  const plates =
    exercise?.equipment === 'barbell' && first.weightKg > 0
      ? platesPerSide(first.weightKg, settings.barKg, settings.platesKg).perSide
      : null;

  return (
    <Block
      label="Vandaag op het programma"
      title={routine.name || 'Naamloos schema'}
      line={`${exerciseCount(routine.items.length)}, ongeveer ${minutes} min`}
    >
      {plates ? <Barbell perSide={plates} width={barWidth} height={80} /> : null}
      {first ? (
        <Txt muted size={15}>
          {`Eerste oefening: ${lowerFirst(nameOf(exercises, first.exerciseId))}${first.weightKg > 0 ? ` met ${weightText(first.weightKg)}` : ''}`}
        </Txt>
      ) : (
        <Txt muted size={15}>
          Nog geen oefeningen in dit schema.
        </Txt>
      )}
      <Button
        title="Start training"
        disabled={routine.items.length === 0}
        onPress={() => {
          startWorkout(routine.id);
          router.push('/training/sessie');
        }}
      />
    </Block>
  );
}

const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

function Block({ label, title, line, children }: { label: string; title: string; line: string; children: ReactNode }) {
  return (
    <View style={styles.block}>
      <View style={styles.heading}>
        <Txt muted size={16}>
          {label}
        </Txt>
        <Cond size={84} numberOfLines={1} adjustsFontSizeToFit accessibilityRole="header">
          {title}
        </Cond>
        <Txt size={18}>{line}</Txt>
      </View>
      {children}
    </View>
  );
}

function Metric({
  href,
  value,
  unit,
  empty,
  side,
  bar,
}: {
  href: string;
  value?: string;
  unit?: string;
  /** Tekst in plaats van het getal zolang er niets is. */
  empty?: string;
  side: string;
  bar: { value: number; color: string };
}) {
  return (
    <Tap href={href} style={styles.metric}>
      <View style={styles.metricTop}>
        {empty !== undefined ? (
          <Txt size={17} style={styles.empty}>
            {empty}
          </Txt>
        ) : (
          <BigNumber value={value ?? ''} unit={unit} size={44} />
        )}
        <Txt muted size={15} style={styles.side}>
          {side}
        </Txt>
      </View>
      <ProgressBar value={bar.value} color={bar.color} height={8} />
    </Tap>
  );
}

/** Richtwaarde voor de balk van beweging (Android). Instelbaar maken hoort bij de stappenteller op de planning. */
const STEP_GOAL = 10000;

const styles = StyleSheet.create({
  top: { height: space.touch, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  gear: { width: space.touch, height: space.touch, marginRight: -space.md, alignItems: 'center', justifyContent: 'center' },
  gearLabelled: { height: space.touch, flexDirection: 'row', columnGap: space.sm, alignItems: 'center', justifyContent: 'flex-end' },
  source: { paddingTop: space.sm },
  block: { paddingTop: space.xs, paddingBottom: 18, rowGap: space.md },
  heading: { rowGap: 6 },
  rows: { paddingTop: space.sm },
  metric: { paddingTop: space.md, paddingBottom: 14, borderTopWidth: 1, borderTopColor: colors.line, rowGap: space.sm },
  metricTop: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', columnGap: space.md },
  side: { flexShrink: 1, textAlign: 'right' },
  empty: { flexShrink: 1, lineHeight: 40 },
  activity: { paddingTop: space.md, borderTopWidth: 1, borderTopColor: colors.line, lineHeight: 22 },
  attention: {
    minHeight: space.touch,
    marginTop: space.md,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: space.sm,
  },
  attentionDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.alert },
  attentionText: { textDecorationLine: 'underline' },
});
