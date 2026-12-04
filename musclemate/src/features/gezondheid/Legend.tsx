import { StyleSheet, View } from 'react-native';

import { colors, space } from '@/theme/tokens';
import { Txt } from '@/ui';

import type { Overlay } from './overlay';

/** Legenda onder een grafiek met kuurperiodes en bloedafnames. */
export function Legend({ overlay }: { overlay: Overlay }) {
  return (
    <View style={styles.row}>
      {overlay.legend.map((item) => (
        <View key={item.label} style={styles.item}>
          <View style={[styles.swatch, { backgroundColor: item.color }]} />
          <Txt muted size={13}>
            {item.label}
          </Txt>
        </View>
      ))}
      {overlay.draws ? (
        <View style={styles.item}>
          <View style={styles.dot} />
          <Txt muted size={13}>
            Bloedafname
          </Txt>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.lg, rowGap: space.xs, paddingTop: space.sm, paddingHorizontal: 4 },
  item: { flexDirection: 'row', alignItems: 'center', columnGap: 6 },
  swatch: { width: 14, height: 10, borderRadius: 2, opacity: 0.6 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.text },
});
