import { StyleSheet, View } from 'react-native';

import { decimal } from '@/domain/format';
import { radius, space } from '@/theme/tokens';
import { Cond, Txt } from '@/ui';

export type MassPart = { label: string; kg: number; color: string };

/**
 * Het gewicht als één balk, verdeeld in delen die samen het hele gewicht zijn, met de kilo's eronder. De kleuren zijn
 * die van de halterschijven; de balk zelf is versiering, de getallen staan in de legenda.
 */
export function CompositionBar({ parts }: { parts: MassPart[] }) {
  return (
    <View style={styles.wrap}>
      <View style={styles.bar}>
        {parts.map((p) => (
          <View key={p.label} style={[styles.piece, { flexGrow: p.kg, backgroundColor: p.color }]} />
        ))}
      </View>
      <View style={styles.legend}>
        {parts.map((p) => (
          <View key={p.label} style={styles.item}>
            <View style={styles.name}>
              <View style={[styles.dot, { backgroundColor: p.color }]} />
              <Txt muted size={14}>
                {p.label}
              </Txt>
            </View>
            <Cond size={24}>{`${decimal(p.kg, 1)} kg`}</Cond>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { rowGap: space.md },
  bar: { height: 14, flexDirection: 'row', columnGap: 3 },
  piece: { flexBasis: 0, minWidth: 4, borderRadius: radius.bar },
  legend: { flexDirection: 'row', columnGap: space.sm },
  item: { flex: 1, rowGap: 2 },
  name: { flexDirection: 'row', alignItems: 'center', columnGap: 6 },
  dot: { width: 8, height: 8, borderRadius: radius.bar },
});
