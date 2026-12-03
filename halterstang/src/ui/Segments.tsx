import { StyleSheet, View } from 'react-native';

import { colors, radius } from '@/theme/tokens';

export type SegmentsProps = {
  total: number;
  done: number;
};

/** Voortgang in losse blokjes, één per oefening. Klaar is geel, de rest grijs. */
export function Segments({ total, done }: SegmentsProps) {
  const count = Number.isFinite(total) ? Math.max(0, Math.floor(total)) : 0;
  const filled = Number.isFinite(done) ? Math.min(count, Math.max(0, Math.floor(done))) : 0;
  return (
    <View accessible accessibilityLabel={`${filled} van ${count} klaar`} style={styles.row}>
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={[styles.segment, { backgroundColor: i < filled ? colors.yellow : colors.track }]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', columnGap: 6 },
  segment: { flex: 1, height: 6, borderRadius: radius.bar },
});
