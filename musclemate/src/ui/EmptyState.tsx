import { StyleSheet, View } from 'react-native';

import { space } from '@/theme/tokens';

import { Button } from './Button';
import { Cond } from './Cond';
import { Txt } from './Txt';

export type EmptyStateProps = {
  title: string;
  hint?: string;
  action?: { title: string; href?: string; onPress?: () => void };
};

/** Wat een scherm toont zolang er geen gegevens zijn: titel, uitleg en eventueel één actie. */
export function EmptyState({ title, hint, action }: EmptyStateProps) {
  return (
    <View style={styles.root}>
      <Cond size={32} accessibilityRole="header">
        {title}
      </Cond>
      {hint ? (
        <Txt muted size={16} style={styles.hint}>
          {hint}
        </Txt>
      ) : null}
      {action ? (
        <View style={styles.action}>
          <Button title={action.title} href={action.href} onPress={action.onPress} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { paddingVertical: 32, rowGap: space.sm },
  hint: { lineHeight: 22 },
  action: { marginTop: space.md },
});
