import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { StyleSheet, TextInput, View, type KeyboardTypeOptions } from 'react-native';

import { colors, fonts, space } from '@/theme/tokens';
import { Txt } from '@/ui';

export type NumberRowProps = {
  label: string;
  /** Hoe de waarde er in rust uitziet ("2.400", "80,0"), zonder eenheid. */
  value: string;
  unit?: string;
  placeholder?: string;
  /** Wat er onder de rij staat als de invoer niet klopt. */
  error: string;
  /**
   * Verwerkt de getypte tekst en meldt of die klopte. Dit gebeurt al tijdens het typen zodra de tekst klopt (een
   * cijfertoetsenbord heeft geen klaar-toets); bij false bewaart de aanroeper niets. Eindigt het typen op een tekst die
   * niet klopt, dan roept de rij onCommit nog eens aan met de waarde van bij het aantikken, zodat een geldige
   * tussenstand ("2500" van "25000") geen instelling blijft.
   */
  onCommit: (text: string) => boolean;
  inputMode?: ComponentProps<typeof TextInput>['inputMode'];
  /** Een eigen toetsenbord, bijvoorbeeld 'numbers-and-punctuation' voor een tijd met dubbele punt; gaat voor op inputMode. */
  keyboardType?: KeyboardTypeOptions;
  /** Het veld krijgt de focus: een nieuwe invoer begint. */
  onFocus?: () => void;
  /** Label gedempt en waarde in tekstkleur (overzichten), in plaats van andersom (instellingen). */
  mutedLabel?: boolean;
};

/**
 * Regel zoals Row, met een getal dat je op de plek zelf typt. Een tekst die klopt wordt meteen bewaard; eindigt het typen
 * op een tekst die niet klopt (klaar, verlaten of de rij verdwijnt), dan komt de foutmelding en staat de waarde van
 * vóór het typen er weer.
 */
export function NumberRow({ label, value, unit, placeholder, error, onCommit, inputMode = 'decimal', keyboardType, mutedLabel = false, onFocus }: NumberRowProps) {
  // null: niet aan het typen.
  const [draft, setDraft] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);
  // Klaar op het toetsenbord laat het veld daarna ook nog vervagen: één keer verwerken.
  const done = useRef(false);
  // De tekst die tijdens het typen al is bewaard, en de waarde van bij het aantikken om naar terug te gaan.
  const saved = useRef<string | null>(null);
  // Is er sinds het aantikken iets bewaard? Alleen dan valt er iets terug te zetten; een afgeronde weergave ("7,8" voor
  // 465 minuten) mag een nauwkeuriger bewaarde waarde nooit overschrijven.
  const wrote = useRef(false);
  const focusValue = useRef(value);
  const latest = useRef({ draft, onCommit });
  latest.current = { draft, onCommit };

  // Valt de rij weg terwijl er een tekst staat die niet klopt (tabblad, terugknop), dan blijft de oude waarde staan.
  useEffect(
    () => () => {
      const { draft: text, onCommit: commitText } = latest.current;
      if (text !== null && !done.current && saved.current !== text && text !== focusValue.current) { if (wrote.current) commitText(focusValue.current); }
    },
    [],
  );

  const commit = () => {
    if (draft === null || done.current) return;
    done.current = true;
    // Aantikken en weer verlaten zonder te typen is geen invoer; een bewaarde tekst is al verwerkt.
    const ok = saved.current === draft || draft === focusValue.current;
    if (!ok && wrote.current) onCommit(focusValue.current);
    setInvalid(!ok);
    setDraft(null);
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <Txt muted={mutedLabel} style={styles.label}>
          {label}
        </Txt>
        <View style={styles.entry}>
          <TextInput
            value={draft ?? value}
            onChangeText={(text) => {
              done.current = false;
              setInvalid(false);
              // Getypt zonder dat het aantikken is gemeld: de getoonde waarde is dan de waarde om naar terug te gaan.
              if (draft === null) {
                focusValue.current = value;
                saved.current = null;
                wrote.current = false;
              }
              setDraft(text);
              saved.current = onCommit(text) ? text : null;
              if (saved.current !== null) wrote.current = true;
            }}
            onFocus={() => {
              done.current = false;
              saved.current = null;
              wrote.current = false;
              focusValue.current = value;
              onFocus?.();
              setDraft(value);
            }}
            onBlur={commit}
            onSubmitEditing={commit}
            selectTextOnFocus
            inputMode={keyboardType ? undefined : inputMode}
            keyboardType={keyboardType}
            returnKeyType="done"
            placeholder={placeholder}
            placeholderTextColor={colors.muted}
            accessibilityLabel={label}
            style={[styles.input, mutedLabel ? styles.inputStrong : null]}
          />
          {unit && (draft ?? value) !== '' ? (
            <Txt muted={!mutedLabel} style={styles.unit}>
              {unit}
            </Txt>
          ) : null}
        </View>
      </View>
      {invalid ? (
        <Txt size={14} accessibilityRole="alert" style={styles.error}>
          {error}
        </Txt>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderTopWidth: 1, borderTopColor: colors.line },
  row: { minHeight: space.touch, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', columnGap: space.md },
  label: { flexShrink: 1 },
  entry: { flexDirection: 'row', alignItems: 'center', columnGap: space.xs },
  input: {
    minWidth: 72,
    height: space.touch,
    padding: 0,
    textAlign: 'right',
    color: colors.muted,
    fontFamily: fonts.body[400],
    fontSize: 17,
  },
  inputStrong: { color: colors.text },
  unit: {},
  error: { color: colors.yellow, paddingBottom: space.sm },
});
