import { StyleSheet, View } from 'react-native';

import { colors, radius } from '@/theme/tokens';

export type ProgressBarProps = {
  /** 0..1; daarbuiten wordt afgekapt, NaN telt als 0. */
  value: number;
  color?: string;
  height?: number;
};

/** Gevulde balk op een donkere ondergrond, zoals de kcal-, slaap- en macrobalken. */
export function ProgressBar({ value, color = colors.yellow, height = 8 }: ProgressBarProps) {
  const fraction = Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
  const percent = Math.round(fraction * 100);
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: percent }}
      style={[styles.track, { height }]}
    >
      <View style={[styles.fill, { width: `${fraction * 100}%`, height, backgroundColor: color }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { backgroundColor: colors.line, borderRadius: radius.bar, overflow: 'hidden' },
  fill: { borderRadius: radius.bar },
});
