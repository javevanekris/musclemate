import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useBody, useSettings } from '@/data';
import { nl } from '@/domain/format';
import { goalSplit, gramsFromSplit, stepPercent, type MacroSplit } from '@/domain/macros';
import { latestEntry } from '@/domain/weight';
import { colors, radius, space } from '@/theme/tokens';
import { Button, Chip, Cond, Header, Screen, Tap, Txt, useOnce } from '@/ui';

import { parseWhole } from '../instellingen/numbers';
import { NumberRow } from '../instellingen/NumberRow';

const PRESETS: { label: string; split: MacroSplit }[] = [
  { label: 'Opbouwen 30/50/20', split: { proteinPct: 30, carbsPct: 50, fatPct: 20 } },
  { label: 'Behouden 30/40/30', split: { proteinPct: 30, carbsPct: 40, fatPct: 30 } },
  { label: 'Afvallen 40/35/25', split: { proteinPct: 40, carbsPct: 35, fatPct: 25 } },
];

const same = (a: MacroSplit, b: MacroSplit) => a.proteinPct === b.proteinPct && a.carbsPct === b.carbsPct && a.fatPct === b.fatPct;

function sumText(sum: number): string {
  if (sum === 100) return 'Samen 100%';
  return sum < 100 ? `Samen ${sum}%. Verdeel nog ${100 - sum}%.` : `Samen ${sum}%. Haal er ${sum - 100}% af.`;
}

/**
 * B-Doelen: het kcal-doel en de verdeling over eiwit, koolhydraten en vet; de grammen volgen eruit. Alles is een
 * concept tot Opslaan, zodat een halve verdeling (95 procent) nooit als doel in de app staat.
 */
export function Doelen() {
  const settings = useSettings((s) => s.settings);
  const update = useSettings((s) => s.update);
  const weights = useBody((s) => s.weights);
  const [kcal, setKcal] = useState(settings.goalKcal);
  // De calculator bewaart een nieuw kcal-doel terwijl dit scherm eronder open blijft: het concept volgt dat doel.
  const [savedKcal, setSavedKcal] = useState(settings.goalKcal);
  if (savedKcal !== settings.goalKcal) {
    setSavedKcal(settings.goalKcal);
    setKcal(settings.goalKcal);
  }
  const [split, setSplit] = useState<MacroSplit>(() => goalSplit(settings));
  const once = useOnce();

  const grams = gramsFromSplit(kcal, split);
  const sum = split.proteinPct + split.carbsPct + split.fatPct;
  const latest = latestEntry(weights);
  const perKg = latest && latest.weightKg > 0 ? grams.proteinG / latest.weightKg : null;

  const step = (key: keyof MacroSplit, direction: 1 | -1) =>
    setSplit((cur) => ({ ...cur, [key]: stepPercent(cur[key], direction) }));

  const save = () => {
    if (sum !== 100) return;
    once(() => {
      update({ goalKcal: kcal, goalProteinG: grams.proteinG, goalCarbsG: grams.carbsG, goalFatG: grams.fatG });
      // Terug naar waar je vandaan kwam (Voeding of Instellingen); zonder geschiedenis naar Voeding.
      if (router.canGoBack()) router.back();
      else router.replace('/voeding');
    });
  };

  return (
    <Screen scroll>
      <Header back={{ label: 'Voeding', href: '/voeding' }} />
      <View style={styles.title}>
        <Cond size={40} accessibilityRole="header">
          Doelen
        </Cond>
      </View>

      <View style={styles.section}>
        <NumberRow
          label="Calorieën"
          unit="kcal"
          inputMode="numeric"
          value={nl(kcal)}
          error="Vul 500 tot 10.000 kcal in"
          onCommit={(text) => {
            const n = parseWhole(text);
            if (n === null || n < 500 || n > 10000) return false;
            setKcal(n);
            return true;
          }}
        />
        <Tap href="/voeding/calculator" style={styles.calc}>
          <Txt muted size={14} style={styles.underline}>
            Bereken met de calculator
          </Txt>
        </Tap>
      </View>

      <View style={styles.section}>
        <Txt muted size={15} accessibilityRole="header" style={styles.sectionTitle}>
          Verdeling
        </Txt>
        <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="Verdeling">
          {PRESETS.map((p) => (
            <Chip key={p.label} label={p.label} selected={same(split, p.split)} onPress={() => setSplit(p.split)} />
          ))}
        </View>
        <MacroLine
          label="Eiwit"
          pct={split.proteinPct}
          grams={grams.proteinG}
          onStep={(d) => step('proteinPct', d)}
          note={perKg !== null ? `${nl(perKg, 1)} g per kg lichaamsgewicht` : undefined}
        />
        <MacroLine label="Koolhydraten" pct={split.carbsPct} grams={grams.carbsG} onStep={(d) => step('carbsPct', d)} />
        <MacroLine label="Vet" pct={split.fatPct} grams={grams.fatG} onStep={(d) => step('fatPct', d)} />
        <Txt size={15} muted={sum === 100} style={[styles.sum, sum !== 100 && styles.warn]}>
          {sumText(sum)}
        </Txt>
      </View>

      <View style={styles.spacer} />
      <Button title="Opslaan" disabled={sum !== 100} onPress={save} />
    </Screen>
  );
}

function MacroLine({
  label,
  pct,
  grams,
  onStep,
  note,
}: {
  label: string;
  pct: number;
  grams: number;
  onStep: (direction: 1 | -1) => void;
  note?: string;
}) {
  return (
    <View style={styles.line}>
      <View style={styles.lineRow}>
        <Txt style={styles.label}>{label}</Txt>
        <View style={styles.stepper}>
          <Tap accessibilityLabel={`${label} 5 procent minder`} onPress={() => onStep(-1)} style={styles.step}>
            <Cond size={26} weight={600}>
              {'−'}
            </Cond>
          </Tap>
          <Cond size={28} weight={700} accessibilityLabel={`${label} ${pct} procent`} style={styles.pct}>
            {`${pct}%`}
          </Cond>
          <Tap accessibilityLabel={`${label} 5 procent meer`} onPress={() => onStep(1)} style={styles.step}>
            <Cond size={26} weight={600}>
              +
            </Cond>
          </Tap>
        </View>
        <Txt style={styles.grams}>{`${nl(grams)} g`}</Txt>
      </View>
      {note ? (
        <Txt muted size={14} style={styles.note}>
          {note}
        </Txt>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  title: { paddingTop: space.xs },
  section: { paddingTop: space.lg },
  sectionTitle: { paddingBottom: 6 },
  calc: { minHeight: space.touch, alignSelf: 'flex-start', justifyContent: 'center' },
  underline: { textDecorationLine: 'underline' },
  chips: { paddingBottom: space.md, flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  line: { borderTopWidth: 1, borderTopColor: colors.line, paddingVertical: space.sm },
  lineRow: { flexDirection: 'row', alignItems: 'center', columnGap: space.sm },
  label: { flex: 1, minWidth: 0 },
  stepper: { flexDirection: 'row', alignItems: 'center', columnGap: 4 },
  step: {
    width: space.touch,
    height: space.touch,
    borderRadius: radius.button,
    backgroundColor: colors.raised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pct: { minWidth: 56, textAlign: 'center' },
  grams: { minWidth: 60, textAlign: 'right' },
  note: { paddingTop: 2 },
  sum: { paddingTop: space.sm },
  warn: { color: colors.yellow },
  spacer: { flex: 1, minHeight: space.lg },
});
