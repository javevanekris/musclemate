import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useNutrition } from '@/data';
import { toISODate, weekdayLongNl } from '@/domain/dates';
import { dishTotals, macrosFor } from '@/domain/nutrition';
import type { AmountUnit, Dish, Food } from '@/domain/types';
import { artifactText } from '@/platform/target';
import { colors, fonts, radius, space } from '@/theme/tokens';
import { Button, Chip, EmptyState, Header, Screen, Tap, Txt, useOnce } from '@/ui';

import {
  amountText, dishEntry, dishGrams, foodEntry, g1, macroLine, matches, plannedDish, plannedFood, recentFoods, usualGrams, withUnit,
} from './food';
import { FoodRow } from './FoodRow';
import { KeyboardView } from './KeyboardView';
import { ManualFoodForm } from './ManualFoodForm';
import { dateFromParam } from './plan';
import { PortionControl } from './PortionControl';
import { useOffSearch } from './useOffSearch';

type Tab = 'recent' | 'favorieten' | 'gerechten';
type Pick = { kind: 'food'; food: Food; grams: number } | { kind: 'dish'; dish: Dish };

const pickKey = (p: Pick) => (p.kind === 'food' ? `food:${p.food.id}` : `dish:${p.dish.id}`);

/**
 * B-Eten: zoeken, recent, favorieten en eigen gerechten; kies er een, stel de portie in en voeg toe aan vandaag.
 * Met een geldige datum in `plan` komt het niet in het logboek maar in de weekplanning van die dag.
 */
export function Toevoegen() {
  const { plan } = useLocalSearchParams<{ plan?: string }>();
  const planDate = dateFromParam(plan);
  const planIso = planDate ? toISODate(planDate) : null;
  // Na inplannen of sluiten terug naar de planning van die dag, anders naar Voeding.
  const home = planIso ? `/voeding/planning?dag=${planIso}` : '/voeding';
  const foods = useNutrition((s) => s.foods);
  const dishes = useNutrition((s) => s.dishes);
  const entries = useNutrition((s) => s.entries);
  const saveFood = useNutrition((s) => s.saveFood);
  const addEntry = useNutrition((s) => s.addEntry);
  const planMeal = useNutrition((s) => s.planMeal);

  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<Tab>('recent');
  const [manual, setManual] = useState(false);
  const [picked, setPicked] = useState<Pick | null>(null);
  const online = useOffSearch(query);
  const once = useOnce();

  const q = query.trim();
  const recent = recentFoods(foods, entries);
  const localIds = new Set(foods.map((f) => f.id));

  const toggle = (next: Pick) => setPicked((cur) => (cur && pickKey(cur) === pickKey(next) ? null : next));
  const foodPick = (food: Food): Pick => ({ kind: 'food', food, grams: usualGrams(food, entries) });

  // Een gekozen gerecht kan intussen in de editor zijn aangepast of verwijderd: de keuze volgt de store.
  const live: Pick | null = (() => {
    if (!picked || picked.kind === 'food') return picked;
    const dish = dishes.find((d) => d.id === picked.dish.id);
    return dish ? { kind: 'dish', dish } : null;
  })();

  const add = () => {
    if (!live) return;
    once(() => {
      const now = new Date();
      if (live.kind === 'food') {
        // Nieuw in de app, of de eenheid is in dit scherm omgezet: het product onthoudt gram of milliliter.
        const stored = foods.find((f) => f.id === live.food.id);
        if (!stored || (stored.unit ?? 'g') !== (live.food.unit ?? 'g')) saveFood(live.food);
        if (planIso) planMeal(plannedFood(live.food, live.grams, planIso));
        else addEntry(foodEntry(live.food, live.grams, now));
      } else if (planIso) {
        planMeal(plannedDish(live.dish, planIso));
      } else {
        addEntry(dishEntry(live.dish, now));
      }
      router.dismissTo(home as Href);
    });
  };

  const foodRow = (food: Food, first: boolean) => {
    const grams = usualGrams(food, entries);
    return (
      <FoodRow
        key={`food:${food.id}`}
        first={first}
        title={`${food.name}, ${amountText(grams, food.unit)}`}
        subtitle={food.brand ? `${macroLine(macrosFor(food, grams))}, ${food.brand}` : macroLine(macrosFor(food, grams))}
        name={food.name}
        selected={picked !== null && pickKey(picked) === `food:${food.id}`}
        onToggle={() => toggle(foodPick(food))}
      />
    );
  };
  const dishRow = (dish: Dish, first: boolean) => (
    <FoodRow
      key={`dish:${dish.id}`}
      first={first}
      title={dish.name}
      subtitle={`1 portie, ${macroLine(dishTotals(dish))}`}
      name={dish.name}
      selected={picked !== null && pickKey(picked) === `dish:${dish.id}`}
      onToggle={() => toggle({ kind: 'dish', dish })}
      href={`/voeding/gerecht/${dish.id}`}
    />
  );

  let list: ReactNode;
  if (q !== '') {
    const localFoods = recent.filter((f) => matches(f.name, q) || matches(f.brand ?? '', q));
    const localDishes = dishes.filter((d) => matches(d.name, q));
    const found = online.foods.filter((f) => !localIds.has(f.id));
    list = (
      <>
        {localFoods.map((f, i) => foodRow(f, i === 0))}
        {localDishes.map((d, i) => dishRow(d, i === 0 && localFoods.length === 0))}
        {online.active ? (
          <View style={styles.online}>
            <Txt muted size={15} accessibilityRole="header">
              Open Food Facts
            </Txt>
            {online.error ? (
              <Txt style={styles.note}>{online.error}</Txt>
            ) : online.loading ? (
              <Txt muted style={styles.note}>
                Zoeken...
              </Txt>
            ) : found.length === 0 ? (
              <Txt muted style={styles.note}>
                Geen producten gevonden
              </Txt>
            ) : (
              found.map((f, i) => (
                <FoodRow
                  key={`off:${f.id}`}
                  first={i === 0}
                  title={`${f.name}, ${amountText(f.portionG, f.unit)}`}
                  subtitle={f.brand ? `${macroLine(macrosFor(f, f.portionG))}, ${f.brand}` : macroLine(macrosFor(f, f.portionG))}
                  name={f.name}
                  selected={picked !== null && pickKey(picked) === `food:${f.id}`}
                  onToggle={() => toggle({ kind: 'food', food: f, grams: f.portionG })}
                />
              ))
            )}
          </View>
        ) : !online.available ? (
          // Artifact: geen productdatabase. "Handmatig invoeren" staat direct hieronder.
          <Txt muted style={styles.note}>
            {artifactText('noFoodDatabase')}
          </Txt>
        ) : localFoods.length + localDishes.length === 0 ? (
          <Txt muted style={styles.note}>
            Typ minstens 3 letters om ook in Open Food Facts te zoeken.
          </Txt>
        ) : null}
      </>
    );
  } else if (tab === 'recent') {
    list =
      recent.length === 0 ? (
        <EmptyState
          title="Nog niets recent"
          hint="Producten die je toevoegt of zelf invoert staan hier. Zoek een product, scan een barcode of voer het handmatig in."
        />
      ) : (
        recent.map((f, i) => foodRow(f, i === 0))
      );
  } else if (tab === 'favorieten') {
    const favorites = dishes.filter((d) => d.favorite);
    list =
      favorites.length === 0 ? (
        <EmptyState title="Nog geen favorieten" hint="Zet Favoriet aan in een eigen gerecht, dan staat het hier." />
      ) : (
        favorites.map((d, i) => dishRow(d, i === 0))
      );
  } else {
    list = (
      <>
        <Tap href="/voeding/gerecht/nieuw" style={styles.newDish}>
          <Txt style={styles.underline}>Nieuw gerecht</Txt>
        </Tap>
        {dishes.length === 0 ? (
          <EmptyState title="Nog geen gerechten" hint="Combineer producten tot een gerecht en voeg het met één tik toe." />
        ) : (
          dishes.map((d) => dishRow(d, false))
        )}
      </>
    );
  }

  return (
    <KeyboardView>
      <Screen>
        <Header
          close={home}
          title={planDate ? 'Eten inplannen' : 'Eten toevoegen'}
          right={
            // Scannen zet het eten meteen in het logboek van vandaag; bij inplannen hoort het niet.
            planDate ? undefined : (
              <Tap href="/voeding/scan" style={styles.scan}>
                <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
                  <Path
                    d="M4 6v12M7.5 6v12M11 6v12M14.5 6v12M17 6v12M20 6v12"
                    stroke={colors.text}
                    strokeWidth={1.8}
                    strokeLinecap="round"
                  />
                </Svg>
                <Txt size={16} weight={500}>
                  Scan
                </Txt>
              </Tap>
            )
          }
        />
        {manual ? (
          <ScrollView keyboardShouldPersistTaps="handled" style={styles.flex}>
            <Button title="Terug naar zoeken" variant="text" onPress={() => setManual(false)} />
            <ManualFoodForm initialName={q} planDate={planIso ?? undefined} onDone={() => router.dismissTo(home as Href)} />
          </ScrollView>
        ) : (
          <>
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Zoek product of gerecht"
              placeholderTextColor={colors.muted}
              accessibilityLabel="Zoek product of gerecht"
              returnKeyType="search"
              autoCorrect={false}
              style={styles.search}
            />
            <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="Lijst">
              <Chip label="Recent" selected={tab === 'recent'} onPress={() => setTab('recent')} />
              <Chip label="Favorieten" selected={tab === 'favorieten'} onPress={() => setTab('favorieten')} />
              <Chip label="Eigen gerechten" selected={tab === 'gerechten'} onPress={() => setTab('gerechten')} />
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" style={styles.flex} contentContainerStyle={styles.listContent}>
              {list}
              <Button title="Handmatig invoeren" variant="text" onPress={() => setManual(true)} />
            </ScrollView>
            {live ? (
              <Sheet
                picked={live}
                onGrams={(g) => setPicked((cur) => (cur && cur.kind === 'food' ? { ...cur, grams: g } : cur))}
                onUnit={(u) => setPicked((cur) => (cur && cur.kind === 'food' ? { ...cur, food: withUnit(cur.food, u) } : cur))}
                onAdd={add}
                addLabel={planDate ? `Inplannen voor ${weekdayLongNl(planDate)}` : 'Toevoegen aan vandaag'}
              />
            ) : null}
          </>
        )}
      </Screen>
    </KeyboardView>
  );
}

function Sheet({
  picked,
  onGrams,
  onUnit,
  onAdd,
  addLabel,
}: {
  picked: Pick;
  onGrams: (g: number) => void;
  onUnit: (unit: AmountUnit) => void;
  onAdd: () => void;
  addLabel: string;
}) {
  const insets = useSafeAreaInsets();
  const edge = insets.bottom + space.md;
  const info =
    picked.kind === 'food' ? (
      <>
        <Txt weight={600} numberOfLines={1}>
          {picked.food.name}
        </Txt>
        <Txt muted size={14}>
          {macroLine(macrosFor(picked.food, picked.grams))}
        </Txt>
      </>
    ) : (
      <>
        <Txt weight={600} numberOfLines={1}>
          {picked.dish.name}
        </Txt>
        <Txt muted size={14}>
          {`1 portie, ${g1(dishGrams(picked.dish))} g, ${macroLine(dishTotals(picked.dish))}`}
        </Txt>
      </>
    );
  return (
    <View style={[styles.sheet, { marginBottom: -edge, paddingBottom: edge + space.xs }]}>
      {picked.kind === 'food' ? (
        <PortionControl grams={picked.grams} onChange={onGrams} info={info} unit={picked.food.unit ?? 'g'} onUnit={onUnit} />
      ) : (
        <View>{info}</View>
      )}
      <Button title={addLabel} onPress={onAdd} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scan: { height: space.touch, paddingHorizontal: space.md, flexDirection: 'row', alignItems: 'center', columnGap: 6 },
  search: {
    marginTop: space.xs,
    height: 52,
    paddingHorizontal: space.lg,
    borderRadius: radius.button,
    backgroundColor: colors.raised,
    color: colors.text,
    fontFamily: fonts.body[400],
    fontSize: 17,
  },
  chips: { paddingVertical: space.md, flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  listContent: { paddingBottom: space.md },
  online: { paddingTop: space.md },
  note: { paddingVertical: space.sm },
  newDish: { minHeight: space.touch, justifyContent: 'center' },
  underline: { textDecorationLine: 'underline' },
  sheet: {
    marginHorizontal: -space.side,
    paddingTop: space.lg,
    paddingHorizontal: space.side,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    backgroundColor: colors.panel,
    rowGap: space.md,
  },
});
