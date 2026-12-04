import Svg, { Rect, Text as SvgText } from 'react-native-svg';

import { colors, fonts } from '@/theme/tokens';
import { ChartFrame } from '@/ui/ChartFrame';

const HEIGHT = 44;
const FROM_HOUR = 22;
const SPAN_MIN = 10 * 60; // 22:00 tot 08:00
const TICKS = [22, 0, 2, 4, 6, 8];

const minutesFrom22 = (iso: string) => {
  const d = new Date(iso);
  const m = d.getHours() * 60 + d.getMinutes() - FROM_HOUR * 60;
  return m < -12 * 60 ? m + 1440 : m;
};

/** B-Slaap: de nacht als balk op een tijdlijn van 22 tot 8 uur. */
export function NightTimeline({ bedAt, wakeAt, bedText, wakeText, width }: { bedAt: string; wakeAt: string; bedText: string; wakeText: string; width: number }) {
  const x = (minutes: number) => (Math.min(SPAN_MIN, Math.max(0, minutes)) / SPAN_MIN) * width;
  const start = x(minutesFrom22(bedAt));
  const end = x(minutesFrom22(wakeAt));
  return (
    <ChartFrame label={`In bed van ${bedText} tot ${wakeText} op een tijdlijn van 22 tot 8 uur`}>
      <Svg width={width} height={HEIGHT} viewBox={`0 0 ${width} ${HEIGHT}`}>
        <Rect x={0} y={6} width={width} height={14} rx={2} fill={colors.line} />
        {end > start ? <Rect x={start} y={6} width={end - start} height={14} rx={2} fill={colors.sleep} /> : null}
        {TICKS.map((hour, i) => {
          const tx = (i / (TICKS.length - 1)) * width;
          return (
            <SvgText
              key={hour}
              x={tx}
              y={38}
              textAnchor={i === 0 ? 'start' : i === TICKS.length - 1 ? 'end' : 'middle'}
              fontSize={12}
              fontFamily={fonts.body[400]}
              fill={colors.muted}
            >
              {String(hour).padStart(2, '0')}
            </SvgText>
          );
        })}
      </Svg>
    </ChartFrame>
  );
}
