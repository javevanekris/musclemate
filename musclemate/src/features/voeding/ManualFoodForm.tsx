import { useState } from 'react';
import { StyleSheet, TextInput, View, type KeyboardTypeOptions } from 'react-native';

import { newId, useNutrition } from '@/data';
import { parseDecimal } from '@/domain/format';
import type { AmountUnit, Food, ISODate } from '@/domain/types';
import { colors, fonts, radius, space } from '@/theme/tokens';
import { Button, Tap, Txt, useOnce } from '@/ui';

import { foodEntry, MAX_GRAMS, MIN_GRAMS, plannedFood } from './food';
import { UnitChips } from './UnitChips';

const MAX_PER_100 = 1000;

/** Een macro per 100 g of ml: leeg telt als 0; ongeldig of buiten 0 tot 1000 geeft null. */
function per100(text: string): number | null {
  if (text.trim() === '') return 0;
  const n = parseDecimal(text);
  return n !== null && n >= 0 && n <= MAX_PER_100 ? n : null;
}

/** Een extra waarde per 100 g of ml: leeg is onbekend; ongeldig of buiten 0 tot 1000 geeft null. */
function optionalPer100(text: string): number | undefined | null {
  return text.trim() === '' ? undefined : per100(text);
}

/**
 * Eten met de hand invoeren: per 100 g of per 100 ml, plus hoeveel je at. Het product wordt bewaard als eigen eten
 * (komt onder Recent) en de portie komt in het logboek van vandaag. Met `planDate` komt de portie in de weekplanning
 * van die dag.
 */
export function ManualFoodForm({
  initialName = '',
  barcode,
  planDate,
  onDone,
}: {
  initialName?: string;
  barcode?: string;
  planDate?: ISODate;
  onDone: () => void;
}) {
  const saveFood = useNutrition((s) => s.saveFood);
  const addEntry = useNutrition((s) => s.addEntry);
  const planMeal = useNutrition((s) => s.planMeal);
  const [name, setName] = useState(initialName);
  const [unit, setUnit] = useState<AmountUnit>('g');
  const [kcal, setKcal] = useState('');
  const [protein, setProtein] = useState('');
  const [carbs, setCarbs] = useState('');
  const [fat, setFat] = useState('');
  const [more, setMore] = useState(false);
  const [sugar, setSugar] = useState('');
  const [satFat, setSatFat] = useState('');
  const [fiber, setFiber] = useState('');
  const [salt, setSalt] = useState('');
  const [grams, setGrams] = useState('100');
  const [error, setError] = useState<string | null>(null);
  const once = useOnce();
  // Een melding hoort bij de invoer van toen: na een aanpassing klopt ze niet meer.
  const edit =
    <T,>(set: (v: T) => void) =>
    (v: T) => {
      setError(null);
      set(v);
    };

  const submit = () => {
    const kcal100 = kcal.trim() === '' ? null : per100(kcal);
    const p = per100(protein);
    const c = per100(carbs);
    const f = per100(fat);
    const g = parseDecimal(grams);
    if (name.trim() === '') return setError('Vul een naam in');
    if (kcal100 === null) return setError(`Vul de kcal per 100 ${unit} in`);
    if (p === null || c === null || f === null) return setError(`Vul de eiwitten, koolhydraten en vet in als getal per 100 ${unit}`);
    const extra = { sugar100: optionalPer100(sugar), satFat100: optionalPer100(satFat), fiber100: optionalPer100(fiber), salt100: optionalPer100(salt) };
    if (Object.values(extra).includes(null)) {
      return setError(`Vul suikers, verzadigd vet, vezels en zout in als getal per 100 ${unit}, of laat ze leeg`);
    }
    if (g === null || g < MIN_GRAMS || g > MAX_GRAMS) {
      return setError(unit === 'ml' ? 'Vul een hoeveelheid in milliliter in' : 'Vul een gewicht in gram in');
    }

    const amount = Math.round(g * 10) / 10;
    const food: Food = {
      id: newId(),
      name: name.trim(),
      kcal100,
      protein100: p,
      carbs100: c,
      fat100: f,
      // Alleen wat is ingevuld: een lege waarde blijft onbekend.
      ...Object.fromEntries(Object.entries(extra).filter(([, v]) => typeof v === 'number')),
      portionG: amount,
      ...(unit === 'ml' ? { unit } : {}),
      ...(barcode ? { barcode } : {}),
      source: 'eigen',
    };
    once(() => {
      saveFood(food);
      if (planDate) planMeal(plannedFood(food, amount, planDate));
      else addEntry(foodEntry(food, amount, new Date()));
      onDone();
    });
  };

  return (
    <View style={styles.root}>
      <Field label="Naam" value={name} onChange={edit(setName)} keyboard="default" autoCapitalize="sentences" />
      <View style={styles.field}>
        <Txt muted size={14}>
          Eenheid
        </Txt>
        <UnitChips unit={unit} onChange={edit(setUnit)} />
      </View>
      <Field label={`Kcal per 100 ${unit}`} value={kcal} onChange={edit(setKcal)} />
      <Field label={`Eiwit per 100 ${unit}`} value={protein} onChange={edit(setProtein)} placeholder="0" />
      <Field label={`Koolhydraten per 100 ${unit}`} value={carbs} onChange={edit(setCarbs)} placeholder="0" />
      <Field label={`Vet per 100 ${unit}`} value={fat} onChange={edit(setFat)} placeholder="0" />
      {more ? (
        <>
          <Field label={`Waarvan suikers per 100 ${unit}`} value={sugar} onChange={edit(setSugar)} placeholder="Onbekend" />
          <Field label={`Waarvan verzadigd vet per 100 ${unit}`} value={satFat} onChange={edit(setSatFat)} placeholder="Onbekend" />
          <Field label={`Vezels per 100 ${unit}`} value={fiber} onChange={edit(setFiber)} placeholder="Onbekend" />
          <Field label={`Zout per 100 ${unit}`} value={salt} onChange={edit(setSalt)} placeholder="Onbekend" />
        </>
      ) : (
        <Tap onPress={() => setMore(true)} style={styles.more}>
          <Txt style={styles.underline}>Meer voedingswaarden</Txt>
        </Tap>
      )}
      <Field label={unit === 'ml' ? 'Hoeveelheid in milliliter' : 'Gewicht in gram'} value={grams} onChange={edit(setGrams)} />
      {error ? (
        <Txt style={styles.error} accessibilityRole="alert">
          {error}
        </Txt>
      ) : null}
      <Button title={planDate ? 'Inplannen' : 'Toevoegen aan vandaag'} onPress={submit} />
    </View>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  keyboard = 'decimal-pad',
  autoCapitalize,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  keyboard?: KeyboardTypeOptions;
  autoCapitalize?: 'none' | 'sentences';
}) {
  return (
    <View style={styles.field}>
      <Txt muted size={14}>
        {label}
      </Txt>
      <TextInput
        value={value}
        onChangeText={onChange}
        keyboardType={keyboard}
        autoCapitalize={autoCapitalize}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        accessibilityLabel={label}
        style={styles.input}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { rowGap: space.md, paddingTop: space.sm },
  field: { rowGap: 4 },
  input: {
    height: 52,
    paddingHorizontal: space.lg,
    borderRadius: radius.button,
    backgroundColor: colors.raised,
    color: colors.text,
    fontFamily: fonts.body[400],
    fontSize: 17,
  },
  error: { color: colors.yellow },
  more: { minHeight: space.touch, alignSelf: 'flex-start', justifyContent: 'center' },
  underline: { textDecorationLine: 'underline' },
});
