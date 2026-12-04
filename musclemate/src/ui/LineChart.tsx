import Svg, { Circle, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';

import { colors, fonts } from '@/theme/tokens';

import { ChartFrame } from './ChartFrame';
import { timeToX } from './chartTime';
import { decimal } from './decimal';

/** Een periode als gekleurd vlak achter de lijn. `to` null: de periode loopt nog. Tijden in milliseconden. */
export type ChartBand = { from: number; to: number | null; color: string };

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
  /** Tweede lijn op dezelfde plekken, gedempt (de onderdruk bij bloeddruk). Even lang als values. */
  second?: number[];
  /** Per waarde: buiten het bereik, dan een rode stip. Even lang als values. */
  alerts?: boolean[];
  /** Bereik als licht vlak achter de lijn. Met alleen een bovengrens loopt het vlak tot onderaan, en andersom. */
  zone?: { low?: number; high?: number };
  /** Tijdstip per waarde in milliseconden, oplopend. Nodig voor bands en marks. */
  times?: number[];
  bands?: ChartBand[];
  /** Tijdstippen die als punt op de basislijn komen, zoals bloedafnames. */
  marks?: number[];
};

const PAD_X = 10;
const PAD_TOP = 10;
const PAD_BOTTOM = 12;
const DOT = 5.5;
// Met een verwachting beslaat de gemeten lijn ongeveer twee derde van de breedte (B-ProgressieDetail).
const MEASURED_SHARE = 0.65;
const BAND_OPACITY = 0.14;
const ZONE_OPACITY = 0.07;

/** Verloop als lijn met een gele stip op de laatste meting (B-Progressie, B-ProgressieDetail). */
export function LineChart({ values, width, height, goal, forecastTo, label, second, alerts, zone, times, bands, marks }: LineChartProps) {
  // Een waarde die geen getal is valt weg, met alles wat op dezelfde plek hoort.
  const kept = values.map((_, i) => i).filter((i) => Number.isFinite(values[i]));
  const points = kept.map((i) => values[i]);
  const lower = second ? kept.map((i) => second[i]).filter(Number.isFinite) : [];
  const goalValue = goal !== undefined && Number.isFinite(goal) ? goal : null;
  const forecastValue = forecastTo !== undefined && Number.isFinite(forecastTo) ? forecastTo : null;
  const all = [
    ...points,
    ...lower,
    ...(goalValue !== null ? [goalValue] : []),
    ...(forecastValue !== null ? [forecastValue] : []),
    ...(zone?.low !== undefined ? [zone.low] : []),
    ...(zone?.high !== undefined ? [zone.high] : []),
  ];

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

  const xs = points.map((_, i) => x(i));
  const coords = points.map((v, i) => `${xs[i]},${y(v)}`).join(' ');
  const lowerCoords = lower.length === points.length ? lower.map((v, i) => `${xs[i]},${y(v)}`).join(' ') : null;
  const last = points.length ? { cx: xs[points.length - 1], cy: y(points[points.length - 1]) } : null;
  const lastAlert = alerts ? alerts[kept[kept.length - 1]] === true : false;
  const goalY = goalValue !== null ? y(goalValue) : null;

  const pointTimes = times ? kept.map((i) => times[i]) : null;
  const timed = pointTimes !== null && pointTimes.length > 0 && pointTimes.every(Number.isFinite);
  const at = (t: number) => timeToX(pointTimes as number[], xs, t, 0, width);
  const bandRects = timed
    ? (bands ?? []).flatMap((b) => {
        const from = at(b.from);
        const to = b.to === null ? width : at(b.to);
        return to - from >= 1 ? [{ x: from, width: to - from, color: b.color }] : [];
      })
    : [];
  const first = timed ? (pointTimes as number[])[0] : 0;
  const final = timed ? (pointTimes as number[])[points.length - 1] : 0;
  const markXs = timed ? (marks ?? []).filter((t) => t >= first && t <= final).map(at) : [];

  const zoneTop = zone?.high !== undefined ? y(zone.high) : 0;
  const zoneBottom = zone?.low !== undefined ? y(zone.low) : baseline;

  return (
    <ChartFrame label={label}>
      <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        {bandRects.map((b, i) => (
          <Rect key={`band-${i}`} x={b.x} y={0} width={b.width} height={baseline} fill={b.color} opacity={BAND_OPACITY} />
        ))}
        {zone && (zone.low !== undefined || zone.high !== undefined) ? (
          <Rect x={0} y={zoneTop} width={width} height={Math.max(0, zoneBottom - zoneTop)} fill={colors.text} opacity={ZONE_OPACITY} />
        ) : null}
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
        {lowerCoords && lower.length > 1 ? (
          <Polyline points={lowerCoords} fill="none" stroke={colors.muted} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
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
        {markXs.map((cx, i) => (
          <Circle key={`mark-${i}`} cx={cx} cy={baseline - 0.5} r={3.5} fill={colors.text} />
        ))}
        {alerts
          ? kept.map((source, i) =>
              alerts[source] && i < points.length - 1 ? (
                <Circle key={`alert-${i}`} cx={xs[i]} cy={y(points[i])} r={4.5} fill={colors.alert} />
              ) : null,
            )
          : null}
        {lowerCoords ? <Circle cx={xs[points.length - 1]} cy={y(lower[lower.length - 1])} r={4} fill={colors.muted} /> : null}
        {last ? <Circle cx={last.cx} cy={last.cy} r={DOT} fill={lastAlert ? colors.alert : colors.yellow} /> : null}
      </Svg>
    </ChartFrame>
  );
}
