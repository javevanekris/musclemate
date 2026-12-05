import { StyleSheet, View } from 'react-native';

import { bodyKg, clock, nl } from '@/domain/format';
import { colors, space } from '@/theme/tokens';
import { Cond, Txt } from '@/ui';

import { rideKm } from './text';

export interface RitWaardenProps {
  distanceKm: number;
  movingSec: number;
  stoppedSec: number;
  avgKmh: number;
  maxKmh: number;
}

/** De vier waarden van een afgeronde rit in een raster van twee kolommen. */
export function RitWaarden({ distanceKm, movingSec, stoppedSec, avgKmh, maxKmh }: RitWaardenProps) {
  const values: [string, string][] = [
    [rideKm(distanceKm), 'km afstand'],
    [clock(movingSec), stoppedSec >= 1 ? `in beweging, ${clock(stoppedSec)} stil` : 'in beweging'],
    [nl(avgKmh, 1), 'km/u gemiddeld'],
    [nl(maxKmh, 1), 'km/u snelste'],
  ];
  return (
    <View style={styles.grid}>
      {values.map(([value, label]) => (
        <View key={label} style={styles.cell}>
          <Cond size={42}>{value}</Cond>
          <Txt size={14} muted>
            {label}
          </Txt>
        </View>
      ))}
    </View>
  );
}

/** De geschatte kcal in een kader met gele rand en de uitleg van de schatting. */
export function KcalKader({ kcal, weight }: { kcal: number; weight: { kg: number; measured: boolean } }) {
  const explain = weight.measured
    ? `Geschat uit je snelheid per stuk van de rit en je laatste gewicht, ${bodyKg(weight.kg)} kg. Stilstaan telt niet mee.`
    : `Geschat uit je snelheid per stuk van de rit, met ${nl(weight.kg)} kg tot je je gewicht hebt ingevoerd. Stilstaan telt niet mee.`;
  return (
    <View style={styles.kcal}>
      <View style={styles.kcalRow}>
        <Cond size={56}>{nl(kcal)}</Cond>
        <Txt size={18} weight={600}>
          kcal verbrand
        </Txt>
      </View>
      <Txt size={15} muted style={styles.lh}>
        {explain}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.md },
  cell: { width: '50%' },
  kcal: {
    padding: 14,
    borderWidth: 2,
    borderColor: colors.yellow,
    borderRadius: 10,
    rowGap: space.xs,
  },
  kcalRow: { flexDirection: 'row', alignItems: 'baseline', columnGap: space.sm },
  lh: { lineHeight: 21 },
});
