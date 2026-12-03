import { StyleSheet, View } from 'react-native';

import { Cond } from './Cond';
import { Txt } from './Txt';

export type BigNumberProps = {
  value: string;
  unit?: string;
  size?: number;
};

// Ontwerpen: 120 met eenheid 26, 100 met 22, 44 met 17.
function unitSizeFor(size: number): number {
  return Math.min(26, Math.max(17, Math.round(size * 0.22)));
}

/** Groot getal in Barlow Condensed met een kleinere eenheid ernaast, op één basislijn ("760 kcal over"). */
export function BigNumber({ value, unit, size = 100 }: BigNumberProps) {
  return (
    <View
      style={[styles.row, { columnGap: size >= 100 ? 10 : 8 }]}
      accessible
      accessibilityLabel={unit ? `${value} ${unit}` : value}
    >
      <Cond size={size}>{value}</Cond>
      {unit ? (
        <Txt size={unitSizeFor(size)} weight={500} style={styles.unit}>
          {unit}
        </Txt>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap' },
  unit: { flexShrink: 1 },
});
