import { useRef, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { colors, fonts, radius, space } from '@/theme/tokens';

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
  /**
   * Maakt het getal typbaar: een tik opent een invoerveld en bij klaar of verlaten komt de getypte tekst
   * ongewijzigd binnen. Lezen (komma of punt) en controleren doet de aanroeper, bijvoorbeeld met parseDecimal.
   */
  onEdit?: (text: string) => void;
  /** Toetsenbord bij typen: decimal (met komma) of numeric. */
  inputMode?: 'decimal' | 'numeric';
  /** Grootte van het getal; standaard 88. */
  size?: number;
};

/** Waarde met twee knoppen eronder, zoals gewicht en herhalingen tijdens een set. */
export function Stepper({ label, value, onMinus, onPlus, minusLabel, plusLabel, onEdit, inputMode = 'decimal', size = 88 }: StepperProps) {
  const cut = value.indexOf(' ');
  const number = cut === -1 ? value : value.slice(0, cut);
  const unit = cut === -1 ? undefined : value.slice(cut + 1);
  // null: niet aan het typen.
  const [draft, setDraft] = useState<string | null>(null);
  // Klaar op het toetsenbord laat het veld daarna ook nog vervagen: één keer doorgeven.
  const committed = useRef(false);

  const startEditing = () => {
    committed.current = false;
    setDraft(number);
  };
  const commit = () => {
    if (draft === null || committed.current) return;
    committed.current = true;
    setDraft(null);
    onEdit?.(draft);
  };

  let shown = <BigNumber value={number} unit={unit} size={size} />;
  if (onEdit && draft !== null) {
    shown = (
      <TextInput
        value={draft}
        onChangeText={setDraft}
        onSubmitEditing={commit}
        onBlur={commit}
        autoFocus
        selectTextOnFocus
        inputMode={inputMode}
        returnKeyType="done"
        accessibilityLabel={label}
        style={[styles.input, { fontSize: size, height: Math.round(size * 0.95) }]}
      />
    );
  } else if (onEdit) {
    shown = (
      <Tap onPress={startEditing} accessibilityLabel={`${label} typen`}>
        {shown}
      </Tap>
    );
  }

  return (
    <View style={styles.root}>
      <Txt muted size={15}>
        {label}
      </Txt>
      {shown}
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
  input: {
    paddingVertical: 0,
    paddingHorizontal: space.sm,
    borderRadius: radius.button,
    backgroundColor: colors.raised,
    color: colors.text,
    fontFamily: fonts.cond[700],
  },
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
