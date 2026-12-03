import { StyleSheet, View } from 'react-native';

import { colors, radius, space } from '@/theme/tokens';

import { BigNumber } from './BigNumber';
import { Cond } from './Cond';
import { Tap } from './Tap';
import { Txt } from './Txt';

export type StepperProps = {
  label: string;
  /** Getal met eventueel een eenheid na de eerste spatie: "70 kg" toont 70 groot en kg klein. */
  value: string;
  onMinus: () => void;
  onPlus: () => void;
  /** Zichtbare tekst op de knoppen, bijvoorbeeld "−2,5" en "+2,5". */
  minusLabel: string;
  plusLabel: string;
};

/** Waarde met twee knoppen eronder, zoals gewicht en herhalingen tijdens een set. */
export function Stepper({ label, value, onMinus, onPlus, minusLabel, plusLabel }: StepperProps) {
  const cut = value.indexOf(' ');
  const number = cut === -1 ? value : value.slice(0, cut);
  const unit = cut === -1 ? undefined : value.slice(cut + 1);

  return (
    <View style={styles.root}>
      <Txt muted size={15}>
        {label}
      </Txt>
      <BigNumber value={number} unit={unit} size={88} />
      <View style={styles.buttons}>
        <StepButton text={minusLabel} a11y={`${label} ${minusLabel}`} onPress={onMinus} />
        <StepButton text={plusLabel} a11y={`${label} ${plusLabel}`} onPress={onPlus} />
      </View>
    </View>
  );
}

function StepButton({ text, a11y, onPress }: { text: string; a11y: string; onPress: () => void }) {
  return (
    <Tap onPress={onPress} accessibilityLabel={a11y} style={styles.button}>
      <Cond size={24} weight={600}>
        {text}
      </Cond>
    </Tap>
  );
}

const styles = StyleSheet.create({
  root: { rowGap: space.sm },
  buttons: { flexDirection: 'row', columnGap: space.sm },
  button: {
    flex: 1,
    height: 52,
    borderRadius: radius.button,
    backgroundColor: colors.raised,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
