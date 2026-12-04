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

/** Begin en eind van de nacht in minuten vanaf 22:00, begrensd op de tijdlijn van 22 tot 8 uur. */
export function nightSpan(bedAt: string, wakeAt: string): { from: number; to: number } {
  const from = minutesFrom22(bedAt);
  let to = minutesFrom22(wakeAt);
  // Opstaan na 10 uur viel vóór het begin van de tijdlijn, waardoor de balk verdween.
  if (to < from) to += 1440;
  const clamp = (minutes: number) => Math.min(SPAN_MIN, Math.max(0, minutes));
  return { from: clamp(from), to: clamp(to) };
}

/** B-Slaap: de nacht als balk op een tijdlijn van 22 tot 8 uur. */
export function NightTimeline({ bedAt, wakeAt, bedText, wakeText, width }: { bedAt: string; wakeAt: string; bedText: string; wakeText: string; width: number }) {
  const span = nightSpan(bedAt, wakeAt);
  const start = (span.from / SPAN_MIN) * width;
  const end = (span.to / SPAN_MIN) * width;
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
