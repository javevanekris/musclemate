import { StyleSheet, View } from 'react-native';

import { decimal, nl, signed } from '@/domain/format';
import { barPosition, type Level, type NormRow, type SegmentNorm, type SegmentNorms, type WeightControl } from '@/domain/standards';
import type { Segments } from '@/domain/types';
import { colors, radius, space } from '@/theme/tokens';
import { Cond, Txt } from '@/ui';

const LEVEL: Record<Level, string> = { laag: 'Laag', standaard: 'Standaard', hoog: 'Hoog', uitstekend: 'Uitstekend' };

/**
 * Elke waarde op een stang: het lichte stuk in het midden is het standaardbereik bij je lengte, de gele schijf is jouw
 * meting. De kilo's zelf staan al boven in het scherm; hier staat het bereik en het oordeel.
 */
export function NormRows({ rows }: { rows: NormRow[] }) {
  return (
    <View style={styles.rows}>
      {rows.map((r) => {
        const range = `${decimal(r.lowKg, 1)} tot ${decimal(r.highKg, 1)} kg`;
        return (
          <View
            key={r.key}
            style={styles.row}
            accessible
            accessibilityLabel={`${r.label} ${decimal(r.kg, 1)} kg, ${r.level}. Standaard is ${range}.`}
          >
            <View style={styles.name}>
              <Txt size={15}>{r.label}</Txt>
              <Txt muted size={12}>
                {range}
              </Txt>
            </View>
            <View style={styles.track}>
              <View style={styles.line} />
              <View style={styles.zone} />
              <View style={[styles.plate, { left: `${Math.round(barPosition(r.kg, r.lowKg, r.highKg) * 1000) / 10}%` }]} />
            </View>
            <Txt size={14} weight={500} muted={r.level === 'standaard'} style={styles.level}>
              {LEVEL[r.level]}
            </Txt>
          </View>
        );
      })}
    </View>
  );
}

/** Doelgewicht en wat er in totaal, aan vet en aan spier bij of af moet om op de standaard uit te komen. */
export function WeightControlCells({ control }: { control: WeightControl }) {
  const cells = [
    { value: decimal(control.targetKg, 1), label: 'Doelgewicht' },
    { value: signed(control.weightKg, 1), label: 'Verschil' },
    { value: signed(control.fatKg, 1), label: 'Vet' },
    { value: signed(control.muscleKg, 1), label: 'Spier erbij' },
  ];
  return (
    <View style={styles.cells}>
      {cells.map((c) => (
        <View key={c.label} style={styles.cell}>
          <Cond size={28} weight={600}>
            {c.value}
          </Cond>
          <Txt muted size={13}>
            {c.label}
          </Txt>
        </View>
      ))}
    </View>
  );
}

const PARTS: readonly (readonly [string, keyof Segments])[] = [
  ['Arm links', 'armLeftKg'],
  ['Arm rechts', 'armRightKg'],
  ['Romp', 'trunkKg'],
  ['Been links', 'legLeftKg'],
  ['Been rechts', 'legRightKg'],
];

const share = (n: SegmentNorm) => (n.level === 'standaard' ? `${nl(n.pct)}%` : `${nl(n.pct)}% ${n.level}`);

/** Spier en vet per lichaamsdeel als procent van de norm; een woord erbij alleen als het buiten het bereik valt. */
export function SegmentNormTable({ muscle, fat }: { muscle: SegmentNorms; fat: SegmentNorms | null }) {
  return (
    <View style={styles.table}>
      <View style={styles.tableRow}>
        <View style={styles.tableLabel} />
        <Txt muted size={14} style={styles.tableValue}>
          Spier
        </Txt>
        {fat ? (
          <Txt muted size={14} style={styles.tableValue}>
            Vet
          </Txt>
        ) : null}
      </View>
      {PARTS.map(([label, key]) => (
        <View key={key} style={styles.tableRow}>
          <Txt muted style={styles.tableLabel}>
            {label}
          </Txt>
          <Txt style={styles.tableValue}>{share(muscle[key])}</Txt>
          {fat ? <Txt style={styles.tableValue}>{share(fat[key])}</Txt> : null}
        </View>
      ))}
    </View>
  );
}

const PLATE_W = 5;

const styles = StyleSheet.create({
  rows: { rowGap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', columnGap: space.md },
  name: { width: 108 },
  track: { flex: 1, height: 18, justifyContent: 'center' },
  line: { height: 4, borderRadius: radius.bar, backgroundColor: colors.track },
  zone: { position: 'absolute', left: '33.3%', width: '33.4%', height: 4, backgroundColor: colors.stang },
  plate: {
    position: 'absolute',
    width: PLATE_W,
    height: 18,
    marginLeft: -PLATE_W / 2,
    borderRadius: radius.bar,
    backgroundColor: colors.yellow,
  },
  level: { width: 78, textAlign: 'right' },
  cells: { flexDirection: 'row', columnGap: 6 },
  cell: { flex: 1, minWidth: 0 },
  table: { rowGap: 10 },
  tableRow: { flexDirection: 'row', alignItems: 'baseline', columnGap: space.md },
  tableLabel: { flex: 1 },
  tableValue: { width: 92, textAlign: 'right', fontVariant: ['tabular-nums'] },
});
