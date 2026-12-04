import { StyleSheet, View } from 'react-native';
import Svg, { Ellipse, G, Line, Path, Text as SvgText } from 'react-native-svg';

import { decimal } from '@/domain/format';
import type { Segments } from '@/domain/types';
import { colors, fonts } from '@/theme/tokens';
import { useContentWidth } from '@/ui';
import { ChartFrame } from '@/ui/ChartFrame';

const W = 366;
const H = 292;
/** Midden van het figuur en van de twee kolommen met tekst ernaast. */
const CENTER = W / 2;
const LEFT = 58;
const RIGHT = W - LEFT;

const PARTS: readonly (readonly [string, keyof Segments])[] = [
  ['Arm links', 'armLeftKg'],
  ['Arm rechts', 'armRightKg'],
  ['Romp', 'trunkKg'],
  ['Been links', 'legLeftKg'],
  ['Been rechts', 'legRightKg'],
];

// Het silhouet in vijf losse delen, zoals de weegschaal ze meet. Arm en been zijn voor de linkerkant getekend en
// worden voor de rechterkant gespiegeld.
const TRUNK =
  'M177 41 L177 47 C172 52 161 53 152 56 C148 58 146 63 147 70 C148 82 149 92 151 100 C153 108 157 114 157 122 ' +
  'C157 132 153 140 153 150 C162 154 172 157 183 158 C194 157 204 154 213 150 C213 140 209 132 209 122 ' +
  'C209 114 213 108 215 100 C217 92 218 82 219 70 C220 63 218 58 214 56 C205 53 194 52 189 47 L189 41 Z';
const ARM =
  'M147 57 C140 54 131 58 129 68 C127 84 126 96 124 108 C121 122 117 136 114 150 C112 158 110 166 112 172 ' +
  'C114 177 120 176 122 170 C124 163 125 157 126 152 C131 138 136 124 138 110 C141 98 143 84 144 72 ' +
  'C144.5 66 146 61 147 57 Z';
const LEG =
  'M153 155 C150 176 152 196 158 213 C155 228 156 248 162 265 C161 270 158 274 159 277 C160 280 166 280 170 280 ' +
  'L175 280 C179 280 180 277 178 273 L175 265 C179 248 180 228 178 213 C181 196 182 178 181 162 ' +
  'C172 161 162 159 153 155 Z';
const MIRROR = `matrix(-1 0 0 1 ${W} 0)`;

/**
 * B-Lichaam: een figuur met de spiermassa per lichaamsdeel, alleen voor metingen met segmenten. Met `fat` staat het
 * vet van elk deel er in het klein onder. Het figuur staat in het midden en krimpt mee op een smal scherm.
 */
export function BodyFigure({ segments, fat }: { segments: Segments; fat?: Segments }) {
  const width = Math.min(W, useContentWidth());
  const label = fat
    ? `Spiermassa en vet per lichaamsdeel. ${PARTS.map(([name, key]) => `${name} ${decimal(segments[key], 1)} kg spier en ${decimal(fat[key], 1)} kg vet`).join(', ')}.`
    : `Spiermassa per lichaamsdeel. ${PARTS.map(([name, key]) => `${name} ${decimal(segments[key], 1)} kg`).join(', ')}.`;

  // Een blok tekst, gecentreerd rond x, met de waarde op hoogte y.
  const part = (name: string, key: keyof Segments, x: number, y: number, small = false) => (
    <>
      <SvgText x={x} y={y - (small ? 19 : 22)} textAnchor="middle" fill={colors.muted} fontSize={13} fontFamily={fonts.body[400]}>
        {name}
      </SvgText>
      <SvgText x={x} y={y} textAnchor="middle" fill={colors.text} fontSize={small ? 16 : 18} fontFamily={fonts.body[600]}>
        {`${decimal(segments[key], 1)} kg`}
      </SvgText>
      {fat ? (
        <SvgText x={x} y={y + (small ? 16 : 18)} textAnchor="middle" fill={colors.muted} fontSize={small ? 12 : 13} fontFamily={fonts.body[400]}>
          {`vet ${decimal(fat[key], 1)} kg`}
        </SvgText>
      ) : null}
    </>
  );
  // Een dun lijntje van de tekst naar het lichaamsdeel waar die bij hoort.
  const pointer = (fromX: number, toX: number, y: number) => (
    <Line x1={fromX} y1={y} x2={toX} y2={y} stroke={colors.track} strokeWidth={1} />
  );

  const limbY = fat ? 0 : 6;
  return (
    <ChartFrame label={label}>
      <View style={styles.center}>
        <Svg width={width} height={(width * H) / W} viewBox={`0 0 ${W} ${H}`}>
          <Ellipse cx={CENTER} cy={25} rx={14} ry={17} fill={colors.raised} />
          <Path d={TRUNK} fill={colors.raised} />
          <Path d={ARM} fill={colors.raised} />
          <Path d={LEG} fill={colors.raised} />
          <G transform={MIRROR}>
            <Path d={ARM} fill={colors.raised} />
            <Path d={LEG} fill={colors.raised} />
          </G>

          {pointer(100, 122, 92)}
          {pointer(W - 100, W - 122, 92)}
          {pointer(100, 149, 214)}
          {pointer(W - 100, W - 149, 214)}

          {part('Romp', 'trunkKg', CENTER, 94 + limbY, true)}
          {part('Arm links', 'armLeftKg', LEFT, 92 + limbY)}
          {part('Arm rechts', 'armRightKg', RIGHT, 92 + limbY)}
          {part('Been links', 'legLeftKg', LEFT, 214 + limbY)}
          {part('Been rechts', 'legRightKg', RIGHT, 214 + limbY)}
        </Svg>
      </View>
    </ChartFrame>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center' },
});
