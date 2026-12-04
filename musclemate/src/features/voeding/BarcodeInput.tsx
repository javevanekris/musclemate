import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { colors, fonts, radius, space } from '@/theme/tokens';
import { Button } from '@/ui';

/** Barcode met de hand intypen: het alternatief voor de camera op web, in tests en zonder cameratoegang. */
export function BarcodeInput({ onScanned }: { onScanned: (code: string) => void }) {
  const [code, setCode] = useState('');
  const submit = () => {
    const clean = code.replace(/\s/g, '');
    if (clean) onScanned(clean);
  };
  return (
    <View style={styles.root}>
      <TextInput
        value={code}
        onChangeText={setCode}
        onSubmitEditing={submit}
        inputMode="numeric"
        returnKeyType="search"
        placeholder="Barcode intypen"
        placeholderTextColor={colors.muted}
        accessibilityLabel="Barcode intypen"
        style={styles.input}
      />
      <Button title="Zoek barcode" variant="secondary" disabled={code.trim() === ''} onPress={submit} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { rowGap: space.md },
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
