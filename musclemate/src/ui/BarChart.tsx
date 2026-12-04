import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';

import { colors, fonts } from '@/theme/tokens';

import { ChartFrame } from './ChartFrame';

export type BarChartBar = { label: string; value: number | null; highlight?: boolean };

export type BarChartProps = {
  /** value null: nog niets (geen staaf, wel het label). */
  bars: BarChartBar[];
  width: number;
  height: number;
  /** Doellijn (gestippeld) met label "doel" rechts. */
  goal?: number;
  color?: string;
  highlightColor?: string;
  /** Voorleestekst voor de grafiek. */
  label?: string;
};

const LABEL_AREA = 24;
const TOP = 12;
const GOAL_LABEL_SPACE = 40;
const MAX_BAR = 70;
const BAR_GAP = 14;

function positive(value: number | null): value is number {
  return value !== null && Number.isFinite(value) && value > 0;
}

/** Staven per dag of week met een doellijn (B-VoedingWeek, B-SlaapTrend). */
export function BarChart({
  bars,
  width,
  height,
  goal,
  color = colors.bar2,
  highlightColor = colors.yellow,
  label,
}: BarChartProps) {
  const goalValue = goal !== undefined && Number.isFinite(goal) ? goal : null;
  const max = Math.max(1, ...bars.map((b) => b.value).filter(positive), goalValue ?? 0);

  const baseline = height - LABEL_AREA + 0.5;
  const scaled = (v: number) => (v / max) * (baseline - TOP);

  const area = goalValue !== null ? width - GOAL_LABEL_SPACE : width;
  const slot = bars.length ? area / bars.length : area;
  const barWidth = Math.min(MAX_BAR, Math.max(4, slot - BAR_GAP));

  const goalY = goalValue !== null ? baseline - scaled(goalValue) : null;

  return (
    <ChartFrame label={label}>
      <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        {bars.map((bar, i) => {
          const center = slot * i + slot / 2;
          const h = positive(bar.value) ? scaled(bar.value) : 0;
          return (
            <G key={i}>
              {h > 0 ? (
                <Rect
                  x={center - barWidth / 2}
                  y={baseline - h}
                  width={barWidth}
                  height={h}
                  rx={2}
                  fill={bar.highlight ? highlightColor : color}
                />
              ) : null}
              <SvgText
                x={center}
                y={height - 7}
                textAnchor="middle"
                fontSize={12}
                fontFamily={bar.highlight ? fonts.body[600] : fonts.body[400]}
                fill={bar.highlight ? colors.text : colors.muted}
              >
                {bar.label}
              </SvgText>
            </G>
          );
        })}
        {goalY !== null ? (
          <>
            <Line
              x1={0}
              y1={goalY}
              x2={width - 32}
              y2={goalY}
              stroke={colors.text}
              strokeWidth={1}
              strokeDasharray="3 4"
            />
            <SvgText
              x={width}
              y={goalY + 4}
              textAnchor="end"
              fontSize={12}
              fontFamily={fonts.body[400]}
              fill={colors.text}
            >
              doel
            </SvgText>
          </>
        ) : null}
        <Line x1={0} y1={baseline} x2={width} y2={baseline} stroke={colors.track} strokeWidth={1} />
      </Svg>
    </ChartFrame>
  );
}
