import type { ReactNode } from 'react';

import { LineChart, type LineChartProps } from '@/ui';

import { Legend } from './Legend';
import { useCycleOverlay } from './overlay';

type Props = Omit<LineChartProps, 'bands' | 'marks' | 'times'> & {
  /** Tijdstip per waarde in milliseconden, oplopend. */
  times: number[];
  /** Wat direct onder de grafiek hoort, zoals de aslabels; de legenda komt daaronder. */
  children?: ReactNode;
};

/**
 * Een lijngrafiek buiten Gezondheid (gewicht, kracht) met de kuurperiodes als band erachter en de bloedafnames als
 * punten op de tijdlijn. Zit Gezondheid op slot, dan is het een gewone grafiek.
 */
export function CycleChart({ times, children, ...chart }: Props) {
  const overlay = useCycleOverlay(times);
  return (
    <>
      <LineChart {...chart} times={times} bands={overlay?.bands} marks={overlay?.marks} />
      {children}
      {overlay ? <Legend overlay={overlay} /> : null}
    </>
  );
}
