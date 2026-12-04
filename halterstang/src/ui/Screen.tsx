import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, space } from '@/theme/tokens';

export type ScreenProps = {
  children: ReactNode;
  /** Inhoud die langer kan zijn dan het scherm scrolt. */
  scroll?: boolean;
  /** Het scherm staat boven de tabbalk; die vangt de onderste veilige zone al op. */
  tabBar?: boolean;
};

/** Donkere achtergrond, veilige zones en 24 pt zijmarge voor elk scherm. */
export function Screen({ children, scroll = false, tabBar = false }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const frame = {
    paddingTop: insets.top,
    paddingLeft: space.side + insets.left,
    paddingRight: space.side + insets.right,
    paddingBottom: (tabBar ? 0 : insets.bottom) + space.md,
  };

  if (scroll) {
    return (
      <ScrollView
        style={styles.root}
        contentContainerStyle={[styles.grow, frame]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
      >
        {children}
      </ScrollView>
    );
  }
  return <View style={[styles.root, frame]}>{children}</View>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  grow: { flexGrow: 1 },
});
