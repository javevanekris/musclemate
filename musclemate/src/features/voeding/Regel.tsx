import { StyleSheet, View } from 'react-native';

import { nl } from '@/domain/format';
import type { MealEntry } from '@/domain/types';
import { colors, space } from '@/theme/tokens';
import { Button, Cond, Tap, Txt } from '@/ui';

import { amountText } from './food';
import { NutrientTable } from './NutrientTable';

/** Eén regel van de daglijst. Met `indent` staat hij in een uitgeklapte maaltijd. */
export function Regel({
  entry, open, onToggle, onRemove, indent, select,
}: {
  entry: MealEntry; open: boolean; onToggle: () => void; onRemove: () => void; indent?: boolean;
  /** In de kiesmodus: de rij is een vinkvak in plaats van uit te klappen. */
  select?: { checked: boolean; onToggle: () => void; disabled?: boolean };
}) {
  return (
    <View style={[rowStyles.entry, indent && styles.indent]}>
      <Tap
        onPress={select ? select.onToggle : onToggle}
        disabled={select?.disabled}
        accessibilityLabel={`${entry.name}, ${nl(entry.kcal)} kcal`}
        accessibilityRole={select ? 'checkbox' : undefined}
        accessibilityState={select ? { checked: select.checked } : { expanded: open }}
        style={rowStyles.entryRow}
      >
        {select ? <View style={[styles.box, select.checked && styles.boxOn]} /> : null}
        <Txt muted size={15} style={rowStyles.time}>
          {entry.time}
        </Txt>
        <Txt numberOfLines={1} style={rowStyles.name}>
          {entry.name}
        </Txt>
        <Cond size={22} weight={600}>
          {nl(entry.kcal)}
        </Cond>
      </Tap>
      {open && !select ? (
        <View style={rowStyles.detail}>
          <Txt muted size={14}>{amountText(entry.grams, entry.unit)}</Txt>
          <NutrientTable macros={entry} />
          <Button title="Verwijderen" variant="text" onPress={onRemove} />
        </View>
      ) : null}
    </View>
  );
}

/** De rijstijl die Regel en Maaltijd delen. */
export const rowStyles = StyleSheet.create({
  entry: { borderTopWidth: 1, borderTopColor: colors.line },
  entryRow: { minHeight: 50, flexDirection: 'row', alignItems: 'center' },
  time: { width: 56 },
  name: { flex: 1, minWidth: 0 },
  detail: { paddingBottom: space.sm, alignItems: 'flex-start', rowGap: space.xs },
});

const styles = StyleSheet.create({
  indent: { marginLeft: space.lg },
  box: { width: 22, height: 22, marginRight: space.md, borderWidth: 2, borderColor: colors.text, borderRadius: 4 },
  boxOn: { backgroundColor: colors.text },
});
