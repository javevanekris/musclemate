import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useMedical } from '@/data';
import { dayNl, fromISODate } from '@/domain/dates';
import { decimal } from '@/domain/format';
import { markerSeries, outOfRange } from '@/domain/labs';
import { space } from '@/theme/tokens';
import { BigNumber, Cond, EmptyState, Header, LineChart, Screen, Txt, useContentWidth, useFreshNow } from '@/ui';

import { Legend } from './Legend';
import { overlayFor } from './overlay';
import { shared } from './styles';
import { rangeText, STATE_TEXT, valueText } from './text';

/** Verloop van één bloedwaarde: de laatste uitslag, een grafiek en alle uitslagen. Buiten het bereik is rood. */
export function Waarde() {
  const { key } = useLocalSearchParams<{ key: string }>();
  const labs = useMedical((s) => s.labs);
  const compounds = useMedical((s) => s.compounds);
  const width = useContentWidth();
  const now = useFreshNow();
  const series = markerSeries(labs, key ?? '');
  const back = <Header back={{ label: 'Gezondheid', href: '/gezondheid' }} />;

  if (series.length === 0) {
    return (
      <Screen tabBar>
        {back}
        <EmptyState
          title="Geen uitslagen"
          hint="Van deze waarde is nog niets ingevuld."
          action={{ title: 'Naar Gezondheid', href: '/gezondheid' }}
        />
      </Screen>
    );
  }

  const latest = series[series.length - 1];
  const first = series[0];
  const out = outOfRange(latest.value);
  const range = rangeText(latest.value);
  const times = series.map((p) => fromISODate(p.date).getTime());
  // De afnames zelf zijn hier de punten van de lijn; alleen de kuurperiodes komen erachter.
  const overlay = series.length > 1 ? overlayFor(compounds, [], times[0], times[times.length - 1]) : null;

  return (
    <Screen tabBar scroll>
      {back}
      <View style={styles.title}>
        <Cond size={40} accessibilityRole="header">
          {latest.value.name}
        </Cond>
        <BigNumber value={decimal(latest.value.value)} unit={latest.value.unit} size={80} />
        <Txt size={16} style={out ? shared.alert : null}>
          {`${dayNl(latest.date, now)}, ${STATE_TEXT[latest.state]}${range ? ` (${range})` : ''}`}
        </Txt>
      </View>

      {series.length > 1 ? (
        <View style={shared.chart}>
          <LineChart
            width={width}
            height={130}
            values={series.map((p) => p.value.value)}
            alerts={series.map((p) => outOfRange(p.value))}
            zone={{ low: latest.value.low, high: latest.value.high }}
            times={times}
            bands={overlay?.bands}
            label={`${latest.value.name} ging van ${valueText(first.value)} naar ${valueText(latest.value)}`}
          />
          <View style={shared.axis}>
            <Txt muted size={12}>
              {dayNl(first.date, now)}
            </Txt>
            <Txt muted size={12}>
              {dayNl(latest.date, now)}
            </Txt>
          </View>
          {overlay ? <Legend overlay={overlay} /> : null}
          {range ? (
            <Txt muted size={14} style={styles.zone}>
              {`Het lichte vlak is het bereik van je laatste uitslag: ${range}.`}
            </Txt>
          ) : null}
        </View>
      ) : null}

      <View style={shared.section}>
        <Txt muted size={15} accessibilityRole="header" style={shared.sectionTitle}>
          Uitslagen
        </Txt>
        {[...series].reverse().map((p) => {
          const pointOut = outOfRange(p.value);
          const pointRange = rangeText(p.value);
          return (
            <View key={p.drawId} style={[shared.entry, shared.entryRow]}>
              <View style={shared.entryText}>
                <Txt numberOfLines={1}>{dayNl(p.date, now)}</Txt>
                <Txt muted={!pointOut} size={14} numberOfLines={1} style={pointOut ? shared.alert : null}>
                  {pointRange ? `${STATE_TEXT[p.state]}, ${pointRange}` : STATE_TEXT[p.state]}
                </Txt>
              </View>
              <Txt>{valueText(p.value)}</Txt>
            </View>
          );
        })}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { paddingTop: space.xs, rowGap: space.xs },
  zone: { paddingTop: space.sm, lineHeight: 20 },
});
