import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { newId, useNutrition } from '@/data';
import { nl } from '@/domain/format';
import { dishTotals, macrosFor } from '@/domain/nutrition';
import type { Dish, Food } from '@/domain/types';
import { artifactText } from '@/platform/target';
import { colors, fonts, radius, space } from '@/theme/tokens';
import { BigNumber, Button, Cond, EmptyState, Header, Row, Screen, Tap, Txt, useOnce } from '@/ui';

import { amountText, matches, recentFoods } from './food';
import { FoodRow } from './FoodRow';
import { KeyboardView } from './KeyboardView';
import { compactMacros, spokenMacros } from './nutrients';
import { NutrientTable } from './NutrientTable';
import { PortionControl } from './PortionControl';
import { useOffSearch } from './useOffSearch';

type Ingredient = Dish['ingredients'][number];

/** B-Maaltijd: een eigen gerecht samenstellen (id "nieuw") of aanpassen. Een gerecht is één portie. */
export function Gerecht() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const dishes = useNutrition((s) => s.dishes);
  const existing = id && id !== 'nieuw' ? dishes.find((d) => d.id === id) : undefined;

  if (id && id !== 'nieuw' && !existing) {
    return (
      <Screen>
        <Header back={{ label: 'Eten toevoegen', href: '/voeding/toevoegen' }} />
        <EmptyState
          title="Gerecht niet gevonden"
          hint="Dit gerecht bestaat niet meer. Kies een ander gerecht of maak een nieuw gerecht."
          action={{ title: 'Eten toevoegen', href: '/voeding/toevoegen' }}
        />
      </Screen>
    );
  }
  return <Editor key={existing?.id ?? 'nieuw'} existing={existing} />;
}

function Editor({ existing }: { existing: Dish | undefined }) {
  const saveDish = useNutrition((s) => s.saveDish);
  const deleteDish = useNutrition((s) => s.deleteDish);
  const [confirming, setConfirming] = useState(false);
  const [name, setName] = useState(existing?.name ?? '');
  const [favorite, setFavorite] = useState(existing?.favorite ?? false);
  const [ingredients, setIngredients] = useState<Ingredient[]>(existing?.ingredients ?? []);
  const [editing, setEditing] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const once = useOnce();

  const totals = dishTotals({ id: '', name, favorite, ingredients });
  const canSave = name.trim() !== '' && ingredients.length > 0;

  const setGrams = (index: number, grams: number) =>
    setIngredients((list) => list.map((item, i) => (i === index ? { ...item, grams } : item)));
  const remove = (index: number) => {
    setIngredients((list) => list.filter((_, i) => i !== index));
    setEditing(null);
  };

  const leave = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/voeding/toevoegen');
  };

  const save = () => {
    if (!canSave) return;
    once(() => {
      saveDish({ id: existing?.id ?? newId(), name: name.trim(), favorite, ingredients });
      leave();
    });
  };

  return (
    <KeyboardView>
      <Screen scroll>
        <Header back={{ label: 'Eten toevoegen', href: '/voeding/toevoegen' }} />
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="Naam gerecht"
          placeholderTextColor={colors.muted}
          accessibilityLabel="Naam van het gerecht"
          style={styles.name}
        />
        <View style={styles.total}>
          <BigNumber value={nl(totals.kcal)} unit="kcal per portie" size={100} />
          <NutrientTable macros={totals} />
        </View>

        <View style={styles.section}>
          <Txt muted size={15} weight={500} accessibilityRole="header" style={styles.heading}>
            Ingrediënten
          </Txt>
          {ingredients.length === 0 ? (
            <Txt muted style={styles.empty}>
              Nog geen ingrediënten
            </Txt>
          ) : null}
          {ingredients.map((item, i) => (
            <View key={`${item.food.id}-${i}`} style={styles.ingredient}>
              <View style={styles.ingredientRow}>
                <View style={styles.ingredientText}>
                  <Txt numberOfLines={1}>{item.food.name}</Txt>
                  <Txt muted size={14} numberOfLines={1} accessibilityLabel={spokenMacros(macrosFor(item.food, item.grams))}>
                    {compactMacros(macrosFor(item.food, item.grams))}
                  </Txt>
                </View>
                <Tap
                  onPress={() => setEditing(editing === i ? null : i)}
                  accessibilityLabel={`${item.food.name}, ${amountText(item.grams, item.food.unit)} aanpassen`}
                  accessibilityState={{ expanded: editing === i }}
                  style={styles.amount}
                >
                  <Cond size={22} weight={600}>{amountText(item.grams, item.food.unit)}</Cond>
                </Tap>
              </View>
              {editing === i ? (
                <View style={styles.editor}>
                  <PortionControl
                    grams={item.grams}
                    onChange={(g) => setGrams(i, g)}
                    unit={item.food.unit ?? 'g'}
                    info={
                      <View>
                        <Button title="Verwijderen" variant="text" onPress={() => remove(i)} />
                        <Button title="Klaar" variant="text" onPress={() => setEditing(null)} />
                      </View>
                    }
                  />
                </View>
              ) : null}
            </View>
          ))}

          {adding ? (
            <IngredientPicker
              onPick={(food) => {
                setIngredients((list) => [...list, { food, grams: food.portionG }]);
                setAdding(false);
              }}
              onCancel={() => setAdding(false)}
            />
          ) : (
            <Tap onPress={() => setAdding(true)} style={styles.add}>
              <Txt style={styles.underline}>Ingrediënt toevoegen</Txt>
            </Tap>
          )}
          <Row label="Favoriet" value={favorite ? 'Aan' : 'Uit'} muted onPress={() => setFavorite((f) => !f)} />
        </View>

        <View style={styles.spacer} />
        <Button title="Opslaan" disabled={!canSave} onPress={save} />
        {existing ? (
          confirming ? (
            <View style={styles.confirm}>
              <Txt muted size={15}>
                Wat je al van dit gerecht at of inplande blijft staan.
              </Txt>
              <View style={styles.confirmActions}>
                <Button
                  title="Ja, verwijder gerecht"
                  variant="text"
                  onPress={() =>
                    once(() => {
                      deleteDish(existing.id);
                      leave();
                    })
                  }
                />
                <Button title="Annuleren" variant="text" onPress={() => setConfirming(false)} />
              </View>
            </View>
          ) : (
            <Button title="Gerecht verwijderen" variant="text" align="center" onPress={() => setConfirming(true)} />
          )
        ) : null}
      </Screen>
    </KeyboardView>
  );
}

/** Zoekt een ingrediënt in je eigen producten en bij Open Food Facts. Een gekozen online product wordt bewaard. */
function IngredientPicker({ onPick, onCancel }: { onPick: (food: Food) => void; onCancel: () => void }) {
  const foods = useNutrition((s) => s.foods);
  const entries = useNutrition((s) => s.entries);
  const saveFood = useNutrition((s) => s.saveFood);
  const [query, setQuery] = useState('');
  const online = useOffSearch(query);
  const q = query.trim();

  const local = recentFoods(foods, entries).filter((f) => q === '' || matches(f.name, q) || matches(f.brand ?? '', q));
  const ids = new Set(foods.map((f) => f.id));
  const found = online.foods.filter((f) => !ids.has(f.id));

  const row = (f: Food, first: boolean, fromOnline: boolean) => (
    <FoodRow
      key={`${fromOnline ? 'off' : 'own'}:${f.id}`}
      first={first}
      title={`${f.name}, ${amountText(f.portionG, f.unit)}`}
      subtitle={`${nl(macrosFor(f, f.portionG).kcal)} kcal`}
      name={f.name}
      selected={false}
      onToggle={() => {
        if (fromOnline) saveFood(f);
        onPick(f);
      }}
    />
  );

  return (
    <View style={styles.picker}>
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Zoek ingrediënt"
        placeholderTextColor={colors.muted}
        accessibilityLabel="Zoek ingrediënt"
        autoCorrect={false}
        style={styles.search}
      />
      {local.map((f, i) => row(f, i === 0, false))}
      {online.active ? (
        online.error ? (
          <Txt style={styles.empty}>{online.error}</Txt>
        ) : online.loading ? (
          <Txt muted style={styles.empty}>
            Zoeken...
          </Txt>
        ) : (
          found.map((f, i) => row(f, i === 0 && local.length === 0, true))
        )
      ) : !online.available && local.length === 0 ? (
        // Artifact: geen productdatabase, dus alleen eigen producten.
        <Txt muted size={15} style={styles.empty}>
          {artifactText('dishNoFoodDatabase')}
        </Txt>
      ) : local.length === 0 ? (
        <Txt muted size={15} style={styles.empty}>
          Nog geen eigen producten. Typ minstens 3 letters om bij Open Food Facts te zoeken, of voer eerst een product in via Eten toevoegen.
        </Txt>
      ) : null}
      <Button title="Annuleren" variant="text" onPress={onCancel} />
    </View>
  );
}

const styles = StyleSheet.create({
  name: {
    marginTop: space.xs,
    height: 62,
    padding: 0,
    color: colors.text,
    fontFamily: fonts.cond[700],
    fontSize: 52,
  },
  total: { paddingTop: space.sm, rowGap: space.sm },
  section: { paddingTop: 18 },
  heading: { marginBottom: space.sm },
  empty: { paddingVertical: space.sm },
  ingredient: { borderTopWidth: 1, borderTopColor: colors.line },
  ingredientRow: { minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', columnGap: space.md },
  ingredientText: { flexShrink: 1 },
  amount: {
    minHeight: space.touch,
    minWidth: 76,
    paddingHorizontal: 14,
    borderRadius: radius.button,
    backgroundColor: colors.raised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editor: { paddingBottom: space.md },
  add: { minHeight: space.touch, borderTopWidth: 1, borderTopColor: colors.line, justifyContent: 'center' },
  underline: { textDecorationLine: 'underline' },
  spacer: { flex: 1, minHeight: space.lg },
  confirm: { paddingTop: space.md, rowGap: space.xs },
  confirmActions: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.lg, alignItems: 'center' },
  picker: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: space.md },
  search: {
    height: 52,
    paddingHorizontal: space.lg,
    borderRadius: radius.button,
    backgroundColor: colors.raised,
    color: colors.text,
    fontFamily: fonts.body[400],
    fontSize: 17,
  },
});
