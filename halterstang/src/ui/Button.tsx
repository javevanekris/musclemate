import { StyleSheet } from 'react-native';

import { colors, radius, space } from '@/theme/tokens';

import { Cond } from './Cond';
import { Tap } from './Tap';
import { Txt } from './Txt';

export type ButtonProps = {
  title: string;
  href?: string;
  onPress?: () => void;
  /** primary: lichte vlakke knop. secondary: grijze knop. text: onderstreepte tekstlink. */
  variant?: 'primary' | 'secondary' | 'text';
  disabled?: boolean;
  /** Alleen voor de tekstvariant: waar de link in zijn rij of kolom staat. */
  align?: 'start' | 'center';
};

export function Button({ title, href, onPress, variant = 'primary', disabled = false, align = 'start' }: ButtonProps) {
  if (variant === 'text') {
    return (
      <Tap href={href} onPress={onPress} disabled={disabled} style={[styles.text, align === 'center' && styles.textCenter, disabled && styles.disabled]}>
        <Txt size={16} weight={500} style={styles.underline}>
          {title}
        </Txt>
      </Tap>
    );
  }

  const primary = variant === 'primary';
  return (
    <Tap
      href={href}
      onPress={onPress}
      disabled={disabled}
      style={[styles.block, primary ? styles.primary : styles.secondary, disabled && styles.disabled]}
    >
      <Cond
        size={primary ? 26 : 24}
        weight={primary ? 700 : 600}
        style={primary ? styles.primaryLabel : null}
        numberOfLines={1}
      >
        {title}
      </Cond>
    </Tap>
  );
}

const styles = StyleSheet.create({
  block: {
    minHeight: 56,
    paddingHorizontal: space.lg,
    borderRadius: radius.button,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: { backgroundColor: colors.text },
  secondary: { backgroundColor: colors.raised },
  primaryLabel: { color: colors.dark, letterSpacing: 0.3 },
  text: { minHeight: space.touch, alignSelf: 'flex-start', justifyContent: 'center' },
  textCenter: { alignSelf: 'center', paddingHorizontal: space.md },
  underline: { textDecorationLine: 'underline' },
  disabled: { opacity: 0.4 },
});
