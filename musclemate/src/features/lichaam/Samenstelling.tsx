import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useBody, useSettings } from '@/data';
import { validFat } from '@/domain/bodycomp';
import { bodyKg, decimal, nl } from '@/domain/format';
import {
  bmiClass, compositionRows, fatClass, obesity, segmentFatNorms, segmentMuscleNorms, weightControl,
} from '@/domain/standards';
import { colors, plateColor, space } from '@/theme/tokens';
import { Button, Cond, EmptyState, Header, Row, Screen, Txt, useFreshNow } from '@/ui';

import { BodyFigure } from './BodyFigure';
import { CompositionBar, type MassPart } from './CompositionBar';
import { NormRows, SegmentNormTable, WeightControlCells } from './Normen';
import { bodyDetails, impedanceRows, latestEntry, measuredText } from './body';

const kg = (value: number) => `${decimal(value, 1)} kg`;
const ohm = (value: number) => `${decimal(value, 1)} Ω`;

/**
 * B-Lichaam: alleen de waarden die de laatste meting echt heeft. Bovenaan de kerncijfers, daaronder het gewicht
 * verdeeld over water, eiwit, bot en vet. Met een lengte en geslacht volgt de vergelijking met de norm: het
 * standaardbereik per waarde, de gewichtscontrole en per lichaamsdeel het procent van de norm (zie standards.ts). Dan
 * het lichaamsdeel-figuur en de afgeleide waarden. De ruwe weerstanden van de weegschaal staan achter een tik.
 */
export function Samenstelling() {
  const weights = useBody((s) => s.weights);
  const heightCm = useSettings((s) => s.settings.profile.heightCm);
  const sex = useSettings((s) => s.settings.profile.sex);
  const [showOhm, setShowOhm] = useState(false);
  const now = useFreshNow();
  const latest = latestEntry(weights);

  const header = (
    <Header
      back={{ label: 'Gewicht', href: '/gewicht' }}
      right={
        latest ? (
          <Txt muted size={15} style={styles.measured}>
            {measuredText(latest, now)}
          </Txt>
        ) : null
      }
    />
  );

  if (!latest) {
    return (
      <Screen scroll>
        {header}
        <EmptyState
          title="Nog geen meting"
          hint="Weeg je met de weegschaal om je lichaamssamenstelling te zien."
          action={{ title: 'Nu wegen', href: '/gewicht/wegen' }}
        />
      </Screen>
    );
  }

  const details = bodyDetails(latest, heightCm);

  const cells: { value: string; label: string }[] = [{ value: `${bodyKg(latest.weightKg)} kg`, label: 'Gewicht' }];
  if (validFat(latest.fatPct)) cells.push({ value: `${nl(latest.fatPct, 1)}%`, label: 'Vet' });
  if (latest.muscleKg !== undefined) cells.push({ value: kg(latest.muscleKg), label: 'Spiermassa' });
  if (latest.skeletalKg !== undefined) cells.push({ value: kg(latest.skeletalKg), label: 'Skeletspier' });
  if (latest.waterPct !== undefined) cells.push({ value: `${nl(latest.waterPct, 1)}%`, label: 'Lichaamswater' });
  if (latest.bmrKcal !== undefined) cells.push({ value: nl(latest.bmrKcal), label: 'kcal rustverbruik' });
  const hasComposition = cells.length > 1 || latest.boneKg !== undefined || !!latest.segments;

  // De vier delen samen zijn het hele gewicht; ontbreekt er één, dan is er geen eerlijke balk te maken.
  const { fatKg, waterKg, proteinKg } = details;
  const parts: MassPart[] | null =
    fatKg !== undefined && waterKg !== undefined && proteinKg !== undefined && latest.boneKg !== undefined
      ? [
          { label: 'Water', kg: waterKg, color: plateColor(20) },
          { label: 'Eiwit', kg: proteinKg, color: plateColor(25) },
          { label: 'Bot', kg: latest.boneKg, color: plateColor(5) },
          { label: 'Vet', kg: fatKg, color: plateColor(15) },
        ]
      : null;

  // De norm hangt af van lengte en geslacht; zonder die twee is er niets om mee te vergelijken.
  const known = heightCm !== null && sex !== null ? { heightCm, sex } : null;
  const norms = known
    ? compositionRows(
        {
          gewicht: latest.weightKg, vet: fatKg, bot: latest.boneKg, eiwit: proteinKg, water: waterKg,
          spier: latest.muscleKg, skeletspier: latest.skeletalKg,
        },
        known.heightCm,
        known.sex,
      )
    : [];
  const control = known
    ? weightControl({ weightKg: latest.weightKg, fatKg, skeletalKg: latest.skeletalKg }, known.heightCm, known.sex)
    : null;
  const muscleNorms = known && latest.segments ? segmentMuscleNorms(latest.segments, known.heightCm, known.sex) : null;
  const fatNorms = known && latest.fatSegments ? segmentFatNorms(latest.fatSegments, known.heightCm, known.sex) : null;
  const ideal = known ? obesity(latest.weightKg, known.heightCm, known.sex) : null;

  const rows: { label: string; value: string }[] = [];
  if (details.ffmKg !== undefined) rows.push({ label: 'Vetvrije massa', value: kg(details.ffmKg) });
  if (latest.boneKg !== undefined && !parts) rows.push({ label: 'Botmassa', value: kg(latest.boneKg) });
  if (details.bmi !== undefined) rows.push({ label: `BMI ${nl(details.bmi, 1)}`, value: bmiClass(details.bmi) });
  if (known && validFat(latest.fatPct)) {
    rows.push({ label: `Vetpercentage ${nl(latest.fatPct, 1)}%`, value: fatClass(latest.fatPct, known.sex) });
  }
  if (ideal) rows.push({ label: `Gewicht ${nl(ideal.pct)}% van ideaal`, value: ideal.level });
  if (details.smi !== undefined) rows.push({ label: 'Spierindex', value: `${nl(details.smi, 1)} kg/m²` });

  const impedances = impedanceRows(latest.impedancesOhm);

  return (
    <Screen scroll>
      {header}
      <Cond size={40} accessibilityRole="header" style={styles.title}>
        Lichaamssamenstelling
      </Cond>
      <View style={styles.grid}>
        {cells.map((c) => (
          <View key={c.label} style={styles.cell}>
            <Cond size={36}>{c.value}</Cond>
            <Txt muted size={14}>
              {c.label}
            </Txt>
          </View>
        ))}
      </View>

      {parts ? (
        <View style={styles.block}>
          <CompositionBar parts={parts} />
        </View>
      ) : null}

      {norms.length > 0 ? (
        <View style={styles.block}>
          <Txt muted size={15} style={styles.heading}>
            Tegenover de norm
          </Txt>
          <NormRows rows={norms} />
        </View>
      ) : null}

      {control ? (
        <View style={styles.block}>
          <Txt muted size={15} style={styles.heading}>
            Gewichtscontrole, in kg
          </Txt>
          <WeightControlCells control={control} />
        </View>
      ) : null}

      {latest.segments ? (
        <View style={styles.block}>
          <BodyFigure segments={latest.segments} fat={latest.fatSegments} />
        </View>
      ) : null}

      {muscleNorms ? (
        <View style={styles.block}>
          <Txt muted size={15} style={styles.heading}>
            Per lichaamsdeel, procent van de norm
          </Txt>
          <SegmentNormTable muscle={muscleNorms} fat={fatNorms} />
        </View>
      ) : null}

      <Txt muted size={14} style={styles.note}>
        {hasComposition
          ? 'Schattingen op basis van bio-impedantie. Het verloop over weken zegt meer dan één meting.'
          : 'Deze meting heeft alleen een gewicht. Weeg je met de weegschaal en vul je lengte, geboortejaar en geslacht in bij Instellingen om ook vet en water te zien.'}
      </Txt>
      {rows.map((r) => (
        <Row key={r.label} label={r.label} value={r.value} muted />
      ))}

      {impedances ? (
        <>
          <Row label="Weerstand per lichaamsdeel" value={showOhm ? 'Verberg' : 'Toon'} onPress={() => setShowOhm((open) => !open)} />
          {showOhm ? (
            <View style={styles.table}>
              <View style={styles.tableRow}>
                <View style={styles.tableLabel} />
                <Txt muted size={14} style={styles.tableValue}>
                  20 kHz
                </Txt>
                <Txt muted size={14} style={styles.tableValue}>
                  100 kHz
                </Txt>
              </View>
              {impedances.map((r) => (
                <View key={r.label} style={styles.tableRow}>
                  <Txt muted style={styles.tableLabel}>
                    {r.label}
                  </Txt>
                  <Txt style={styles.tableValue}>{ohm(r.lowOhm)}</Txt>
                  <Txt style={styles.tableValue}>{ohm(r.highOhm)}</Txt>
                </View>
              ))}
            </View>
          ) : null}
        </>
      ) : null}

      <View style={styles.spacer} />
      <Button title="Bekijk het verloop" variant="secondary" href="/progressie/gewicht" />
    </Screen>
  );
}

const styles = StyleSheet.create({
  measured: { paddingHorizontal: space.md },
  title: { paddingTop: 6 },
  grid: { paddingTop: 14, flexDirection: 'row', flexWrap: 'wrap', columnGap: space.md, rowGap: space.md },
  cell: { width: '30%', flexGrow: 1, minWidth: 96 },
  block: { marginTop: 14, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 14 },
  heading: { paddingBottom: space.md },
  note: { paddingTop: 10, paddingBottom: space.md, lineHeight: 20 },
  table: { paddingBottom: space.sm, rowGap: 10 },
  tableRow: { flexDirection: 'row', alignItems: 'baseline', columnGap: space.md },
  tableLabel: { flex: 1 },
  tableValue: { width: 84, textAlign: 'right', fontVariant: ['tabular-nums'] },
  spacer: { flex: 1, minHeight: space.lg },
});
