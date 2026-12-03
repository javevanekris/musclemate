import { StyleSheet, View } from 'react-native';

import { colors, plateColor } from '@/theme/tokens';

import { decimal } from './decimal';
import { Txt } from './Txt';

export type PlateChipProps = {
  kg: number;
};

// B-Instellingen gebruikt donkerdere tinten met witte tekst; die kleuren staan niet in de stijl.
// Daarom de schijfkleur zelf, met de tekstkleur die er het meeste contrast op geeft:
// licht op rood (25), donker op de rest.
function labelColor(kg: number): string {
  return plateColor(kg) === plateColor(25) ? colors.text : colors.dark;
}

/** Klein blokje in de kleur van een schijf met het gewicht erin ("25", "1,25"). */
export function PlateChip({ kg }: PlateChipProps) {
  return (
    <View
      accessible
      accessibilityLabel={`${decimal(kg)} kg`}
      style={[styles.chip, { backgroundColor: plateColor(kg) }]}
    >
      <Txt size={14} weight={600} style={{ color: labelColor(kg) }}>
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
