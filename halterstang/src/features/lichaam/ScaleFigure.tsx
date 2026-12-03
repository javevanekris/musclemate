import Svg, { Rect, Path } from 'react-native-svg';

import { colors } from '@/theme/tokens';
import { ChartFrame } from '@/ui/ChartFrame';

const BODY = '#34373B';

/** B-Wegen: de weegschaal met handgreep en de contactvlakken waar je op staat en die je vasthoudt. */
export function ScaleFigure({ width }: { width: number }) {
  return (
    <ChartFrame label="Weegschaal met handgreep">
      <Svg width={width} height={226} viewBox="0 0 366 226">
        <Path d="M183 40V80" stroke={colors.stang} strokeWidth={2} />
        <Rect x={93} y={10} width={180} height={30} rx={15} fill={BODY} stroke={colors.stang} strokeWidth={1.5} />
        <Rect x={105} y={16} width={22} height={18} rx={4} fill={colors.yellow} />
        <Rect x={133} y={16} width={22} height={18} rx={4} fill={colors.yellow} />
        <Rect x={211} y={16} width={22} height={18} rx={4} fill={colors.yellow} />
        <Rect x={239} y={16} width={22} height={18} rx={4} fill={colors.yellow} />
        <Rect x={83} y={80} width={200} height={140} rx={16} fill={BODY} stroke={colors.stang} strokeWidth={1.5} />
        <Rect x={153} y={90} width={60} height={20} rx={4} fill={colors.dark} />
        <Rect x={103} y={120} width={56} height={38} rx={8} fill={colors.yellow} />
        <Rect x={103} y={166} width={56} height={42} rx={8} fill={colors.yellow} />
        <Rect x={207} y={120} width={56} height={38} rx={8} fill={colors.yellow} />
        <Rect x={207} y={166} width={56} height={42} rx={8} fill={colors.yellow} />
      </Svg>
    </ChartFrame>
  );
}
