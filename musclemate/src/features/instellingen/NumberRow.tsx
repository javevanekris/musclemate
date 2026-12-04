import { useRef, useState, type ComponentProps } from 'react';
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
   * Verwerkt de getypte tekst en meldt of die klopte. Dit gebeurt al tijdens het typen zodra de tekst klopt
   * (een cijfertoetsenbord heeft geen klaar-toets); bij false bewaart de aanroeper niets en zet de rij bij verlaten
   * de oude waarde terug.
   */
  onCommit: (text: string) => boolean;
  inputMode?: ComponentProps<typeof TextInput>['inputMode'];
  /** Een eigen toetsenbord, bijvoorbeeld 'numbers-and-punctuation' voor een tijd met dubbele punt; gaat voor op inputMode. */
  keyboardType?: KeyboardTypeOptions;
  /** Label gedempt en waarde in tekstkleur (overzichten), in plaats van andersom (instellingen). */
  mutedLabel?: boolean;
};

/**
 * Regel zoals Row, met een getal dat je op de plek zelf typt. Een tekst die klopt wordt meteen bewaard; de foutmelding
 * komt pas bij klaar op het toetsenbord of verlaten.
 */
export function NumberRow({ label, value, unit, placeholder, error, onCommit, inputMode = 'decimal', keyboardType, mutedLabel = false }: NumberRowProps) {
  // null: niet aan het typen.
  const [draft, setDraft] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);
  // Klaar op het toetsenbord laat het veld daarna ook nog vervagen: één keer verwerken.
  const done = useRef(false);
  // De tekst die tijdens het typen al is bewaard, zodat verlaten hem niet nog een keer verwerkt.
  const saved = useRef<string | null>(null);

  const commit = () => {
    if (draft === null || done.current) return;
    done.current = true;
    // Aantikken en weer verlaten zonder te typen is geen invoer: de getoonde waarde ("2.400") gaat niet opnieuw door de controle.
    setInvalid(saved.current === draft || draft === value ? false : !onCommit(draft));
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
              setDraft(text);
              saved.current = onCommit(text) ? text : null;
            }}
            onFocus={() => {
              done.current = false;
              saved.current = null;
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
