import Svg, { Circle, Path } from 'react-native-svg';

import { colors } from '@/theme/tokens';

/** Vinkje in een lichte cirkel, zoals in B-Start en B-Health. */
export function CheckIcon({ size = 22 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx={12} cy={12} r={11} fill={colors.text} />
      <Path d="M7 12.5l3.2 3.2L17 9" fill="none" stroke={colors.dark} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
