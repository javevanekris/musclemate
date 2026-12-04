import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useNutrition } from '@/data';
import type { ISODate, Supplement } from '@/domain/types';
import { colors, space } from '@/theme/tokens';
import { Tap, Txt } from '@/ui';

import { sortSupplements, supplementDetail } from './supplements';

/**
 * De supplementen van één dag om af te vinken, onder de maaltijden op Voeding. Ze tellen nooit mee in kcal of
 * macro's. Zonder supplementen staat er alleen een link om ze toe te voegen.
 */
export function SupplementChecklist({ date }: { date: ISODate }) {
  const supplements = useNutrition((s) => s.supplements);
  // Zonder standaardwaarde in de selector: een nieuwe lege lijst per aanroep zou steeds opnieuw tekenen.
  const log = useNutrition((s) => s.supplementLog[date]);
  const toggle = useNutrition((s) => s.toggleSupplement);

  if (supplements.length === 0) {
    return (
      <Tap href="/voeding/supplementen" style={styles.addLink}>
        <Txt muted size={15} style={styles.underline}>
          Supplementen toevoegen
        </Txt>
      </Tap>
    );
  }

  const taken = new Set(log ?? []);
  const done = supplements.filter((s) => taken.has(s.id)).length;
  return (
    <View style={styles.root}>
      <View style={styles.head}>
        <Txt muted size={15} weight={500} accessibilityRole="header">
          Supplementen
        </Txt>
        <View style={styles.headRight}>
          <Txt size={15}>{`${done} van ${supplements.length}`}</Txt>
          <Tap href="/voeding/supplementen" style={styles.link}>
            <Txt size={15} weight={500} style={styles.underline}>
              Beheer
            </Txt>
          </Tap>
        </View>
      </View>
      {sortSupplements(supplements).map((s) => (
        <Check key={s.id} supplement={s} checked={taken.has(s.id)} onToggle={() => toggle(date, s.id)} />
      ))}
    </View>
  );
}

function Check({ supplement, checked, onToggle }: { supplement: Supplement; checked: boolean; onToggle: () => void }) {
  const detail = supplementDetail(supplement);
  return (
    <Tap
      onPress={onToggle}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={`${supplement.name}, ${detail}`}
      style={styles.row}
    >
      <View style={[styles.box, checked && styles.boxOn]}>
        {checked ? (
          <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
            <Path d="M5 12.5l4.5 4.5L19 7.5" stroke={colors.bg} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
          </Svg>
        ) : null}
      </View>
      <View style={styles.text}>
        <Txt numberOfLines={1}>{supplement.name}</Txt>
        <Txt muted size={14} numberOfLines={1}>
          {detail}
        </Txt>
      </View>
    </Tap>
  );
}

const styles = StyleSheet.create({
  root: { paddingTop: space.lg },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', columnGap: space.md },
  headRight: { flexDirection: 'row', alignItems: 'center', columnGap: space.md },
  link: { height: space.touch, justifyContent: 'center' },
  addLink: { height: space.touch, marginTop: space.sm, alignSelf: 'flex-start', justifyContent: 'center' },
  underline: { textDecorationLine: 'underline' },
  row: { minHeight: 56, borderTopWidth: 1, borderTopColor: colors.line, flexDirection: 'row', alignItems: 'center', columnGap: space.md },
  box: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxOn: { backgroundColor: colors.text, borderColor: colors.text },
  text: { flex: 1, minWidth: 0 },
});
