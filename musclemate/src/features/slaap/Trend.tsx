import { StyleSheet, View } from 'react-native';

import { useSettings, useSleep } from '@/data';
import { hm } from '@/domain/format';
import { colors, space } from '@/theme/tokens';
import { BarChart, BigNumber, EmptyState, Header, Row, Screen, Txt, useContentWidth, useFreshNow } from '@/ui';

import { hoursText, sleepStats, weekBars } from './stats';

const DAYS = 28;

/** B-SlaapTrend: gemiddelde slaap per week over vier weken, met bedtijden en opstaantijd. */
export function Trend() {
  const nights = useSleep((s) => s.nights);
  const settings = useSettings((s) => s.settings);
  const width = useContentWidth();

  const now = useFreshNow();
  const stats = sleepStats(nights, now, DAYS, settings.bedtimeGoal, settings.goalSleepMin);
  const bars = weekBars(nights, now, 4);
  const goalText = hoursText(settings.goalSleepMin);

  return (
    <Screen tabBar scroll>
      <Header
        back={{ label: 'Slaap', href: '/slaap' }}
        right={
          <Txt muted size={15} style={styles.period}>
            4 weken
          </Txt>
        }
      />
      {stats ? (
        <>
          <View style={styles.hero}>
            <BigNumber value={hm(stats.averageMin)} unit="uur per nacht" size={100} />
            <Txt muted size={16} style={styles.sub}>
              {`Gemiddeld over 4 weken, doel ${goalText} uur`}
            </Txt>
          </View>

          <View style={styles.chart}>
            <BarChart
              width={width}
              height={150}
              goal={settings.goalSleepMin > 0 ? settings.goalSleepMin : undefined}
              highlightColor={colors.sleep}
              label={`Gemiddelde slaap per nacht. ${bars
                .map((b) => `${b.label}: ${b.value === null ? 'geen nachten' : hm(b.value)}`)
                .join('. ')}. Doel: ${goalText} uur.`}
              bars={bars}
            />
          </View>

          <View style={styles.rows}>
            <Row label="Gemiddelde bedtijd" value={stats.averageBed} muted />
            <Row label="Vroegste bedtijd" value={stats.earliestBed} muted />
            <Row label="Laatste bedtijd" value={stats.latestBed} muted />
            <Row label="Opstaan, gemiddeld" value={stats.averageWake} muted />
            <Row label={`Nachten van ${goalText} uur of meer`} value={`${stats.goalNights} van ${stats.count}`} muted />
            <Txt muted size={14} style={styles.note}>
              {`Later naar bed dan je doel van ${settings.bedtimeGoal} op ${stats.lateNights} van de ${stats.count} avonden.`}
            </Txt>
          </View>
        </>
      ) : (
        <EmptyState
          title="Nog geen nachten"
          hint="Zodra er nachten van de afgelopen vier weken zijn, zie je hier het gemiddelde per week en je bedtijden."
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  period: { paddingHorizontal: space.md },
  hero: { paddingTop: space.xs, rowGap: 4 },
  sub: { lineHeight: 22 },
  chart: { paddingTop: 14 },
  rows: { paddingTop: 10 },
  note: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: space.md, lineHeight: 20 },
});
