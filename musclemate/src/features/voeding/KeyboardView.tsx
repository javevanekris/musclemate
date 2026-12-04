import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';

import { colors } from '@/theme/tokens';

/** Schuift het scherm omhoog als het toetsenbord opent, zodat het gewichtsveld in beeld blijft. */
export function KeyboardView({ children }: { children: ReactNode }) {
  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {children}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: colors.bg } });
