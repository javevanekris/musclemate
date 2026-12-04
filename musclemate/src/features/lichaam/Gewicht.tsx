import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useBody, useSettings, useTraining } from '@/data';
import { validFat } from '@/domain/bodycomp';
import { shortDateNl } from '@/domain/dates';
import { bodyKg, decimal, kg, nl, signed } from '@/domain/format';
import { recordsByExercise } from '@/domain/strength';
import { colors, space } from '@/theme/tokens';
import { BigNumber, Button, Cond, EmptyState, Header, Row, Screen, Tap, Txt, useContentWidth, useFreshNow } from '@/ui';

import { CycleChart } from '../gezondheid/CycleChart';
import { byTime, latestEntry, measuredText, weekDelta } from './body';
import { ManualWeightForm } from './ManualWeightForm';

const CHART_POINTS = 8;
const BENCH = 'bankdrukken';

/** B-Gewicht: laatste meting, verloop van de laatste metingen, vet, spiermassa per lichaamsdeel en "Nu wegen". */
export function Gewicht() {
  const weights = useBody((s) => s.weights);
  const settings = useSettings((s) => s.settings);
  const workouts = useTraining((s) => s.workouts);
  const exercises = useTraining((s) => s.exercises);
  const width = useContentWidth();
  const removeWeight = useBody((s) => s.removeWeight);
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState(false);

  const now = useFreshNow();
  const latest = latestEntry(weights);
  const recent = byTime(weights).slice(-CHART_POINTS);
  const goal = settings.goalWeightKg;
  const week = weekDelta(weights, now);
  const bench = recordsByExercise(workouts)[BENCH];
  const seg = latest?.segments;
  const benchName = exercises.find((e) => e.id === BENCH)?.name ?? 'Bankdrukken';

  const goalLine = (() => {
    if (!latest || goal === null) return null;
    const gap = Math.abs(latest.weightKg - goal);
    return gap < 0.05
      ? `Doel ${decimal(goal, 1)} kg, bereikt`
      : `Doel ${decimal(goal, 1)} kg, nog ${nl(gap, 1)} te gaan`;
  })();

  return (
    <Screen tabBar scroll>
      <Header
        back={{ label: 'Vandaag', href: '/' }}
        right={
          latest ? (
            <Txt muted size={15} style={styles.measured}>
              {measuredText(latest, now)}
            </Txt>
          ) : null
        }
      />

      {latest ? (
        <>
          <View style={styles.hero}>
            <Txt muted size={16}>
              Gewicht
            </Txt>
            <BigNumber value={bodyKg(latest.weightKg)} unit="kg" size={120} />
            {goalLine ? (
              <Txt muted size={16}>
                {goalLine}
              </Txt>
            ) : null}
          </View>

          {recent.length >= 2 ? (
            <View style={styles.chart}>
              <CycleChart
                times={recent.map((w) => Date.parse(w.at))}
                width={width}
                height={110}
                values={recent.map((w) => w.weightKg)}
                label={`Gewicht van ${bodyKg(recent[0].weightKg)} naar ${bodyKg(latest.weightKg)} kg sinds ${shortDateNl(new Date(recent[0].at))}`}
              >
                <View style={styles.axis}>
                  <Txt muted size={12}>{`${shortDateNl(new Date(recent[0].at))}, ${bodyKg(recent[0].weightKg)}`}</Txt>
                  <Txt muted size={12}>{shortDateNl(new Date(latest.at))}</Txt>
                </View>
              </CycleChart>
            </View>
          ) : null}

          <View style={styles.rows}>
            {week !== null ? <Row label="Deze week" value={`${signed(week, 1)} kg`} muted /> : null}
            {validFat(latest.fatPct) ? <Row label="Vetpercentage" value={`${nl(latest.fatPct, 1)}%`} muted /> : null}
            {bench && latest.weightKg > 0 ? (
              <Row
                label={`${benchName} ${kg(bench.weightKg)}`}
                value={`${nl(bench.weightKg / latest.weightKg, 2)} × lichaamsgewicht`}
                muted
              />
            ) : null}
          </View>

          {seg ? (
            <View style={styles.segments}>
              <View style={styles.segHead}>
                <Txt muted size={15} style={styles.segTitle}>
                  Spiermassa per lichaamsdeel, in kg
                </Txt>
                <Tap href="/gewicht/lichaam" style={styles.all}>
                  <Txt weight={500} style={styles.underline}>
                    Alles
                  </Txt>
                </Tap>
              </View>
              <View style={styles.grid}>
                <Segment label="Arm links" kg={seg.armLeftKg} />
                <Segment label="Arm rechts" kg={seg.armRightKg} />
                <Segment label="Romp" kg={seg.trunkKg} />
                <Segment label="Been links" kg={seg.legLeftKg} />
                <Segment label="Been rechts" kg={seg.legRightKg} />
              </View>
            </View>
          ) : null}
        </>
      ) : (
        <EmptyState
          title="Nog geen gewicht"
          hint="Weeg je met de weegschaal of voer je gewicht zelf in. Het verloop verschijnt hier zodra er een tweede meting is."
        />
      )}

      <View style={styles.spacer} />
      <View style={styles.actions}>
        {adding ? (
          <ManualWeightForm onSaved={() => setAdding(false)} onCancel={() => setAdding(false)} />
        ) : removing && latest ? (
          <View style={styles.confirm}>
            <Txt size={17} style={styles.caption}>{`Meting van ${bodyKg(latest.weightKg)} kg verwijderen?`}</Txt>
            <Txt muted size={14} style={styles.caption}>
              {measuredText(latest, now)}
            </Txt>
            <Button
              title="Verwijderen"
              onPress={() => {
                removeWeight(latest.id);
                setRemoving(false);
              }}
            />
            <Button title="Annuleren" variant="text" align="center" onPress={() => setRemoving(false)} />
          </View>
        ) : (
          <>
            <Button title="Nu wegen" href="/gewicht/wegen" />
            <Txt muted size={14} style={styles.caption}>
              {settings.scale ? 'Weegschaal gekoppeld via Bluetooth' : 'Geen weegschaal gekoppeld, je kunt je gewicht ook zelf invoeren'}
            </Txt>
            <View style={styles.manual}>
              <Button title="Handmatig invoeren" variant="text" onPress={() => setAdding(true)} />
              {latest ? <Button title="Laatste meting verwijderen" variant="text" onPress={() => setRemoving(true)} /> : null}
            </View>
          </>
        )}
      </View>
    </Screen>
  );
}

function Segment({ label, kg: value }: { label: string; kg: number }) {
  return (
    <View style={styles.cell}>
      <Cond size={28} weight={600}>
        {decimal(value, 1)}
      </Cond>
      <Txt muted size={13}>
        {label}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  measured: { paddingHorizontal: space.md },
  hero: { paddingTop: space.sm, rowGap: 4 },
  chart: { paddingTop: 10 },
  axis: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4 },
  rows: { paddingTop: space.sm },
  segments: { rowGap: space.sm },
  segHead: {
    borderTopWidth: 1,
    borderTopColor: colors.line,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  segTitle: { flexShrink: 1 },
  all: { height: space.touch, justifyContent: 'center' },
  underline: { textDecorationLine: 'underline' },
  grid: { flexDirection: 'row', columnGap: 6 },
  cell: { flex: 1, minWidth: 0 },
  spacer: { flex: 1, minHeight: space.lg },
  actions: { rowGap: space.sm },
  confirm: { rowGap: space.sm },
  caption: { textAlign: 'center' },
  manual: { alignItems: 'center' },
});
