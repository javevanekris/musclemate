import { Stack } from 'expo-router';

import { colors } from '@/theme/tokens';

/** Stack binnen een tab: vervolgschermen houden de menubalk en de tab blijft actief. */
export function TabStack() {
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />;
}
