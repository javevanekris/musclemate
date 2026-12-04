import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { decimal, parseDecimal } from '@/domain/format';
import type { AmountUnit } from '@/domain/types';
import { isArtifact } from '@/platform/target';
import { colors, fonts, radius, space } from '@/theme/tokens';
import { Button, Cond, Tap, Txt } from '@/ui';

import { clampGrams, MAX_GRAMS, MIN_GRAMS, stepDown, stepUp } from './food';
import { KitchenScalePanel } from './KitchenScalePanel';
import { UnitChips } from './UnitChips';

/**
 * Portie in gram of milliliter: min en plus, het getal zelf is een invoerveld (komma of punt), en "Weeg met
 * keukenweegschaal" vult het uit de keukenweegschaal. `info` staat links van de stappers (naam, kcal). Met `onUnit`
 * staat er een keuze tussen gram en milliliter; wegen zet de eenheid terug op gram, want de weegschaal meet gram.
 */
export function PortionControl({
  grams,
  onChange,
  info,
  unit = 'g',
  onUnit,
}: {
  grams: number;
  onChange: (grams: number) => void;
  info?: ReactNode;
  unit?: AmountUnit;
  onUnit?: (unit: AmountUnit) => void;
}) {
  const [text, setText] = useState(() => decimal(grams));
  const [weighing, setWeighing] = useState(false);

  // Stappers en de weegschaal veranderen de waarde buiten het veld om.
  useEffect(() => {
    setText((current) => (parseDecimal(current) === grams ? current : decimal(grams)));
  }, [grams]);

  const typed = (value: string) => {
    setText(value);
    const n = parseDecimal(value);
    if (n !== null && n >= MIN_GRAMS && n <= MAX_GRAMS) onChange(Math.round(n * 10) / 10);
  };
  const down = stepDown(grams);
  const up = stepUp(grams);
  const word = unit === 'ml' ? 'milliliter' : 'gram';
  // Het artifact heeft geen Bluetooth, dus geen keukenweegschaal.
  const canWeigh = !isArtifact();

  return (
    <View style={styles.root}>
      <View style={styles.row}>
        <View style={styles.info}>{info}</View>
        <View style={styles.stepper} accessibilityRole="adjustable">
          <Tap
            accessibilityLabel={`${down} ${word} minder`}
            onPress={() => onChange(clampGrams(grams - down))}
            style={styles.step}
          >
            <Cond size={26} weight={600}>
              {'−'}
            </Cond>
          </Tap>
          <View style={styles.value}>
            <TextInput
              value={text}
              onChangeText={typed}
              onBlur={() => setText(decimal(grams))}
              inputMode="decimal"
              selectTextOnFocus
              accessibilityLabel={unit === 'ml' ? 'Hoeveelheid in milliliter' : 'Gewicht in gram'}
              style={styles.input}
            />
            <Txt weight={500} size={17}>
              {unit}
            </Txt>
          </View>
          <Tap accessibilityLabel={`${up} ${word} meer`} onPress={() => onChange(clampGrams(grams + up))} style={styles.step}>
            <Cond size={26} weight={600}>
              +
            </Cond>
          </Tap>
        </View>
      </View>
      {canWeigh && weighing ? (
        <KitchenScalePanel
          onClose={() => setWeighing(false)}
          onUse={(g) => {
            onUnit?.('g');
            onChange(clampGrams(g));
            setWeighing(false);
          }}
        />
      ) : canWeigh || onUnit ? (
        <View style={styles.tools}>
          {canWeigh ? <Button title="Weeg met keukenweegschaal" variant="text" onPress={() => setWeighing(true)} /> : <View />}
          {onUnit ? <UnitChips unit={unit} onChange={onUnit} /> : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { rowGap: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', columnGap: space.md },
  info: { flexShrink: 1, flexGrow: 1 },
  stepper: { flexShrink: 0, flexDirection: 'row', alignItems: 'center', columnGap: 6 },
  step: {
    width: 48,
    height: 48,
    borderRadius: radius.button,
    backgroundColor: colors.raised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: { minWidth: 64, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', columnGap: 2 },
  input: {
    width: 56,
    height: space.touch,
    padding: 0,
    textAlign: 'right',
    color: colors.text,
    fontFamily: fonts.cond[700],
    fontSize: 28,
  },
  tools: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', columnGap: space.md },
});
