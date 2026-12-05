// Terugval voor web en tests: de route als lijn op een donkere achtergrond. RouteMap.ios.tsx tekent een echte kaart.
import { memo, useMemo } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Polyline } from 'react-native-svg';

import { segments, type RidePoint } from '@/domain/ride';
import { colors } from '@/theme/tokens';

export interface RouteMapProps {
  points: RidePoint[];
  /** Live volgt de kaart je plek; anders staat de hele route in beeld, met start en eind. */
  live: boolean;
  style?: StyleProp<ViewStyle>;
}

/** Het vak waarin de route wordt getekend; de langste kant is SIZE lang, rondom PAD ruimte. */
const SIZE = 1000;
const PAD = 70;

function RouteMapView({ points, live, style }: RouteMapProps) {
  const label = live ? 'Kaart met je route en je plek' : 'Kaart van de hele route, met start en eind';
  const content = useMemo(() => draw(points, live), [points, live]);
  return (
    <View accessibilityRole="image" accessibilityLabel={label} style={[styles.root, style]}>
      {content}
    </View>
  );
}

/** Bezig tekent elke seconde opnieuw; de route alleen als zijn punten veranderen. */
export const RouteMap = memo(RouteMapView);

function draw(points: RidePoint[], live: boolean) {
  const lines = segments(points);
  const first = points[0];
  const last = points[points.length - 1];
  if (!first || !last) return null;
  // Lengte maal cos(breedte), zodat een graad oost even lang is als een graad noord.
  const k = Math.cos((first.lat * Math.PI) / 180);
  // Een lus in plaats van Math.min(...): een lange route kan de grens aan argumenten overschrijden.
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    const x = p.lon * k;
    const y = -p.lat;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const extent = Math.max(maxX - minX, maxY - minY, 1e-9);
  const scale = SIZE / extent;
  const at = (p: RidePoint) => ({ x: PAD + (p.lon * k - minX) * scale, y: PAD + (-p.lat - minY) * scale });
  const w = PAD * 2 + (maxX - minX) * scale;
  const h = PAD * 2 + (maxY - minY) * scale;
  const a = at(first);
  const b = at(last);
  return (
    <Svg width="100%" height="100%" viewBox={`0 0 ${w} ${h}`}>
      {lines.map((seg, i) => (
        <Polyline
          key={i}
          points={seg.map((p) => `${at(p).x},${at(p).y}`).join(' ')}
          fill="none"
          stroke={colors.yellow}
          strokeWidth={14}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
      {live ? (
        <Circle cx={b.x} cy={b.y} r={26} fill={colors.text} stroke={colors.yellow} strokeWidth={10} />
      ) : (
        <>
          <Circle cx={a.x} cy={a.y} r={26} fill={colors.text} stroke={colors.dark} strokeWidth={8} />
          <Circle cx={b.x} cy={b.y} r={26} fill={colors.yellow} stroke={colors.dark} strokeWidth={8} />
        </>
      )}
    </Svg>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: colors.dark, overflow: 'hidden' },
});
