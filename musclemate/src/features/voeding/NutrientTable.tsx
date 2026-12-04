import { StyleSheet, View } from 'react-native';

import type { Macros } from '@/domain/types';
import { space } from '@/theme/tokens';
import { Txt } from '@/ui';

import { nutrientRows, unknownNote } from './nutrients';

/**
 * Voedingswaarden van een gerecht of een portie: eiwit, koolhydraten en vet met hun deel van de calorieën, daaronder
 * suikers, verzadigd vet, vezels en zout voor zover bekend.
 */
export function NutrientTable({ macros }: { macros: Macros }) {
  const note = unknownNote(macros);
  return (
    <View style={styles.table}>
      {nutrientRows(macros).map((row) => (
        <View key={row.key} accessible accessibilityLabel={row.spoken} style={[styles.row, row.sub && styles.sub]}>
          <Txt muted={row.sub} size={row.sub ? 15 : 16} style={styles.label}>
            {row.label}
          </Txt>
          <Txt muted={row.sub} size={row.sub ? 15 : 16} weight={row.sub ? 400 : 500}>
            {row.value}
          </Txt>
          <Txt muted size={15} style={styles.share}>
            {row.share ?? ''}
          </Txt>
        </View>
      ))}
      {note ? (
        <Txt muted size={14} style={styles.note}>
          {note}
        </Txt>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  table: { alignSelf: 'stretch', rowGap: 2 },
  row: { minHeight: 26, flexDirection: 'row', alignItems: 'center' },
  sub: { paddingLeft: space.md },
  label: { flex: 1, minWidth: 0 },
  share: { width: 52, textAlign: 'right' },
  note: { paddingTop: space.xs },
});
