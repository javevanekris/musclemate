import { StyleSheet, View } from 'react-native';

import { plateChipColors } from '@/theme/tokens';

import { decimal } from './decimal';
import { Txt } from './Txt';

export type PlateChipProps = {
  kg: number;
};

/** Klein blokje in de kleur van een schijf met het gewicht erin ("25", "1,25"), zoals in B-Instellingen. */
export function PlateChip({ kg }: PlateChipProps) {
  const { bg, fg } = plateChipColors(kg);
  return (
    <View accessible accessibilityLabel={`${decimal(kg)} kg`} style={[styles.chip, { backgroundColor: bg }]}>
      <Txt size={14} weight={600} style={{ color: fg }}>
        {decimal(kg)}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    minWidth: 40,
    height: 28,
    paddingHorizontal: 6,
    borderRadius: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
