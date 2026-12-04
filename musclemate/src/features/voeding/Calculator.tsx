import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useBody, useSettings, useTraining } from '@/data';
import { cardioAverage, cardioEntries, genericCardioPerDay } from '@/domain/cardio';
import { shortDateNl } from '@/domain/dates';
import { ACTIVITY, energyPlan, PROTEIN_PER_KG, RATES, rateFor, restingKcal, workoutMinutes, type EnergyPlan } from '@/domain/energy';
import { bodyKg, kg, nl, signed } from '@/domain/format';
import { goalSplit, gramsFromSplit } from '@/domain/macros';
import type { GoalType, Profile } from '@/domain/types';
import { forecast, latestEntry, recentFatPct } from '@/domain/weight';
import { colors, space } from '@/theme/tokens';
import { BigNumber, Button, Chip, Cond, EmptyState, Header, Row, Screen, Tap, Txt, useFreshNow, useOnce } from '@/ui';

import { NumberRow } from '../instellingen/NumberRow';
import { commitWith, parseTrainingsPerWeek, parseWhole, PER_WEEK_ERROR } from '../instellingen/numbers';
import { ProfileFields } from '../instellingen/ProfileFields';

const GOALS: { type: GoalType; label: string }[] = [
  { type: 'afvallen', label: 'Afvallen' },
  { type: 'behouden', label: 'Behouden' },
  { type: 'opbouwen', label: 'Opbouwen' },
];
const MAX_CARDIO_MIN = 2000;
/** Het laagste kcal-doel dat Doelen aanneemt. */
const MIN_GOAL_KCAL = 500;

function goalLine(goalType: GoalType, rateKg: number): string {
  const label = GOALS.find((g) => g.type === goalType)?.label ?? '';
  return `${label}, ${kg(rateKg)} per week`;
}

function forecastText(goalKg: number, when: Date, now: Date): string {
  const date = when.getFullYear() === now.getFullYear() ? shortDateNl(when) : `${shortDateNl(when)} ${when.getFullYear()}`;
  return `In dit tempo sta je rond ${date} op ${kg(goalKg)}.`;
}

/**
 * De kcal-calculator bij Doelen: rustverbruik uit je laatste meting, plus dagelijks leven, krachttraining en cardio,
 * plus of min het tempo van je doel. Elke keuze wordt meteen bewaard; het advies wordt pas je doel met "Neem over".
 */
export function Calculator() {
  const settings = useSettings((s) => s.settings);
  const update = useSettings((s) => s.update);
  const weights = useBody((s) => s.weights);
  const workouts = useTraining((s) => s.workouts);
  const sessions = useTraining((s) => s.cardio);
  const now = useFreshNow();
  const once = useOnce();

  const latest = latestEntry(weights);
  const fatPct = recentFatPct(weights, now);
  const resting = latest ? restingKcal({ weightKg: latest.weightKg, fatPct, profile: settings.profile, now }) : null;
  // Cardio binnen trainingen en losse ritten samen.
  const logged = cardioAverage(cardioEntries(workouts, sessions), now);
  const workoutMin = workoutMinutes(workouts);
  const rate = rateFor(settings.goalType, settings.goalRateKg);
  const plan: EnergyPlan | null =
    latest && resting
      ? energyPlan({
          resting,
          weightKg: latest.weightKg,
          activity: settings.activity,
          workoutsPerWeek: settings.workoutsPerWeek,
          workoutMin,
          cardioPerDay: logged ? logged.netKcalPerDay : genericCardioPerDay(settings.cardioMinPerWeek, latest.weightKg),
          goalType: settings.goalType,
          rateKg: settings.goalRateKg,
        })
      : null;

  const setProfile = (patch: Partial<Profile>) => update({ profile: { ...settings.profile, ...patch } });
  const activity = ACTIVITY.find((a) => a.level === settings.activity) ?? ACTIVITY[0];
  const signedRate = settings.goalType === 'afvallen' ? -rate : rate;
  const reach =
    latest && settings.goalWeightKg !== null && rate > 0 ? forecast(latest.weightKg, settings.goalWeightKg, signedRate, now) : null;

  const apply = () => {
    if (!plan) return;
    once(() => {
      const grams = gramsFromSplit(plan.target, goalSplit(settings));
      update({ goalKcal: plan.target, goalProteinG: grams.proteinG, goalCarbsG: grams.carbsG, goalFatG: grams.fatG });
      if (router.canGoBack()) router.back();
      else router.replace('/voeding/doelen');
    });
  };

  return (
    <Screen scroll>
      <Header back={{ label: 'Doelen', href: '/voeding/doelen' }} />
      <View style={styles.title}>
        <Cond size={40} accessibilityRole="header">
          Kcal berekenen
        </Cond>
      </View>

      {!latest ? (
        <EmptyState
          title="Nog geen gewicht"
          hint="De berekening begint bij je gewicht. Weeg je, of vul je gewicht in bij Gewicht."
          action={{ title: 'Naar Gewicht', href: '/gewicht' }}
        />
      ) : (
        <>
          <View style={styles.section}>
            <Txt muted size={15} accessibilityRole="header" style={styles.sectionTitle}>
              Jij
            </Txt>
            <Row muted label="Gewicht" value={`${bodyKg(latest.weightKg)} kg`} />
            {fatPct !== undefined ? (
              <Row muted label="Vetpercentage" value={`${nl(fatPct, 1)}%`} />
            ) : (
              <ProfileFields profile={settings.profile} onChange={setProfile} />
            )}
          </View>

          <View style={styles.section}>
            <Txt muted size={15} accessibilityRole="header" style={styles.sectionTitle}>
              Dagelijks leven, zonder sport
            </Txt>
            <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="Dagelijks leven">
              {ACTIVITY.map((a) => (
                <Chip key={a.level} label={a.label} selected={a.level === activity.level} onPress={() => update({ activity: a.level })} />
              ))}
            </View>
            <Txt muted size={14} style={styles.hint}>
              {activity.hint}
            </Txt>
            {logged ? (
              <Txt muted size={14} style={styles.hint}>
                Ritten die je logt staan al bij cardio. Tel ze hier niet nog een keer mee.
              </Txt>
            ) : null}
          </View>

          <View style={styles.section}>
            <Txt muted size={15} accessibilityRole="header" style={styles.sectionTitle}>
              Sport per week
            </Txt>
            <NumberRow
              mutedLabel
              label="Krachttraining"
              unit="keer"
              inputMode="numeric"
              value={String(settings.workoutsPerWeek)}
              error={PER_WEEK_ERROR}
              onCommit={commitWith(parseTrainingsPerWeek, (n) => update({ workoutsPerWeek: n }))}
            />
            {logged ? (
              <Row muted label="Cardio uit je logboek" value={`${nl(logged.minutesPerWeek)} min`} href="/training/cardio" />
            ) : (
              <>
                <NumberRow
                  mutedLabel
                  label="Cardio"
                  unit="min"
                  inputMode="numeric"
                  value={String(settings.cardioMinPerWeek)}
                  error="Vul 0 tot 2.000 minuten in"
                  onCommit={(text) => {
                    const n = parseWhole(text);
                    if (n === null || n < 0 || n > MAX_CARDIO_MIN) return false;
                    update({ cardioMinPerWeek: n });
                    return true;
                  }}
                />
                <Tap href="/training/cardio" style={styles.link}>
                  <Txt muted size={14} style={styles.underline}>
                    Cardio loggen: dan rekent de app met je logboek
                  </Txt>
                </Tap>
              </>
            )}
          </View>

          <View style={styles.section}>
            <Txt muted size={15} accessibilityRole="header" style={styles.sectionTitle}>
              Doel
            </Txt>
            <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="Doel">
              {GOALS.map((g) => (
                <Chip key={g.type} label={g.label} selected={g.type === settings.goalType} onPress={() => update({ goalType: g.type })} />
              ))}
            </View>
            {RATES[settings.goalType].length > 0 ? (
              <>
                <Txt muted size={14} style={styles.rateTitle}>
                  Tempo per week
                </Txt>
                <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="Tempo per week">
                  {RATES[settings.goalType].map((r) => (
                    <Chip key={r} label={kg(r)} selected={r === rate} onPress={() => update({ goalRateKg: r })} />
                  ))}
                </View>
              </>
            ) : null}
          </View>

          {plan ? (
            <View style={styles.section}>
              <Txt muted size={15} accessibilityRole="header" style={styles.sectionTitle}>
                Uitkomst
              </Txt>
              <Row muted label="Rustverbruik" value={`${nl(plan.resting.kcal)} kcal`} />
              <Row muted label="Dagelijks leven" value={`${signed(plan.life)} kcal`} />
              <Row
                muted
                label={`Krachttraining, ${settings.workoutsPerWeek} keer ${workoutMin} min`}
                value={`${signed(plan.strength)} kcal`}
              />
              <Row muted label="Cardio" value={`${signed(plan.cardio)} kcal`} />
              <Row muted label="Verbruik per dag" value={`${nl(plan.burn)} kcal`} />
              {plan.adjust !== 0 ? <Row muted label={goalLine(settings.goalType, rate)} value={`${signed(plan.adjust)} kcal`} /> : null}
              <View style={styles.result}>
                <BigNumber value={nl(plan.target)} unit="kcal per dag" size={80} />
                {plan.steep ? (
                  <Txt size={15} style={styles.warn}>
                    Dit tekort is meer dan een kwart van je verbruik. Kies een rustiger tempo om spier te houden.
                  </Txt>
                ) : null}
                <Txt muted size={15}>
                  {`Eiwit: ongeveer ${nl(plan.proteinG)} g per dag (${nl(PROTEIN_PER_KG[settings.goalType], 1)} g per kg).`}
                </Txt>
                {reach && settings.goalWeightKg !== null ? (
                  <Txt muted size={15}>
                    {forecastText(settings.goalWeightKg, reach, now)}
                  </Txt>
                ) : null}
                <Txt muted size={14} style={styles.note}>
                  {plan.resting.formula === 'katch'
                    ? 'Rustverbruik uit je vetvrije massa (Katch-McArdle).'
                    : 'Rustverbruik uit gewicht, lengte, leeftijd en geslacht (Mifflin-St Jeor).'}
                  {' Het is een schatting: stel bij op wat de weegschaal na twee tot drie weken laat zien.'}
                </Txt>
              </View>
            </View>
          ) : (
            <Txt muted size={15} style={styles.missing}>
              Vul je lengte, geboortejaar en geslacht in. Daarmee rekent de app je rustverbruik uit.
            </Txt>
          )}

          <View style={styles.spacer} />
          <Button title="Neem over als doel" disabled={!plan || plan.target < MIN_GOAL_KCAL} onPress={apply} />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { paddingTop: space.xs },
  section: { paddingTop: space.lg },
  sectionTitle: { paddingBottom: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  rateTitle: { paddingTop: space.md, paddingBottom: space.sm },
  hint: { paddingTop: space.sm },
  link: { minHeight: space.touch, alignSelf: 'flex-start', justifyContent: 'center' },
  underline: { textDecorationLine: 'underline' },
  result: { paddingTop: space.md, rowGap: space.xs },
  warn: { color: colors.yellow },
  note: { paddingTop: space.xs, lineHeight: 20 },
  missing: { paddingTop: space.lg, lineHeight: 22 },
  spacer: { flex: 1, minHeight: space.lg },
});
