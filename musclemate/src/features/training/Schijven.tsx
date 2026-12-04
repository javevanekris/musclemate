import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useSettings } from '@/data';
import { decimal, kg, parseDecimal } from '@/domain/format';
import { platesPerSide } from '@/domain/plates';
import { colors, plateColor, space } from '@/theme/tokens';
import { Barbell, Button, EmptyState, Header, Row, Screen, Stepper, Txt, useContentWidth } from '@/ui';

import { plateGroups } from './text';

const MAX_KG = 500;
const round2 = (n: number) => Math.round(n * 100) / 100;

/** B-Schijven: welke schijven per kant voor een doelgewicht, met de schijven en stang uit de instellingen. */
export function Schijven() {
  const params = useLocalSearchParams<{ kg?: string }>();
  const settings = useSettings((s) => s.settings);
  const width = useContentWidth();
  const fromParam = parseDecimal(String(params.kg ?? ''));
  const [target, setTarget] = useState(() =>
    fromParam !== null && fromParam >= 0 && fromParam <= MAX_KG ? round2(fromParam) : settings.barKg,
  );

  // Kleinste stap die links en rechts gelijk kan: twee keer de lichtste schijf.
  const lightest = Math.min(...settings.platesKg.filter((p) => p > 0));
  const step = Number.isFinite(lightest) ? round2(lightest * 2) : 2.5;

  if (!Number.isFinite(lightest)) {
    return (
      <Screen>
        <Header close="/training/sessie" title="Schijven rekenen" />
        <EmptyState
          title="Geen schijven ingesteld"
          hint="Geef in de instellingen aan welke schijven je hebt, dan rekent dit scherm de belading uit."
          action={{ title: 'Schijven aanpassen', href: '/instellingen' }}
        />
      </Screen>
    );
  }

  const plates = platesPerSide(target, settings.barKg, settings.platesKg);
  const spoken =
    plates.perSide.length === 0
      ? `Lege halterstang van ${kg(plates.totalKg)}`
      : `Halterstang van ${kg(plates.totalKg)} met per kant ${plates.perSide.map((p) => kg(p)).join(', ')}`;

  const typeTarget = (text: string) => {
    const n = parseDecimal(text);
    if (n !== null && n >= 0 && n <= MAX_KG) setTarget(round2(n));
  };

  return (
    <Screen scroll>
      <Header close="/training/sessie" title="Schijven rekenen" />
      <View style={styles.target}>
        <Stepper
          label="Doelgewicht"
          value={`${decimal(target)} kg`}
          minusLabel={`−${decimal(step)}`}
          plusLabel={`+${decimal(step)}`}
          onMinus={() => setTarget((t) => Math.max(0, round2(t - step)))}
          onPlus={() => setTarget((t) => Math.min(MAX_KG, round2(t + step)))}
          onEdit={typeTarget}
          inputMode="decimal"
          size={120}
        />
      </View>

      <View style={styles.barbell} accessible accessibilityRole="image" accessibilityLabel={spoken}>
        <Barbell perSide={plates.perSide} width={width} height={140} />
      </View>

      {!plates.exact ? (
        <View style={styles.notice}>
          <Row
            label={plates.totalKg > target ? 'Lichtst mogelijke belading' : 'Dichtstbijzijnde lagere belading'}
            value={kg(plates.totalKg)}
          />
        </View>
      ) : null}

      <View style={styles.list}>
        <Txt muted size={15} accessibilityRole="header" style={styles.heading}>
          Per kant
        </Txt>
        {plateGroups(plates.perSide).map((g) => (
          <View key={g.kg} style={styles.plateRow}>
            <View style={[styles.swatch, { backgroundColor: plateColor(g.kg) }]} />
            <Txt>
              {g.count} × {kg(g.kg)}
            </Txt>
          </View>
        ))}
        {plates.perSide.length === 0 ? <Row label="Geen schijven, alleen de stang" /> : null}
        <Row label="Stang" value={kg(settings.barKg)} />
      </View>

      <View style={styles.footer}>
        <Txt muted size={14}>
          Rekent met de schijven uit je instellingen.
        </Txt>
        <Button title="Schijven aanpassen" variant="text" href="/instellingen" />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  target: { paddingTop: space.sm },
  barbell: { marginTop: 18 },
  notice: { paddingTop: 14 },
  list: { paddingTop: 14 },
  heading: { marginBottom: 6 },
  plateRow: {
    minHeight: 46,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: space.md,
  },
  swatch: { width: 16, height: 16, borderRadius: 3 },
  footer: { paddingTop: 10, alignItems: 'flex-start' },
});
