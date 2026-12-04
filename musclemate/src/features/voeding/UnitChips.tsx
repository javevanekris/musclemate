import { StyleSheet, View } from 'react-native';

import type { AmountUnit } from '@/domain/types';
import { space } from '@/theme/tokens';
import { Chip } from '@/ui';

/** Keuze tussen gram en milliliter voor een hoeveelheid eten of drinken. */
export function UnitChips({ unit, onChange }: { unit: AmountUnit; onChange: (unit: AmountUnit) => void }) {
  return (
    <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel="Eenheid">
      <Chip label="gram" selected={unit === 'g'} onPress={() => onChange('g')} />
      <Chip label="ml" selected={unit === 'ml'} onPress={() => onChange('ml')} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.sm },
});
