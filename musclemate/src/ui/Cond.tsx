import type { ReactNode } from 'react';
import { StyleSheet, Text, type StyleProp, type TextProps, type TextStyle } from 'react-native';

import { colors, fonts, type CondWeight } from '@/theme/tokens';

export type CondProps = Omit<TextProps, 'style' | 'children'> & {
  size: number;
  weight?: CondWeight;
  style?: StyleProp<TextStyle>;
  children: ReactNode;
};

// Grote cijfers staan in de ontwerpen strak op elkaar (120 op 100, 84 op 76); kleine tekst krijgt lucht.
function lineHeightFor(size: number): number {
  if (size >= 80) return Math.round(size * 0.85);
  if (size >= 40) return Math.round(size * 0.93);
  return Math.round(size * 1.15);
}

function letterSpacingFor(size: number): number {
  if (size >= 160) return -3;
  if (size >= 100) return -1;
  if (size >= 56) return -0.5;
  return 0;
}

/** Barlow Condensed voor grote cijfers, koppen en knoppen. Standaard gewicht 700. */
export function Cond({ size, weight = 700, style, children, ...rest }: CondProps) {
  return (
    <Text
      {...rest}
      style={[
        styles.base,
        {
          fontFamily: fonts.cond[weight],
          fontSize: size,
          lineHeight: lineHeightFor(size),
          letterSpacing: letterSpacingFor(size),
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  base: { color: colors.text, fontVariant: ['tabular-nums'] },
});
