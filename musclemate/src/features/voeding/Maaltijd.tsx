import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { newId, useNutrition } from '@/data';
import { nl } from '@/domain/format';
import type { MealEntry, MealGroup, Macros } from '@/domain/types';
import { space } from '@/theme/tokens';
import { Button, Cond, Tap, Txt } from '@/ui';

import { dishFromEntries } from './meals';
import { NaamVraag } from './NaamVraag';
import { Regel, rowStyles } from './Regel';

type Props = { group: MealGroup; entries: MealEntry[]; time: string; total: Macros };

/** Een benoemde maaltijd op de daglijst: één rij, uit te klappen tot de ingrediënten. */
export function Maaltijd({ group, entries, time, total }: Props) {
  const removeEntry = useNutrition((s) => s.removeEntry);
  const renameGroup = useNutrition((s) => s.renameGroup);
  const saveDish = useNutrition((s) => s.saveDish);
  const foods = useNutrition((s) => s.foods);
  const ungroup = useNutrition((s) => s.ungroup);
  const removeGroup = useNutrition((s) => s.removeGroup);
  const [open, setOpen] = useState(false);
  const [openEntry, setOpenEntry] = useState<string | null>(null);
  const [mode, setMode] = useState<'knoppen' | 'naam' | 'bewaar' | 'verwijder'>('knoppen');
  const [saved, setSaved] = useState(false);
  const count = entries.length;

  return (
    <View style={rowStyles.entry}>
      <Tap
        onPress={() => {
          // Dichtklappen zet de maaltijd terug in zijn rusttoestand.
          if (open) {
            setOpenEntry(null);
            setMode('knoppen');
            setSaved(false);
          }
          setOpen(!open);
        }}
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
        <Txt muted style={styles.arrow} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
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
            <NaamVraag
              initial={group.name}
              label="Naam van de maaltijd"
              onSave={(name) => {
                renameGroup(group.id, name);
                setMode('knoppen');
              }}
              onCancel={() => setMode('knoppen')}
            />
          ) : mode === 'bewaar' ? (
            <NaamVraag
              initial={group.name}
              checkDish
              onSave={(name, existing) => {
                saveDish(dishFromEntries(name, entries, foods, newId, existing));
                setSaved(true);
                setMode('knoppen');
              }}
              onCancel={() => setMode('knoppen')}
            />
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
            <View style={styles.panel}>
              <View style={styles.actions}>
                <Button
                  title="Bewaar als gerecht"
                  variant="text"
                  onPress={() => {
                    setSaved(false);
                    setMode('bewaar');
                  }}
                />
                <Button title="Naam wijzigen" variant="text" onPress={() => setMode('naam')} />
                <Button title="Groep opheffen" variant="text" onPress={() => ungroup(group.id)} />
                <Button title="Verwijderen" variant="text" onPress={() => setMode('verwijder')} />
              </View>
              {saved ? (
                <Txt muted size={15}>
                  Bewaard bij Eigen gerechten
                </Txt>
              ) : null}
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

});
