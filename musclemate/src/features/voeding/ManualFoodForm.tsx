import { useState } from 'react';
import { StyleSheet, TextInput, View, type KeyboardTypeOptions } from 'react-native';

import { newId, useNutrition } from '@/data';
import { parseDecimal } from '@/domain/format';
import type { Food, ISODate } from '@/domain/types';
import { colors, fonts, radius, space } from '@/theme/tokens';
import { Button, Txt, useOnce } from '@/ui';

import { foodEntry, MAX_GRAMS, MIN_GRAMS, plannedFood } from './food';

const MAX_PER_100 = 1000;

/** Een macro per 100 g: leeg telt als 0; ongeldig of buiten 0 tot 1000 geeft null. */
function per100(text: string): number | null {
  if (text.trim() === '') return 0;
  const n = parseDecimal(text);
  return n !== null && n >= 0 && n <= MAX_PER_100 ? n : null;
}

/**
 * Eten met de hand invoeren: per 100 g, plus hoeveel je at. Het product wordt bewaard als eigen eten (komt onder
 * Recent) en de portie komt in het logboek van vandaag. Met `planDate` komt de portie in de weekplanning van die dag.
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
  const [kcal, setKcal] = useState('');
  const [protein, setProtein] = useState('');
  const [carbs, setCarbs] = useState('');
  const [fat, setFat] = useState('');
  const [grams, setGrams] = useState('100');
  const [error, setError] = useState<string | null>(null);
  const once = useOnce();
  // Een melding hoort bij de invoer van toen: na een aanpassing klopt ze niet meer.
  const edit = (set: (v: string) => void) => (v: string) => {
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
    if (kcal100 === null) return setError('Vul de kcal per 100 g in');
    if (p === null || c === null || f === null) return setError('Vul de eiwitten, koolhydraten en vet in als getal per 100 g');
    if (g === null || g < MIN_GRAMS || g > MAX_GRAMS) return setError('Vul een gewicht in gram in');

    const amount = Math.round(g * 10) / 10;
    const food: Food = {
      id: newId(),
      name: name.trim(),
      kcal100,
      protein100: p,
      carbs100: c,
      fat100: f,
      portionG: amount,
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
      <Field label="Kcal per 100 g" value={kcal} onChange={edit(setKcal)} />
      <Field label="Eiwit per 100 g" value={protein} onChange={edit(setProtein)} placeholder="0" />
      <Field label="Koolhydraten per 100 g" value={carbs} onChange={edit(setCarbs)} placeholder="0" />
      <Field label="Vet per 100 g" value={fat} onChange={edit(setFat)} placeholder="0" />
      <Field label="Gewicht in gram" value={grams} onChange={edit(setGrams)} />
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
});
