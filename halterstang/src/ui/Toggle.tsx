import { StyleSheet } from 'react-native';

import { colors, space } from '@/theme/tokens';

import { Tap } from './Tap';
import { Txt } from './Txt';

export type ToggleProps = {
  label: string;
  selected: boolean;
  onPress: () => void;
  /** Voorleestekst als het label een afkorting is ("do" voor donderdag). */
  accessibilityLabel?: string;
};

/** Vlakke keuzeknop van 44 pt met hoekjes van 8, zoals weekdagen in B-SchemaDetail en spiergroepen in B-Oefeningen. */
export function Toggle({ label, selected, onPress, accessibilityLabel }: ToggleProps) {
  return (
    <Tap
      onPress={onPress}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected }}
      style={[styles.toggle, selected ? styles.selected : styles.idle]}
    >
      <Txt size={16} weight={selected ? 600 : 500} numberOfLines={1} style={selected ? styles.selectedLabel : null}>
        {label}
      </Txt>
    </Tap>
  );
}

const styles = StyleSheet.create({
  toggle: {
    minWidth: space.touch,
    height: space.touch,
    paddingHorizontal: space.sm,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  idle: { backgroundColor: colors.raised },
  selected: { backgroundColor: colors.text },
  selectedLabel: { color: colors.dark },
});
