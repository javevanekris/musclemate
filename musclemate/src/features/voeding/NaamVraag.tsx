import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { useNutrition } from '@/data';
import type { Dish } from '@/domain/types';
import { colors, fonts, space } from '@/theme/tokens';
import { Button, Txt } from '@/ui';

import { findDishByName } from './meals';

export const NAME_MAX = 60;

type Props = {
  initial?: string;
  /** De toegankelijkheidsnaam van het veld. */
  label?: string;
  /** Vraagt eerst of een bestaand gerecht met dezelfde naam vervangen mag worden. */
  checkDish?: boolean;
  onSave: (name: string, existing?: Dish) => void;
  onCancel: () => void;
};

/** Een naamveld met Opslaan en Annuleren, voor een maaltijd of een gerecht. */
export function NaamVraag({
  initial = '',
  label = 'Naam',
  checkDish,
  onSave,
  onCancel,
}: Props) {
  const dishes = useNutrition((s) => s.dishes);
  const [name, setName] = useState(initial);
  const [found, setFound] = useState<Dish | null>(null);
  const clean = name.trim().slice(0, NAME_MAX);

  if (found) {
    return (
      <View style={styles.panel}>
        <Txt muted size={15}>
          {`Er is al een gerecht ${found.name}. Vervangen?`}
        </Txt>
        <View style={styles.actions}>
          <Button
            title='Ja, vervang'
            variant='text'
            onPress={() => onSave(clean, found)}
          />
          <Button
            title='Andere naam'
            variant='text'
            onPress={() => setFound(null)}
          />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.panel}>
      <TextInput
        value={name}
        onChangeText={(t) => setName(t.slice(0, NAME_MAX))}
        maxLength={NAME_MAX}
        placeholder='Bijvoorbeeld Tosti'
        placeholderTextColor={colors.muted}
        accessibilityLabel={label}
        autoFocus
        style={styles.input}
      />
      <View style={styles.actions}>
        <Button
          title='Opslaan'
          variant='text'
          disabled={clean === ''}
          onPress={() => {
            const existing = checkDish
              ? findDishByName(dishes, clean)
              : undefined;
            if (existing) setFound(existing);
            else onSave(clean);
          }}
        />
        <Button title='Annuleren' variant='text' onPress={onCancel} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { paddingBottom: space.sm, rowGap: space.xs },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: space.lg,
    alignItems: 'center',
  },
  input: {
    minHeight: space.touch,
    padding: 0,
    color: colors.text,
    fontFamily: fonts.body[500],
    fontSize: 20,
  },
});
