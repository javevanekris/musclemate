import { Link, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

export type TapProps = Omit<PressableProps, 'style'> & {
  /** Route om naar toe te gaan. Zonder href is het een gewone knop. */
  href?: string;
  style?: StyleProp<ViewStyle>;
};

/** Raakvlak voor de bouwstenen: een link als er een href is, anders een knop. Dimt licht tijdens het indrukken. */
export function Tap({ href, style, disabled, accessibilityRole, onPressIn, onPressOut, ...rest }: TapProps) {
  // Link asChild (Slot) eist een platte style: geen functie en geen lijst.
  const [pressed, setPressed] = useState(false);
  const pressable = (
    <Pressable
      {...rest}
      disabled={disabled}
      accessibilityRole={accessibilityRole ?? (href ? 'link' : 'button')}
      accessibilityState={{ disabled: !!disabled, ...rest.accessibilityState }}
      onPressIn={(e) => {
        setPressed(true);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        setPressed(false);
        onPressOut?.(e);
      }}
      style={StyleSheet.flatten([style, pressed && !disabled ? { opacity: 0.7 } : null])}
    />
  );
  if (!href || disabled) return pressable;
  return (
    <Link href={href as Href} asChild>
      {pressable}
    </Link>
  );
}
