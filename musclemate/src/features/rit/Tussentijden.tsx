import { StyleSheet, View } from 'react-native';

import { clock, nl } from '@/domain/format';
import { fastestSplit, splitKmh, type Split } from '@/domain/ride';
import { colors, space } from '@/theme/tokens';
import { Txt } from '@/ui';

export interface TussentijdenProps {
  splits: Split[];
  avgKmh: number;
}

/** Hoogte van het staafvak. */
const CHART_H = 96;

/** Snelheid per kilometer als staven; onder één volle kilometer alleen een regel. Zonder splits niets. */
export function Tussentijden({ splits, avgKmh }: TussentijdenProps) {
  const first = splits[0];
  if (!first) return null;
  const hasFull = splits.some((s) => s.km === 1);

  if (!hasFull) {
    return (
      <View style={styles.root}>
        <Txt size={14} weight={600} muted>
          Per kilometer
        </Txt>
        <Txt size={16}>{`${nl(first.km, 2)} km in ${clock(first.sec)}, ${nl(splitKmh(first), 1)} km/u`}</Txt>
      </View>
    );
  }

  const speeds = splits.map(splitKmh);
  const top = Math.max(...speeds, avgKmh, 0.1);
  const low = Math.min(...speeds);
  const fastest = fastestSplit(splits);
  const label =
    `Snelheid per kilometer, van ${nl(low, 1)} tot ${nl(Math.max(...speeds), 1)} km/u.` +
    (fastest !== null ? ` Kilometer ${fastest + 1} was de snelste.` : '');

  return (
    <View style={styles.root}>
      <View style={styles.head}>
        <Txt size={14} weight={600} muted>
          Per kilometer
        </Txt>
        {fastest !== null ? (
          <Txt size={14} muted>{`Snelste: km ${fastest + 1}, ${nl(speeds[fastest], 1)} km/u`}</Txt>
        ) : null}
      </View>
      <View accessible accessibilityLabel={label} style={styles.chart}>
        <View style={styles.bars}>
          {splits.map((s, i) => (
            <View key={i} style={[styles.slot, { flex: s.km }]}>
              <View
                style={[
                  styles.bar,
                  { height: `${(speeds[i] / top) * 100}%` },
                  i === fastest ? styles.fastest : styles.other,
                ]}
              />
            </View>
          ))}
        </View>
        <View pointerEvents="none" style={[styles.avg, { bottom: `${(avgKmh / top) * 100}%` }]} />
      </View>
      <View style={styles.axis}>
        <Txt size={13} muted>
          km 1
        </Txt>
        <Txt size={13} muted>{`Stippellijn: gemiddeld ${nl(avgKmh, 1)} km/u`}</Txt>
        <Txt size={13} muted>{`km ${splits.length}`}</Txt>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { rowGap: space.sm },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', columnGap: space.md },
  chart: { height: CHART_H },
  bars: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', columnGap: 2 },
  slot: { height: '100%', justifyContent: 'flex-end' },
  bar: { width: '100%', borderTopLeftRadius: 2, borderTopRightRadius: 2 },
  fastest: { backgroundColor: colors.yellow },
  other: { backgroundColor: colors.bar2 },
  avg: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 0,
    borderTopWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.text,
  },
  axis: { flexDirection: 'row', justifyContent: 'space-between', columnGap: space.sm },
});
