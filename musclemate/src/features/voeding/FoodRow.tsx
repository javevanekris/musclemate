import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { colors, space } from '@/theme/tokens';
import { Tap, Txt } from '@/ui';

export type FoodRowProps = {
  title: string;
  subtitle: string;
  /** Naam voor schermlezers: "<naam> toevoegen". */
  name: string;
  selected: boolean;
  onToggle: () => void;
  /** Tik op de tekst opent dit (bijvoorbeeld de gerechteneditor). */
  href?: string;
  first?: boolean;
};

/** Regel in de lijst van Eten toevoegen: tekst links, rond plus- of vinkje rechts. */
export function FoodRow({ title, subtitle, name, selected, onToggle, href, first = false }: FoodRowProps) {
  const text = (
    <View style={styles.text}>
      <Txt weight={selected ? 600 : 400} numberOfLines={1}>
        {title}
      </Txt>
      <Txt muted size={14} numberOfLines={1}>
        {subtitle}
      </Txt>
    </View>
  );
  return (
    <View style={[styles.row, !first && styles.border]}>
      {href ? (
        <Tap href={href} style={styles.grow}>
          {text}
        </Tap>
      ) : (
        <View style={styles.grow}>{text}</View>
      )}
      <Tap
        onPress={onToggle}
        accessibilityLabel={selected ? `${name} gekozen` : `${name} toevoegen`}
        accessibilityState={{ selected }}
        style={[styles.button, selected ? styles.on : styles.off]}
      >
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
          <Path
            d={selected ? 'M5 12.5l4.5 4.5L19 7.5' : 'M12 5v14M5 12h14'}
            stroke={selected ? colors.dark : colors.text}
            strokeWidth={selected ? 2.6 : 2.2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      </Tap>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 58, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', columnGap: space.md },
  border: { borderTopWidth: 1, borderTopColor: colors.line },
  grow: { flex: 1, minWidth: 0, minHeight: 58, justifyContent: 'center' },
  text: { flexShrink: 1 },
  button: { width: space.touch, height: space.touch, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  on: { backgroundColor: colors.text },
  off: { backgroundColor: colors.raised },
});
