import { StyleSheet, TextInput, View, type KeyboardTypeOptions } from 'react-native';

import { colors, fonts, radius, space } from '@/theme/tokens';

import { Txt } from './Txt';

export type FieldProps = {
  label: string;
  value: string;
  onChange: (text: string) => void;
  placeholder?: string;
  keyboard?: KeyboardTypeOptions;
};

/** Invoerveld met een label erboven; het label is ook de toegankelijkheidsnaam. */
export function Field({ label, value, onChange, placeholder, keyboard = 'decimal-pad' }: FieldProps) {
  return (
    <View style={styles.field}>
      <Txt muted size={14}>
        {label}
      </Txt>
      <TextInput
        value={value}
        onChangeText={onChange}
        keyboardType={keyboard}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        accessibilityLabel={label}
        style={styles.input}
      />
    </View>
  );
}

const styles = StyleSheet.create({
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
});
