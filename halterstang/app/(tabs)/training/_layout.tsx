import { Stack } from 'expo-router';

import { colors } from '@/theme/tokens';

// Stack binnen de tab: vervolgschermen houden de menubalk en de tab blijft actief.
// anchor: het overzicht ligt altijd onder een vervolgscherm, ook bij openen via een link.
export const unstable_settings = { anchor: 'index' };

export default function TabStackLayout() {
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />;
}
