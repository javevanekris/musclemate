import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { useNutrition } from '@/data';
import { nl } from '@/domain/format';
import type { MealEntry, MealGroup, Macros } from '@/domain/types';
import { colors, space } from '@/theme/tokens';
import { Button, Cond, Tap, Txt } from '@/ui';

import { Regel, rowStyles } from './Regel';

type Props = { group: MealGroup; entries: MealEntry[]; time: string; total: Macros };

/** Een benoemde maaltijd op de daglijst: één rij, uit te klappen tot de ingrediënten. */
export function Maaltijd({ group, entries, time, total }: Props) {
  const removeEntry = useNutrition((s) => s.removeEntry);
  const renameGroup = useNutrition((s) => s.renameGroup);
  const ungroup = useNutrition((s) => s.ungroup);
  const removeGroup = useNutrition((s) => s.removeGroup);
  const [open, setOpen] = useState(false);
  const [openEntry, setOpenEntry] = useState<string | null>(null);
  const [mode, setMode] = useState<'knoppen' | 'naam' | 'verwijder'>('knoppen');
  const [name, setName] = useState(group.name);
  const count = entries.length;

  return (
    <View style={rowStyles.entry}>
      <Tap
        onPress={() => setOpen(!open)}
        accessibilityLabel={`${group.name}, ${count} ingrediënten, ${nl(total.kcal)} kcal`}
        accessibilityState={{ expanded: open }}
        style={rowStyles.entryRow}
      >
        <Txt muted size={15} style={rowStyles.time}>
          {time}
        </Txt>
        <Txt numberOfLines={1} style={rowStyles.name}>
          {group.name}
        </Txt>
        <Cond size={22} weight={600}>
          {nl(total.kcal)}
        </Cond>
        <Txt muted style={styles.arrow}>
          {open ? '⌄' : '›'}
        </Txt>
      </Tap>
      {open ? (
        <View>
          {entries.map((e) => (
            <Regel
              key={e.id}
              entry={e}
              indent
              open={openEntry === e.id}
              onToggle={() => setOpenEntry(openEntry === e.id ? null : e.id)}
              onRemove={() => {
                setOpenEntry(null);
                removeEntry(e.id);
              }}
            />
          ))}
          {mode === 'naam' ? (
            <View style={styles.panel}>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="Naam maaltijd"
                placeholderTextColor={colors.muted}
                accessibilityLabel="Naam van de maaltijd"
                style={styles.nameInput}
              />
              <View style={styles.actions}>
                <Button
                  title="Opslaan"
                  variant="text"
                  disabled={name.trim() === ''}
                  onPress={() => {
                    renameGroup(group.id, name.trim());
                    setMode('knoppen');
                  }}
                />
                <Button title="Annuleren" variant="text" onPress={() => setMode('knoppen')} />
              </View>
            </View>
          ) : mode === 'verwijder' ? (
            <View style={styles.panel}>
              <Txt muted size={15}>
                {`${group.name} en ${count} ingrediënten verwijderen?`}
              </Txt>
              <View style={styles.actions}>
                <Button title="Ja, verwijder" variant="text" onPress={() => removeGroup(group.id)} />
                <Button title="Annuleren" variant="text" onPress={() => setMode('knoppen')} />
              </View>
            </View>
          ) : (
            <View style={styles.actions}>
              <Button
                title="Naam wijzigen"
                variant="text"
                onPress={() => {
                  setName(group.name);
                  setMode('naam');
                }}
              />
              <Button title="Groep opheffen" variant="text" onPress={() => ungroup(group.id)} />
              <Button title="Verwijderen" variant="text" onPress={() => setMode('verwijder')} />
            </View>
          )}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  arrow: { width: 24, textAlign: 'right' },
  panel: { paddingBottom: space.sm, rowGap: space.xs },
  actions: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.lg, alignItems: 'center' },
  nameInput: { minHeight: space.touch, padding: 0, color: colors.text, fontSize: 20 },
});
