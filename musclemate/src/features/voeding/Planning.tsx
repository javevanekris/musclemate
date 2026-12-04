import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useNutrition, useSettings } from '@/data';
import { addDays, startOfWeek, toISODate, weekdayLongNl, weekdayNl } from '@/domain/dates';
import { nl } from '@/domain/format';
import { sumMacros } from '@/domain/nutrition';
import type { PlannedMeal } from '@/domain/types';
import { colors, space } from '@/theme/tokens';
import { BigNumber, Button, Chip, Cond, Header, Screen, Tap, Txt, useFreshNow } from '@/ui';

import { amountText, macroLine } from './food';
import { dateFromParam, dayLong, plannedOn } from './plan';

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const same = (a: Date, b: Date) => toISODate(a) === toISODate(b);

/**
 * B-Weekplanning: per dag wat je wilt eten, voor deze en volgende week. De gekozen dag staat in de route (`dag`),
 * zodat Eten inplannen na het toevoegen op dezelfde dag terugkomt.
 */
export function Planning() {
  const { dag } = useLocalSearchParams<{ dag?: string }>();
  const planned = useNutrition((s) => s.planned);
  const goal = useSettings((s) => s.settings.goalKcal);
  const now = useFreshNow();

  const selected = dateFromParam(dag) ?? now;
  const monday = startOfWeek(selected);
  const week = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const thisMonday = startOfWeek(now);
  const nextMonday = addDays(thisMonday, 7);
  const select = (d: Date) => router.setParams({ dag: toISODate(d) });

  return (
    <Screen tabBar scroll>
      <Header back={{ label: 'Voeding', href: '/voeding' }} />
      <View style={styles.title}>
        <Cond size={40} accessibilityRole="header">
          Weekplanning
        </Cond>
      </View>

      <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="Week">
        <Chip label="Deze week" selected={same(monday, thisMonday)} onPress={() => select(now)} />
        <Chip label="Volgende week" selected={same(monday, nextMonday)} onPress={() => select(nextMonday)} />
      </View>

      <View style={styles.week}>
        {week.map((d) => {
          const items = plannedOn(planned, toISODate(d));
          return (
            <StripDay
              key={toISODate(d)}
              date={d}
              kcal={items.length ? sumMacros(items).kcal : null}
              selected={same(d, selected)}
              onPress={() => select(d)}
            />
          );
        })}
      </View>

      {/* Per dag een eigen open item en kopieerkeuze: een andere dag begint weer dicht. */}
      <DayPlan key={toISODate(selected)} date={selected} week={week} items={plannedOn(planned, toISODate(selected))} goal={goal} />
    </Screen>
  );
}

function StripDay({ date, kcal, selected, onPress }: { date: Date; kcal: number | null; selected: boolean; onPress: () => void }) {
  return (
    <Tap
      onPress={onPress}
      accessibilityLabel={kcal === null ? dayLong(date) : `${dayLong(date)}, ${nl(kcal)} kcal gepland`}
      accessibilityState={{ selected }}
      style={styles.day}
    >
      <Txt size={13} muted={!selected} weight={selected ? 600 : 400}>
        {weekdayNl(date)}
      </Txt>
      <View style={[styles.block, selected && styles.blockSelected]}>
        <Cond size={22} weight={600}>
          {date.getDate()}
        </Cond>
      </View>
      <Txt size={12} muted={!selected} weight={selected ? 600 : 400} numberOfLines={1} style={styles.dayKcal}>
        {kcal === null ? '' : nl(kcal)}
      </Txt>
    </Tap>
  );
}

function DayPlan({ date, week, items, goal }: { date: Date; week: Date[]; items: PlannedMeal[]; goal: number }) {
  const removePlanned = useNutrition((s) => s.removePlanned);
  const copyPlannedDay = useNutrition((s) => s.copyPlannedDay);
  const [open, setOpen] = useState<string | null>(null);
  const [copying, setCopying] = useState(false);
  const [copied, setCopied] = useState<Date | null>(null);

  const iso = toISODate(date);
  const total = sumMacros(items);
  const left = goal - total.kcal;

  const copyTo = (to: Date) => {
    // De keuze gaat meteen dicht: een tweede tik op dezelfde dag kopieert niet nog een keer.
    setCopying(false);
    setCopied(to);
    copyPlannedDay(iso, toISODate(to));
  };

  return (
    <View style={styles.dayPlan}>
      <Txt size={17} weight={600} accessibilityRole="header" style={styles.dayTitle}>
        {cap(dayLong(date))}
      </Txt>
      <View style={styles.hero}>
        <BigNumber value={nl(total.kcal)} unit="kcal gepland" size={44} />
        <Txt muted size={15}>
          {left >= 0 ? `Doel ${nl(goal)}, nog ${nl(left)} in te plannen` : `${nl(-left)} boven je doel`}
        </Txt>
        {items.length ? (
          <Txt muted size={15}>
            {`Eiwit ${nl(Math.round(total.protein))} g, koolhydraten ${nl(Math.round(total.carbs))} g, vet ${nl(Math.round(total.fat))} g`}
          </Txt>
        ) : null}
      </View>

      {items.length === 0 ? (
        <Txt muted style={styles.empty}>
          Nog niets gepland
        </Txt>
      ) : (
        <View style={styles.list}>
          {items.map((p) => (
            <Item
              key={p.id}
              item={p}
              open={open === p.id}
              onToggle={() => setOpen(open === p.id ? null : p.id)}
              onRemove={() => {
                setOpen(null);
                removePlanned(p.id);
              }}
            />
          ))}
          <Button
            title="Kopieer naar"
            variant="text"
            onPress={() => {
              setCopying((c) => !c);
              setCopied(null);
            }}
          />
          {copying ? (
            <View style={styles.copyChips}>
              {week
                .filter((d) => !same(d, date))
                .map((d) => (
                  <Chip key={toISODate(d)} label={cap(weekdayLongNl(d))} onPress={() => copyTo(d)} />
                ))}
            </View>
          ) : null}
          {copied ? (
            <Txt muted size={14} accessibilityRole="alert">
              {`Gekopieerd naar ${dayLong(copied)}`}
            </Txt>
          ) : null}
        </View>
      )}

      <View style={styles.spacer} />
      <Button title="Eten inplannen" href={`/voeding/toevoegen?plan=${iso}`} />
    </View>
  );
}

function Item({ item, open, onToggle, onRemove }: { item: PlannedMeal; open: boolean; onToggle: () => void; onRemove: () => void }) {
  const detail = `${amountText(item.grams, item.unit)}, ${macroLine(item)}`;
  return (
    <View style={styles.item}>
      <Tap
        onPress={onToggle}
        accessibilityLabel={`${item.name}, ${detail}`}
        accessibilityState={{ expanded: open }}
        style={styles.itemRow}
      >
        <Txt numberOfLines={1}>{item.name}</Txt>
        <Txt muted size={14} numberOfLines={1}>
          {detail}
        </Txt>
      </Tap>
      {open ? (
        <View style={styles.detail}>
          <Button title="Verwijderen" variant="text" onPress={onRemove} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  title: { paddingTop: space.xs },
  chips: { paddingTop: space.md, flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  week: { paddingTop: 14, flexDirection: 'row', columnGap: 6 },
  day: { flex: 1, minWidth: 0, alignItems: 'center', rowGap: 5 },
  block: {
    alignSelf: 'stretch',
    height: 40,
    borderRadius: 6,
    backgroundColor: colors.raised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  blockSelected: { borderWidth: 3, borderColor: colors.yellow },
  dayKcal: { height: 16 },
  dayPlan: { flexGrow: 1 },
  dayTitle: { paddingTop: space.lg },
  hero: { paddingTop: space.xs, rowGap: 4 },
  empty: { paddingVertical: space.md },
  list: { paddingTop: 14 },
  item: { borderTopWidth: 1, borderTopColor: colors.line },
  itemRow: { minHeight: 58, justifyContent: 'center' },
  detail: { paddingBottom: space.sm, alignItems: 'flex-start' },
  copyChips: { paddingBottom: space.sm, flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  spacer: { flex: 1, minHeight: space.lg },
});
