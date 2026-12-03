import { StyleSheet, View } from 'react-native';

import { colors, plateColor, plateHeight } from '@/theme/tokens';

import { decimal } from './decimal';

export type BarbellProps = {
  /** Schijven aan één kant, vanaf de kraag naar buiten (zwaarste eerst). */
  perSide: number[];
  width?: number;
  height?: number;
};

const GAP = 2;
const BAR_INSET = 6;

// Breedte van een schijf in punten, naar B-Vandaag (25 kg: 28) en B-Rust (10 kg: 20).
const plateWidths: readonly [number, number][] = [
  [25, 28],
  [20, 26],
  [15, 22],
  [10, 20],
  [5, 16],
  [2.5, 12],
  [1.25, 10],
];

function plateWidth(kg: number): number {
  return (plateWidths.find(([w]) => w <= kg) ?? plateWidths[plateWidths.length - 1])[1];
}

function spokenLabel(perSide: number[]): string {
  if (perSide.length === 0) return 'Lege halterstang';
  const names = perSide.map((kg) => `${decimal(kg)} kg`);
  const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} en ${names[names.length - 1]}`;
  return perSide.length === 1
    ? `Halterstang met aan elke kant een schijf van ${list}`
    : `Halterstang met aan elke kant vanaf de kraag schijven van ${list}`;
}

type Box = { kg: number; left: number; top: number; width: number; height: number };

/**
 * Halterstang van opzij, zoals in B-Rust, B-Training en B-Schijven. Schijven staan vanaf de kraag naar buiten,
 * met plateColor(kg) en plateHeight(kg). Te veel schijven voor de huls worden samen smaller getekend.
 */
export function Barbell({ perSide, width = 366, height = 110 }: BarbellProps) {
  const plates = perSide.filter((kg) => Number.isFinite(kg) && kg > 0);
  const midY = height / 2;
  const barHeight = Math.max(6, Math.round(height * 0.055));
  const collarWidth = 8;
  const collarHeight = Math.max(20, Math.round(height * 0.2));
  const collarLeft = Math.round(width * 0.262);
  const pad = Math.max(4, Math.round(height * 0.07));
  const maxPlateHeight = height - pad * 2;

  // Ruimte op de huls tussen kraag en stanguiteinde; past het niet, dan alles evenredig smaller.
  const sleeve = collarLeft - GAP - BAR_INSET;
  const natural = plates.reduce((sum, kg) => sum + plateWidth(kg), 0) + GAP * Math.max(0, plates.length - 1);
  const scale = natural > sleeve ? sleeve / natural : 1;

  const leftBoxes: Box[] = [];
  let edge = collarLeft - GAP;
  for (const kg of plates) {
    const w = plateWidth(kg) * scale;
    const h = plateHeight(kg) * maxPlateHeight;
    edge -= w;
    leftBoxes.push({ kg, left: edge, top: midY - h / 2, width: w, height: h });
    edge -= GAP * scale;
  }
  const mirror = (b: Box): Box => ({ ...b, left: width - b.left - b.width });

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={spokenLabel(plates)} style={{ width, height }}>
      <View
        style={[
          styles.abs,
          {
            left: BAR_INSET,
            top: midY - barHeight / 2,
            width: width - BAR_INSET * 2,
            height: barHeight,
            borderRadius: barHeight / 2,
            backgroundColor: colors.stang,
          },
        ]}
      />
      {[collarLeft, width - collarLeft - collarWidth].map((left) => (
        <View
          key={`kraag-${left}`}
          style={[
            styles.abs,
            styles.collar,
            { left, top: midY - collarHeight / 2, width: collarWidth, height: collarHeight },
          ]}
        />
      ))}
      {[...leftBoxes, ...leftBoxes.map(mirror)].map((b, i) => (
        <View
          key={i}
          testID="plate"
          style={[
            styles.abs,
            {
              left: b.left,
              top: b.top,
              width: b.width,
              height: b.height,
              borderRadius: Math.min(6, b.width / 3),
              backgroundColor: plateColor(b.kg),
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  abs: { position: 'absolute' },
  collar: { borderRadius: 2, backgroundColor: colors.kraag },
});
