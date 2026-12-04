import Svg, { Circle, Rect, Text as SvgText } from 'react-native-svg';

import { decimal } from '@/domain/format';
import type { Segments } from '@/domain/types';
import { colors, fonts } from '@/theme/tokens';
import { ChartFrame } from '@/ui/ChartFrame';

const W = 366;
const H = 250;

/** B-Lichaam: een figuur met de spiermassa per lichaamsdeel, alleen voor metingen met segmenten. */
export function BodyFigure({ segments }: { segments: Segments }) {
  const parts = [
    ['Arm links', segments.armLeftKg],
    ['Arm rechts', segments.armRightKg],
    ['Romp', segments.trunkKg],
    ['Been links', segments.legLeftKg],
    ['Been rechts', segments.legRightKg],
  ] as const;
  const label = `Spiermassa per lichaamsdeel. ${parts.map(([name, v]) => `${name} ${decimal(v, 1)} kg`).join(', ')}.`;
  const text = (name: string, value: number, x: number, y: number, anchor: 'start' | 'middle' | 'end') => (
    <>
      <SvgText x={x} y={y} textAnchor={anchor} fill={colors.muted} fontSize={13} fontFamily={fonts.body[400]}>
        {name}
      </SvgText>
      <SvgText x={x} y={y + 22} textAnchor={anchor} fill={colors.text} fontSize={18} fontFamily={fonts.body[600]}>
        {`${decimal(value, 1)} kg`}
      </SvgText>
    </>
  );
  return (
    <ChartFrame label={label}>
      <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
        <Circle cx={183} cy={22} r={16} fill={colors.raised} />
        <Rect x={149} y={46} width={68} height={100} rx={10} fill={colors.raised} />
        <Rect x={119} y={48} width={22} height={94} rx={10} fill={colors.raised} />
        <Rect x={225} y={48} width={22} height={94} rx={10} fill={colors.raised} />
        <Rect x={151} y={154} width={30} height={92} rx={10} fill={colors.raised} />
        <Rect x={185} y={154} width={30} height={92} rx={10} fill={colors.raised} />
        {text('Romp', segments.trunkKg, 183, 92, 'middle')}
        {text('Arm links', segments.armLeftKg, 106, 72, 'end')}
        {text('Arm rechts', segments.armRightKg, 260, 72, 'start')}
        {text('Been links', segments.legLeftKg, 138, 188, 'end')}
        {text('Been rechts', segments.legRightKg, 228, 188, 'start')}
      </Svg>
    </ChartFrame>
  );
}
