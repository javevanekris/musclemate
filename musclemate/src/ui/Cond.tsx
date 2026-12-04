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
function boxHeightFor(size: number): number {
  if (size >= 80) return Math.round(size * 0.85);
  if (size >= 40) return Math.round(size * 0.93);
  return Math.round(size * 1.15);
}

/** De regelhoogte van Barlow Condensed zelf: 1000 omhoog en 200 omlaag per 1000 (hhea). */
const NATURAL_LINE = 1.2;

/**
 * Regelhoogte en marges voor een tekstgrootte. iOS zet tekst onderin de regel en tekent niets buiten het tekstvak: met
 * een regelhoogte onder die van het lettertype viel de bovenkant van grote cijfers weg (120 op 102 sneed 6 px af).
 * Strakke tekst krijgt daarom de volle regelhoogte en trekt de extra ruimte met negatieve marges terug. Het vak in
 * de opmaak blijft even hoog en de letters staan op web en iOS op dezelfde plek.
 */
function metricsFor(size: number): { lineHeight: number; pull: number } {
  const box = boxHeightFor(size);
  const natural = Math.round(size * NATURAL_LINE);
  return box >= natural || size < 40 ? { lineHeight: box, pull: 0 } : { lineHeight: natural, pull: (box - natural) / 2 };
}

const marginOf = (style: TextStyle, side: 'marginTop' | 'marginBottom'): number => {
  const value = style[side] ?? style.marginVertical ?? style.margin;
  return typeof value === 'number' ? value : 0;
};

function letterSpacingFor(size: number): number {
  if (size >= 160) return -3;
  if (size >= 100) return -1;
  if (size >= 56) return -0.5;
  return 0;
}

/** Barlow Condensed voor grote cijfers, koppen en knoppen. Standaard gewicht 700. */
export function Cond({ size, weight = 700, style, children, ...rest }: CondProps) {
  const { lineHeight, pull } = metricsFor(size);
  const own = (StyleSheet.flatten(style) ?? {}) as TextStyle;
  return (
    <Text
      {...rest}
      style={[
        styles.base,
        {
          fontFamily: fonts.cond[weight],
          fontSize: size,
          lineHeight,
          letterSpacing: letterSpacingFor(size),
        },
        style,
        pull ? { marginTop: marginOf(own, 'marginTop') + pull, marginBottom: marginOf(own, 'marginBottom') + pull } : null,
      ]}
    >
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  base: { color: colors.text, fontVariant: ['tabular-nums'] },
});
