import { useWindowDimensions } from 'react-native';

import { space } from '@/theme/tokens';

// Breedte van de ontwerpen (414 min 2 × 24); op bredere schermen niet breder.
const DESIGN_WIDTH = 366;

/** Breedte tussen de zijmarges, voor tekeningen als de halterstang en de grafieken. */
export function useContentWidth(): number {
  const { width } = useWindowDimensions();
  return Math.max(0, Math.min(DESIGN_WIDTH, width - 2 * space.side));
}
