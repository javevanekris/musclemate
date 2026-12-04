import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useBody, useSettings } from '@/data';
import { addDays, isoWeek, monthNl, shortDateNl, startOfWeek, toISODate } from '@/domain/dates';
import { bodyKg, decimal, kg, nl, signed } from '@/domain/format';
import { forecast, ratePerWeek, weeklyAverages } from '@/domain/weight';
import { space } from '@/theme/tokens';
import { BigNumber, Button, Chip, EmptyState, Header, Row, Screen, Txt, useContentWidth, useFreshNow } from '@/ui';

import { CycleChart } from '../gezondheid/CycleChart';
import { windowEntries } from './progress';

const PERIODS = [
  { label: '4 weken', weeks: 4, unit: '4 weken' },
  { label: '12 weken', weeks: 12, unit: '12 weken' },
  { label: 'Jaar', weeks: 52, unit: 'een jaar' },
] as const;

// Onder dit tempo (kg per week) is er geen zinnige datum te geven.
const FLAT_KG_PER_WEEK = 0.05;
const REACHED_KG = 0.05;
const SHOW_YEAR_AFTER_DAYS = 330;

/** Wat er over het doelgewicht te zeggen valt: een datum, of waarom die er niet is. */
export function forecastText(
  currentKg: number,
  goalKg: number | null,
  rate: number | null,
  now: Date,
): { text: string; date: Date | null } {
  if (goalKg === null) return { text: 'Stel een doelgewicht in bij Instellingen om een verwachting te zien.', date: null };
  if (Math.abs(goalKg - currentKg) < REACHED_KG) return { text: `Je zit op je doel van ${kg(goalKg)}.`, date: null };
  if (rate === null) return { text: 'Nog te weinig metingen voor een verwachting.', date: null };
  if (Math.abs(rate) < FLAT_KG_PER_WEEK) {
    return { text: 'Je gewicht verandert nauwelijks, dus er is geen datum te geven.', date: null };
  }
  const date = forecast(currentKg, goalKg, rate, now);
  if (date === null) return { text: 'Je gewicht beweegt van je doel af, dus er is geen datum te geven.', date: null };
  const far = date.getTime() - now.getTime() > SHOW_YEAR_AFTER_DAYS * 86400000;
  const when = `${date.getDate()} ${monthNl(date)}${far ? ` ${date.getFullYear()}` : ''}`;
  return { text: `Bij dit tempo haal je ${kg(goalKg)} rond ${when}.`, date };
}

/** B-ProgressieDetail: gewichtsverloop over 4 weken, 12 weken of een jaar, met tempo en verwachting. */
export function GewichtVerloop() {
  const weights = useBody((s) => s.weights);
  const goal = useSettings((s) => s.settings.goalWeightKg);
  const width = useContentWidth();
  const [periodIndex, setPeriodIndex] = useState(1);
  const now = useFreshNow();
  const period = PERIODS[periodIndex];

  if (weights.length === 0) {
    return (
      <Screen tabBar scroll>
        <Header back={{ label: 'Progressie', href: '/progressie' }} />
        <EmptyState
          title="Nog geen gewicht"
          hint="Het verloop verschijnt zodra je gewicht hebt gemeten of ingevoerd, op het tabblad Gewicht."
          action={{ title: 'Naar Gewicht', href: '/gewicht' }}
        />
      </Screen>
    );
  }

  const entries = windowEntries(weights, now, period.weeks);
  const values = entries.map((w) => w.weightKg);
  const enough = entries.length >= 2;
  const first = entries[0];
  const latest = entries[entries.length - 1];
  const rate = ratePerWeek(weights, now, period.weeks);
  const verdict = enough ? forecastText(latest.weightKg, goal, rate, now) : null;

  const averages = weeklyAverages(weights);
  const averageOf = (monday: Date) => averages.find((a) => a.weekStart === toISODate(monday))?.avgKg;
  const thisWeek = averageOf(startOfWeek(now));
  const lastWeek = averageOf(addDays(startOfWeek(now), -7));
  const lowest = entries.reduce<(typeof entries)[number] | null>((m, w) => (m === null || w.weightKg < m.weightKg ? w : m), null);
  const lowestDay = lowest ? new Date(lowest.at) : null;
  const lowestWhen =
    lowestDay && toISODate(lowestDay) === toISODate(now) ? 'vandaag' : lowestDay ? shortDateNl(lowestDay) : '';

  return (
    <Screen tabBar scroll>
      <Header back={{ label: 'Progressie', href: '/progressie' }} />
      <View accessibilityRole="radiogroup" style={styles.chips}>
        {PERIODS.map((p, i) => (
          <Chip key={p.label} label={p.label} selected={i === periodIndex} onPress={() => setPeriodIndex(i)} />
        ))}
      </View>

      {enough ? (
        <>
          <View style={styles.hero}>
            <BigNumber value={signed(latest.weightKg - first.weightKg, 1)} unit={`kg in ${period.unit}`} size={100} />
            <Txt muted size={16} style={styles.sub}>
              {`Van ${bodyKg(first.weightKg)} naar ${bodyKg(latest.weightKg)} kg${goal !== null ? `, doel ${decimal(goal, 1)} kg` : ''}`}
            </Txt>
          </View>

          <View style={styles.chart}>
            <CycleChart
              times={entries.map((w) => Date.parse(w.at))}
              width={width}
              height={170}
              values={values}
              goal={goal ?? undefined}
              forecastTo={verdict?.date && goal !== null ? goal : undefined}
              label={`Gewicht ging van ${bodyKg(first.weightKg)} naar ${bodyKg(latest.weightKg)} kg${goal !== null ? `, doel ${decimal(goal, 1)} kg` : ''}`}
            >
              <View style={styles.axis}>
                <Txt muted size={14}>{`week ${isoWeek(new Date(first.at))}`}</Txt>
                <Txt muted size={14}>{`week ${isoWeek(new Date(latest.at))}`}</Txt>
                {verdict?.date ? <Txt muted size={14}>{`week ${isoWeek(verdict.date)}`}</Txt> : null}
              </View>
            </CycleChart>
          </View>

          {verdict ? <Txt style={styles.verdict}>{verdict.text}</Txt> : null}
          {goal === null ? (
            <View style={styles.settings}>
              <Button title="Naar Instellingen" variant="text" href="/instellingen" />
            </View>
          ) : null}

          <View style={styles.rows}>
            <Row label="Tempo" value={rate === null ? '-' : `${nl(Math.abs(rate), 1)} kg per week`} muted />
            <Row label="Deze week, gemiddeld" value={thisWeek === undefined ? '-' : `${bodyKg(thisWeek)} kg`} muted />
            <Row label="Vorige week, gemiddeld" value={lastWeek === undefined ? '-' : `${bodyKg(lastWeek)} kg`} muted />
            {lowest ? <Row label="Laagste meting" value={`${bodyKg(lowest.weightKg)} kg, ${lowestWhen}`} muted /> : null}
          </View>
        </>
      ) : (
        <EmptyState
          title="Te weinig metingen"
          hint={`In deze periode zijn er minder dan twee metingen. Kies een langere periode of weeg je vaker.`}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  chips: { paddingTop: space.xs, flexDirection: 'row', columnGap: space.sm },
  hero: { paddingTop: space.lg, rowGap: 4 },
  sub: { lineHeight: 22 },
  chart: { paddingTop: 12 },
  axis: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4 },
  verdict: { paddingTop: 10, lineHeight: 24 },
  settings: { alignItems: 'flex-start' },
  rows: { paddingTop: space.md },
});
