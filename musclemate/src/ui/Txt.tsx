import type { ReactNode } from 'react';
import { StyleSheet, Text, type StyleProp, type TextProps, type TextStyle } from 'react-native';

import { colors, fonts, type BodyWeight } from '@/theme/tokens';

export type TxtProps = Omit<TextProps, 'style' | 'children'> & {
  muted?: boolean;
  size?: number;
  weight?: BodyWeight;
  style?: StyleProp<TextStyle>;
  children: ReactNode;
};

/** Lopende tekst in Barlow. Standaard 17 pt, gewicht 400, kleur text. */
export function Txt({ muted = false, size = 17, weight = 400, style, children, ...rest }: TxtProps) {
  return (
    <Text
      {...rest}
      style={[
        styles.base,
        { fontFamily: fonts.body[weight], fontSize: size, color: muted ? colors.muted : colors.text },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  base: { fontVariant: ['tabular-nums'] },
});
