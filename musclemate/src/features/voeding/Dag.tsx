import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { newId, useNutrition, useSettings } from '@/data';
import { monthNl, timeHM, toISODate, weekdayLongNl } from '@/domain/dates';
import { nl } from '@/domain/format';
import { sumMacros } from '@/domain/nutrition';
import type { Dish } from '@/domain/types';
import { colors, radius, space } from '@/theme/tokens';
import { BigNumber, Button, Cond, EmptyState, ProgressBar, Screen, Tap, Txt, useFreshNow } from '@/ui';

import { entriesOn } from './day';
import { amountText, dishEntryAt } from './food';
import { Maaltijd } from './Maaltijd';
import { dayItems, dishFromEntries } from './meals';
import { NaamVraag } from './NaamVraag';
import { plannedOn } from './plan';
import { Regel } from './Regel';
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
  const groups = useNutrition((s) => s.groups);
  const planned = useNutrition((s) => s.planned);
  const eatPlanned = useNutrition((s) => s.eatPlanned);
  const foods = useNutrition((s) => s.foods);
  const groupEntries = useNutrition((s) => s.groupEntries);
  const convertToDish = useNutrition((s) => s.convertToDish);
  const settings = useSettings((s) => s.settings);
  const [open, setOpen] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [naamFor, setNaamFor] = useState<'maaltijd' | 'gerecht' | null>(null);

  const now = useFreshNow();
  const today = toISODate(now);
  const entries = entriesOn(all, today);
  const items = dayItems(all, groups, today);
  const loose = items.flatMap((it) => (it.kind === 'entry' ? [it.entry] : []));
  const chosen = loose.filter((e) => picked.includes(e.id));
  const stopPicking = () => {
    setPicking(false);
    setPicked([]);
    setNaamFor(null);
  };
  const toggle = (id: string) => {
    const ids = chosen.map((e) => e.id);
    setPicked(ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]);
  };
  // Er blijven minstens twee regels over: anders is er niets meer om te groeperen.
  useEffect(() => {
    if (picking && loose.length < 2) stopPicking();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [picking, loose.length]);
  const makeMeal = (name: string) => {
    if (chosen.length < 2) return;
    groupEntries(chosen.map((e) => e.id), name);
    stopPicking();
  };
  const makeDish = (name: string, existing?: Dish) => {
    if (chosen.length < 2) return;
    const dish = dishFromEntries(name, chosen, foods, newId, existing);
    const first = chosen.reduce((min, e) => (e.time < min ? e.time : min), chosen[0].time);
    convertToDish(chosen.map((e) => e.id), dish, dishEntryAt(dish, today, first));
    stopPicking();
  };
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
        accessibilityLabel={barLabel(items.length, share)}
        style={styles.bar}
      >
        {items.map((it) =>
          it.kind === 'group' ? (
            <View key={it.group.id} style={[styles.block, { flexGrow: Math.max(it.total.kcal, 0) }]} />
          ) : (
            <View key={it.entry.id} style={[styles.block, { flexGrow: Math.max(it.entry.kcal, 0) }]} />
          ),
        )}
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

      {items.length === 0 ? (
        <EmptyState title="Nog niets gegeten vandaag" hint="Voeg je eerste maaltijd toe met Eten toevoegen. Zoek een product, scan een barcode of voer het zelf in." />
      ) : (
        <View style={styles.list}>
          {loose.length >= 2 && !picking ? (
            <View style={styles.selectRow}>
              <Button title="Selecteren" variant="text" onPress={() => setPicking(true)} />
            </View>
          ) : null}
          {items.map((it) =>
            it.kind === 'group' ? (
              <Maaltijd key={it.group.id} group={it.group} entries={it.entries} time={it.time} total={it.total} />
            ) : (
              <Regel
                key={it.entry.id}
                entry={it.entry}
                open={open === it.entry.id}
                select={picking ? { checked: picked.includes(it.entry.id), onToggle: () => toggle(it.entry.id), disabled: naamFor !== null } : undefined}
                onToggle={() => setOpen(open === it.entry.id ? null : it.entry.id)}
                onRemove={() => {
                  setOpen(null);
                  removeEntry(it.entry.id);
                }}
              />
            ),
          )}
        </View>
      )}

      <SupplementChecklist date={today} />

      <View style={styles.spacer} />
      {picking ? (
        naamFor ? (
          <NaamVraag
            checkDish={naamFor === 'gerecht'}
            onSave={naamFor === 'gerecht' ? makeDish : makeMeal}
            onCancel={() => setNaamFor(null)}
          />
        ) : (
          <View style={styles.pickBar}>
            <Txt muted size={15}>
              {`${chosen.length} gekozen`}
            </Txt>
            <Button title="Maaltijd maken" disabled={chosen.length < 2} onPress={() => setNaamFor('maaltijd')} />
            <Button title="Gerecht maken" variant="secondary" disabled={chosen.length < 2} onPress={() => setNaamFor('gerecht')} />
            <Button title="Annuleren" variant="text" onPress={stopPicking} />
          </View>
        )
      ) : (
        <Button title="Eten toevoegen" href="/voeding/toevoegen" />
      )}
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
  selectRow: { alignItems: 'flex-end' },
  pickBar: { rowGap: space.sm },
  spacer: { flex: 1, minHeight: space.lg },
});
