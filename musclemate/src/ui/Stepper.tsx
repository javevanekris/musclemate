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
   * Maakt het getal typbaar: een tik opent een invoerveld en elke getypte tekst komt ongewijzigd binnen,
   * ook onvolledige of ongeldige ("72,", "abc"). Lezen (komma of punt) en controleren doet de aanroeper, bijvoorbeeld met parseDecimal.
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
  // De tekst bij het begin van het typen: een leeg veld telt als die tekst, niet als de laatste tussenwaarde.
  const start = useRef(number);

  const startEditing = () => {
    committed.current = false;
    start.current = number;
    setDraft(number);
  };
  // Klaar of verlaten sluit alleen het veld; de tekst is al doorgegeven.
  const commit = () => {
    if (draft === null || committed.current) return;
    committed.current = true;
    setDraft(null);
  };

  // Elke toets gaat meteen door: een decimal-pad of number-pad heeft geen klaar-toets en een tik op een knop laat het veld niet vervagen.
  const change = (text: string) => {
    setDraft(text);
    onEdit?.(text.trim() === '' ? start.current : text);
  };

  // Een stapknop sluit het veld, zodat er geen verouderde getypte tekst naast de nieuwe waarde blijft staan.
  const step = (action: () => void) => {
    committed.current = true;
    setDraft(null);
    action();
  };

  let shown = <BigNumber value={number} unit={unit} size={size} />;
  if (onEdit && draft !== null) {
    shown = (
      <TextInput
        value={draft}
        onChangeText={change}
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
        <StepButton text={minusLabel} a11y={`${label} ${minusLabel}`} onPress={() => step(onMinus)} />
        <StepButton text={plusLabel} a11y={`${label} ${plusLabel}`} onPress={() => step(onPlus)} />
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
