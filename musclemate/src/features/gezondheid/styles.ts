import { StyleSheet } from 'react-native';

import { colors, space } from '@/theme/tokens';

/** Gedeelde opmaak van de schermen bij Gezondheid. */
export const shared = StyleSheet.create({
  section: { paddingTop: space.lg },
  sectionTitle: { paddingBottom: space.sm },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  link: { minHeight: space.touch, justifyContent: 'center' },
  underline: { textDecorationLine: 'underline' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  form: { paddingTop: space.lg, rowGap: space.md },
  pair: { flexDirection: 'row', columnGap: space.md },
  half: { flex: 1, minWidth: 0 },
  error: { color: colors.yellow },
  alert: { color: colors.alert },
  note: { lineHeight: 20 },
  entry: { borderTopWidth: 1, borderTopColor: colors.line },
  entryRow: { minHeight: 56, flexDirection: 'row', alignItems: 'center', columnGap: space.md },
  entryText: { flex: 1, minWidth: 0 },
  detail: { paddingBottom: space.md, rowGap: space.sm, alignItems: 'flex-start' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.lg, alignItems: 'center' },
  chart: { paddingTop: space.md },
  axis: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4 },
});
