import { StyleSheet } from 'react-native';

import { colors, radius, space } from '@/theme/tokens';

import { Tap } from './Tap';
import { Txt } from './Txt';

export type ChipProps = {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  href?: string;
};

/** Ronde keuzeknop ("4 weken", "Recent"). Gekozen: licht vlak met donkere tekst. */
export function Chip({ label, selected = false, onPress, href }: ChipProps) {
  return (
    <Tap
      href={href}
      onPress={onPress}
      accessibilityState={{ selected }}
      style={[styles.chip, selected ? styles.selected : styles.idle]}
    >
      <Txt size={16} weight={selected ? 600 : 500} style={selected ? styles.selectedLabel : null}>
        {label}
      </Txt>
    </Tap>
  );
}

const styles = StyleSheet.create({
  chip: {
    height: space.touch,
    paddingHorizontal: space.lg,
    borderRadius: radius.chip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  idle: { backgroundColor: colors.raised },
  selected: { backgroundColor: colors.text },
  selectedLabel: { color: colors.dark },
});
