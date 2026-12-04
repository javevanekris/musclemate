import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useNutrition, useSettings } from '@/data';
import { monthNl, timeHM, toISODate, weekdayLongNl } from '@/domain/dates';
import { nl } from '@/domain/format';
import { sumMacros } from '@/domain/nutrition';
import type { MealEntry } from '@/domain/types';
import { colors, radius, space } from '@/theme/tokens';
import { BigNumber, Button, Cond, EmptyState, ProgressBar, Screen, Tap, Txt, useFreshNow } from '@/ui';

import { entriesOn } from './day';
import { amountText } from './food';
import { NutrientTable } from './NutrientTable';
import { plannedOn } from './plan';
import { SupplementChecklist } from './SupplementChecklist';

const COUNT = ['Nul', 'Een', 'Twee', 'Drie', 'Vier', 'Vijf', 'Zes', 'Zeven', 'Acht', 'Negen', 'Tien'];

function barLabel(count: number, share: number): string {
  if (count === 0) return 'Nog geen eetmomenten vandaag';
  if (count === 1) return `Eén eetmoment vult ${share} procent van het dagdoel`;
  return `${COUNT[count] ?? count} eetmomenten vullen samen ${share} procent van het dagdoel`;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** B-Voeding: wat er vandaag nog over is van het kcal-doel, de macro's en de maaltijden van vandaag. */
export function Dag() {
  const all = useNutrition((s) => s.entries);
  const removeEntry = useNutrition((s) => s.removeEntry);
  const planned = useNutrition((s) => s.planned);
  const eatPlanned = useNutrition((s) => s.eatPlanned);
  const settings = useSettings((s) => s.settings);
  const [open, setOpen] = useState<string | null>(null);

  const now = useFreshNow();
  const today = toISODate(now);
  const entries = entriesOn(all, today);
  const plannedToday = plannedOn(planned, today);
  const total = sumMacros(entries);
  const goal = settings.goalKcal;
  const left = goal - total.kcal;
  const share = goal > 0 ? Math.round((total.kcal / goal) * 100) : 0;

  return (
    <Screen tabBar scroll>
      <View style={styles.top}>
        <Txt muted size={16} weight={500}>
          {`${cap(weekdayLongNl(now))} ${now.getDate()} ${monthNl(now)}`}
        </Txt>
        <View style={styles.links}>
          <Tap href="/voeding/week" style={styles.weekLink}>
            <Txt size={16} weight={500} style={styles.underline}>
              Week
            </Txt>
          </Tap>
          <Tap href="/voeding/planning" style={styles.weekLink}>
            <Txt size={16} weight={500} style={styles.underline}>
              Planning
            </Txt>
          </Tap>
        </View>
      </View>

      <View style={styles.hero}>
        <BigNumber value={nl(Math.abs(left))} unit={left >= 0 ? 'kcal over' : 'kcal te veel'} size={nl(Math.abs(left)).length > 3 ? 92 : 120} />
        <Txt muted size={16}>
          {`${nl(total.kcal)} gegeten van ${nl(goal)}`}
        </Txt>
      </View>

      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={barLabel(entries.length, share)}
        style={styles.bar}
      >
        {entries.map((e) => (
          <View key={e.id} style={[styles.block, { flexGrow: Math.max(e.kcal, 0) }]} />
        ))}
        <View style={[styles.rest, { flexGrow: Math.max(goal - total.kcal, 0) }]} />
      </View>

      <View style={styles.macros}>
        <Macro label="Eiwit" value={total.protein} goal={settings.goalProteinG} />
        <Macro label="Koolhydraten" value={total.carbs} goal={settings.goalCarbsG} />
        <Macro label="Vet" value={total.fat} goal={settings.goalFatG} />
      </View>
      <Tap href="/voeding/doelen" style={styles.goalsLink}>
        <Txt muted size={14} style={styles.underline}>
          Doelen aanpassen
        </Txt>
      </Tap>

      {plannedToday.length ? (
        <View style={styles.planned}>
          <Txt muted size={15} weight={500} accessibilityRole="header">
            Gepland vandaag
          </Txt>
          {plannedToday.map((p) => (
            <View key={p.id} style={styles.plannedRow}>
              <View style={styles.plannedText}>
                <Txt numberOfLines={1}>{p.name}</Txt>
                <Txt muted size={14} numberOfLines={1}>
                  {`${amountText(p.grams, p.unit)}, ${nl(p.kcal)} kcal`}
                </Txt>
              </View>
              {/* De tijd is die van de tik, niet die van het tekenen van het scherm. */}
              <Tap onPress={() => eatPlanned(p.id, new Date())} accessibilityLabel={`${p.name} gegeten`} style={styles.eaten}>
                <Txt size={16} weight={500}>
                  Gegeten
                </Txt>
              </Tap>
            </View>
          ))}
        </View>
      ) : null}

      {entries.length === 0 ? (
        <EmptyState title="Nog niets gegeten vandaag" hint="Voeg je eerste maaltijd toe met Eten toevoegen. Zoek een product, scan een barcode of voer het zelf in." />
      ) : (
        <View style={styles.list}>
          {entries.map((e) => (
            <Entry
              key={e.id}
              entry={e}
              open={open === e.id}
              onToggle={() => setOpen(open === e.id ? null : e.id)}
              onRemove={() => {
                setOpen(null);
                removeEntry(e.id);
              }}
            />
          ))}
        </View>
      )}

      <SupplementChecklist date={today} />

      <View style={styles.spacer} />
      <Button title="Eten toevoegen" href="/voeding/toevoegen" />
    </Screen>
  );
}

function Macro({ label, value, goal }: { label: string; value: number; goal: number }) {
  const shown = Math.round(value);
  return (
    <View style={styles.macro}>
      <Txt muted size={14}>
        {label}
      </Txt>
      <View style={styles.macroValue}>
        <Cond size={28} weight={600}>
          {nl(shown)}
        </Cond>
        <Txt muted size={14}>{` / ${nl(goal)} g`}</Txt>
      </View>
      <ProgressBar value={goal > 0 ? value / goal : 0} height={6} />
    </View>
  );
}

function Entry({ entry, open, onToggle, onRemove }: { entry: MealEntry; open: boolean; onToggle: () => void; onRemove: () => void }) {
  return (
    <View style={styles.entry}>
      <Tap
        onPress={onToggle}
        accessibilityLabel={`${entry.name}, ${nl(entry.kcal)} kcal`}
        accessibilityState={{ expanded: open }}
        style={styles.entryRow}
      >
        <Txt muted size={15} style={styles.time}>
          {entry.time}
        </Txt>
        <Txt numberOfLines={1} style={styles.name}>
          {entry.name}
        </Txt>
        <Cond size={22} weight={600}>
          {nl(entry.kcal)}
        </Cond>
      </Tap>
      {open ? (
        <View style={styles.detail}>
          <Txt muted size={14}>{amountText(entry.grams, entry.unit)}</Txt>
          <NutrientTable macros={entry} />
          <Button title="Verwijderen" variant="text" onPress={onRemove} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: space.sm },
  links: { flexDirection: 'row', columnGap: 14 },
  weekLink: { height: space.touch, justifyContent: 'center' },
  underline: { textDecorationLine: 'underline' },
  hero: { paddingTop: 6, rowGap: 4 },
  bar: { marginTop: 14, height: 14, flexDirection: 'row', columnGap: 3 },
  block: { flexBasis: 0, minWidth: 2, backgroundColor: colors.text, borderRadius: 2 },
  rest: { flexBasis: 0, backgroundColor: colors.line, borderRadius: 2 },
  macros: { paddingTop: space.lg, flexDirection: 'row', columnGap: space.md },
  macro: { flex: 1, minWidth: 0, rowGap: 4 },
  macroValue: { flexDirection: 'row', alignItems: 'baseline' },
  goalsLink: { height: space.touch, alignSelf: 'flex-start', justifyContent: 'center' },
  planned: { paddingTop: space.sm },
  plannedRow: { minHeight: 56, borderTopWidth: 1, borderTopColor: colors.line, flexDirection: 'row', alignItems: 'center', columnGap: space.md },
  plannedText: { flex: 1, minWidth: 0 },
  eaten: { height: space.touch, paddingHorizontal: space.md, borderRadius: radius.chip, backgroundColor: colors.raised, justifyContent: 'center' },
  list: { paddingTop: 14 },
  entry: { borderTopWidth: 1, borderTopColor: colors.line },
  entryRow: { minHeight: 50, flexDirection: 'row', alignItems: 'center' },
  time: { width: 56 },
  name: { flex: 1, minWidth: 0 },
  detail: { paddingBottom: space.sm, alignItems: 'flex-start', rowGap: space.xs },
  spacer: { flex: 1, minHeight: space.lg },
});
