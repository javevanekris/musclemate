import type { ReactNode } from 'react';
import { View } from 'react-native';

/**
 * Houder voor een grafiek. Toegankelijkheid hoort op een View: react-native-svg geeft zulke props
 * op web ongewijzigd door aan het svg-element, en React waarschuwt daarover.
 */
export function ChartFrame({ label, children }: { label?: string; children: ReactNode }) {
  if (!label) return <View>{children}</View>;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label}>
      {children}
    </View>
  );
}
