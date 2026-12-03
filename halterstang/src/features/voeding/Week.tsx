import { StyleSheet, View } from 'react-native';

import { useNutrition, useSettings } from '@/data';
import { isoWeek } from '@/domain/dates';
import { nl } from '@/domain/format';
import { colors, space } from '@/theme/tokens';
import { BarChart, BigNumber, Cond, EmptyState, Header, Row, Screen, Txt } from '@/ui';

import { weekSummary } from './day';
import { useContentWidth } from '../training/hooks';

/** B-VoedingWeek: gemiddelde kcal over de volledige dagen van deze week, staafgrafiek en tabel per dag. */
export function Week() {
  const entries = useNutrition((s) => s.entries);
  const goal = useSettings((s) => s.settings.goalKcal);
  const width = useContentWidth();
  const now = new Date();
  const { days, average } = weekSummary(entries, now);
  const shownDays = days.filter((d) => d.date.getTime() <= now.getTime());

  const range = average
    ? average.from.getTime() === average.to.getTime()
      ? days.find((d) => d.date.getTime() === average.from.getTime())?.long
      : `${days.find((d) => d.date.getTime() === average.from.getTime())?.long} tot ${days.find((d) => d.date.getTime() === average.to.getTime())?.long}`
    : null;

  return (
    <Screen tabBar scroll>
      <Header
        back={{ label: 'Voeding', href: '/voeding' }}
        right={
          <Txt muted size={15} style={styles.weekNo}>
            {`Week ${isoWeek(now)}`}
          </Txt>
        }
      />
      {average ? (
        <View style={styles.hero}>
          <BigNumber value={nl(average.kcal)} unit="kcal per dag" size={100} />
          <Txt muted size={16} style={styles.sub}>
            {`Gemiddeld over ${range}, doel ${nl(goal)}`}
          </Txt>
        </View>
      ) : (
        <EmptyState
          title="Nog geen volledige dagen"
          hint="Het gemiddelde verschijnt zodra er een dag voorbij is waarop je eten hebt ingevoerd."
        />
      )}

      <View style={styles.chart}>
        <BarChart
          width={width}
          height={150}
          goal={goal > 0 ? goal : undefined}
          label="Kcal per dag van deze week"
          bars={days.map((d) => ({ label: d.short, value: d.total ? d.total.kcal : null, highlight: d.today }))}
        />
      </View>

      <View style={styles.table}>
        <View style={styles.head}>
          <Txt muted size={13} style={styles.day}>
            Dag
          </Txt>
          <Txt muted size={13} style={[styles.num, styles.right]}>
            Kcal
          </Txt>
          <Txt muted size={13} style={[styles.num, styles.right]}>
            Eiwit
          </Txt>
        </View>
        {shownDays.map((d) => (
          <View key={d.long} style={styles.line}>
            <View style={[styles.day, styles.dayName]}>
              <Txt weight={d.today ? 600 : 400}>{cap(d.long)}</Txt>
              {d.today ? (
                <Txt muted size={14}>
                  tot nu toe
                </Txt>
              ) : null}
            </View>
            <View style={styles.num}>
              <Cond size={22} weight={600} style={styles.right}>
                {d.total ? nl(d.total.kcal) : '-'}
              </Cond>
            </View>
            <Txt style={[styles.num, styles.right]}>{d.total ? `${nl(Math.round(d.total.protein))} g` : '-'}</Txt>
          </View>
        ))}
      </View>
      {average ? <Row label="Gemiddeld eiwit" value={`${nl(average.protein)} g`} muted /> : null}
    </Screen>
  );
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const styles = StyleSheet.create({
  weekNo: { paddingHorizontal: space.md },
  hero: { paddingTop: space.xs, rowGap: 4 },
  sub: { lineHeight: 22 },
  chart: { paddingTop: space.lg },
  table: { paddingTop: 10 },
  head: { height: 28, flexDirection: 'row', alignItems: 'center' },
  line: { height: 44, borderTopWidth: 1, borderTopColor: colors.line, flexDirection: 'row', alignItems: 'center' },
  day: { flex: 1 },
  dayName: { flexDirection: 'row', alignItems: 'baseline', columnGap: 8 },
  num: { width: 72 },
  right: { textAlign: 'right' },
});
