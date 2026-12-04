import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';

import { colors, fonts } from '@/theme/tokens';

import { ChartFrame } from './ChartFrame';
import { decimal } from './decimal';

export type LineChartProps = {
  values: number[];
  width: number;
  height: number;
  /** Doellijn (gestippeld) met label "doel …". */
  goal?: number;
  /** Verwachte eindwaarde: gele stippellijn van het laatste punt naar de rechterrand. */
  forecastTo?: number;
  /** Voorleestekst voor de grafiek. */
  label?: string;
};

const PAD_X = 10;
const PAD_TOP = 10;
const PAD_BOTTOM = 12;
const DOT = 5.5;
// Met een verwachting beslaat de gemeten lijn ongeveer twee derde van de breedte (B-ProgressieDetail).
const MEASURED_SHARE = 0.65;

/** Verloop als lijn met een gele stip op de laatste meting (B-Progressie, B-ProgressieDetail). */
export function LineChart({ values, width, height, goal, forecastTo, label }: LineChartProps) {
  const points = values.filter(Number.isFinite);
  const goalValue = goal !== undefined && Number.isFinite(goal) ? goal : null;
  const forecastValue = forecastTo !== undefined && Number.isFinite(forecastTo) ? forecastTo : null;
  const all = [...points, ...(goalValue !== null ? [goalValue] : []), ...(forecastValue !== null ? [forecastValue] : [])];

  let min = all.length ? Math.min(...all) : 0;
  let max = all.length ? Math.max(...all) : 1;
  if (max === min) {
    min -= 1;
    max += 1;
  }

  const baseline = height - 3.5;
  const top = PAD_TOP;
  const bottom = baseline - PAD_BOTTOM;
  const y = (v: number) => top + ((max - v) / (max - min)) * (bottom - top);

  const left = PAD_X;
  const right = width - PAD_X;
  const lastX = forecastValue !== null ? left + (right - left) * MEASURED_SHARE : right;
  const x = (i: number) => (points.length === 1 ? lastX : left + (i * (lastX - left)) / (points.length - 1));

  const coords = points.map((v, i) => `${x(i)},${y(v)}`).join(' ');
  const last = points.length ? { cx: x(points.length - 1), cy: y(points[points.length - 1]) } : null;
  const goalY = goalValue !== null ? y(goalValue) : null;

  return (
    <ChartFrame label={label}>
      <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        <Line x1={0} y1={baseline} x2={width} y2={baseline} stroke={colors.track} strokeWidth={1} />
        {goalValue !== null && goalY !== null ? (
          <>
            <Line
              x1={0}
              y1={goalY}
              x2={width}
              y2={goalY}
              stroke={colors.text}
              strokeWidth={1.5}
              strokeDasharray="4 4"
            />
            <SvgText
              x={PAD_X}
              y={goalY > 24 ? goalY - 7 : goalY + 18}
              fill={colors.text}
              fontSize={14}
              fontFamily={fonts.body[400]}
            >
              {`doel ${decimal(goalValue, 1)}`}
            </SvgText>
          </>
        ) : null}
        {forecastValue !== null && last ? (
          <Line
            x1={last.cx}
            y1={last.cy}
            x2={right}
            y2={y(forecastValue)}
            stroke={colors.yellow}
            strokeWidth={2.5}
            strokeDasharray="6 5"
          />
        ) : null}
        {points.length > 1 ? (
          <Polyline
            points={coords}
            fill="none"
            stroke={colors.text}
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : null}
        {last ? <Circle cx={last.cx} cy={last.cy} r={DOT} fill={colors.yellow} /> : null}
      </Svg>
    </ChartFrame>
  );
}
