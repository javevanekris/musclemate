import { StyleSheet, View } from 'react-native';

import { colors, space } from '@/theme/tokens';

import { Tap } from './Tap';
import { Txt } from './Txt';

export type RowProps = {
  label: string;
  value?: string;
  href?: string;
  onPress?: () => void;
  /**
   * Standaard (instellingen): label in tekstkleur, waarde gedempt ("Stang  20 kg").
   * muted (overzichten): label gedempt, waarde in tekstkleur ("Tempo  0,3 kg per week").
   */
  muted?: boolean;
};

/** Regel met een lijn erboven, label links en waarde rechts. Met href of onPress is de hele regel aantikbaar. */
export function Row({ label, value, href, onPress, muted = false }: RowProps) {
  const pressable = !!href || !!onPress;
  const content = (
    <>
      <Txt muted={muted} style={[styles.label, pressable && styles.link]}>
        {label}
      </Txt>
      {value !== undefined ? (
        <Txt muted={!muted} style={styles.value}>
          {value}
        </Txt>
      ) : null}
    </>
  );

  if (pressable) {
    return (
      <Tap href={href} onPress={onPress} style={styles.row}>
        {content}
      </Tap>
    );
  }
  return <View style={styles.row}>{content}</View>;
}

const styles = StyleSheet.create({
  row: {
    minHeight: space.touch,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: space.md,
  },
  label: { flexShrink: 1 },
  link: { textDecorationLine: 'underline' },
  value: { flexShrink: 1, textAlign: 'right' },
});
