import { StyleSheet, TextInput, View, type KeyboardTypeOptions } from 'react-native';

import { colors, fonts, radius, space } from '@/theme/tokens';

import { Txt } from './Txt';

export type FieldProps = {
  label: string;
  value: string;
  onChange: (text: string) => void;
  placeholder?: string;
  keyboard?: KeyboardTypeOptions;
  /** Een code om te plakken: het toetsenbord verbetert niets en maakt geen hoofdletters. */
  code?: boolean;
};

/** Invoerveld met een label erboven; het label is ook de toegankelijkheidsnaam. */
export function Field({ label, value, onChange, placeholder, keyboard = 'decimal-pad', code = false }: FieldProps) {
  return (
    <View style={styles.field}>
      <Txt muted size={14}>
        {label}
      </Txt>
      <TextInput
        value={value}
        onChangeText={onChange}
        keyboardType={keyboard}
        {...(code ? { autoCorrect: false, autoCapitalize: 'none' as const, spellCheck: false } : null)}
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
