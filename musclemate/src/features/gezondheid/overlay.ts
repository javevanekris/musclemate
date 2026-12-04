import { useMedical } from '@/data';
import { cycleBands, PHASES, phaseLabel } from '@/domain/cycle';
import { addDays, fromISODate } from '@/domain/dates';
import type { Compound, LabDraw, Phase } from '@/domain/types';
import { colors } from '@/theme/tokens';
import type { ChartBand } from '@/ui';

import { useRevealed } from './lock';

export const PHASE_COLOR: Record<Phase, string> = { kuur: colors.yellow, pct: colors.sleep, cruise: colors.muted };

export type Overlay = {
  bands: ChartBand[];
  marks: number[];
  /** Wat er in de legenda hoort: de fasen die in beeld zijn, en of er afnames in beeld zijn. */
  legend: { label: string; color: string }[];
  draws: boolean;
};

/**
 * Kuurperiodes en bloedafnames voor een grafiek die loopt van `from` tot `to` (milliseconden). Alleen wat binnen dat
 * venster valt telt mee; null als er niets te tonen is.
 */
export function overlayFor(compounds: Compound[], labs: LabDraw[], from: number, to: number): Overlay | null {
  const inView = cycleBands(compounds)
    .map((b) => ({
      phase: b.phase,
      from: fromISODate(b.from).getTime(),
      // De einddatum hoort nog bij de periode.
      to: b.to === null ? null : addDays(fromISODate(b.to), 1).getTime(),
    }))
    .filter((b) => b.from < to && (b.to === null || b.to > from));
  const marks = labs.map((d) => fromISODate(d.date).getTime()).filter((t) => t >= from && t <= to);
  if (inView.length === 0 && marks.length === 0) return null;
  const phases = PHASES.filter((p) => inView.some((b) => b.phase === p.phase));
  return {
    bands: inView.map((b) => ({ from: b.from, to: b.to, color: PHASE_COLOR[b.phase] })),
    marks,
    legend: phases.map((p) => ({ label: phaseLabel(p.phase), color: PHASE_COLOR[p.phase] })),
    draws: marks.length > 0,
  };
}

/**
 * Hetzelfde voor een scherm buiten Gezondheid, zoals het gewichtsverloop. Zolang Gezondheid op slot zit komt er
 * niets: een kuurperiode in een grafiek zou anders het slot omzeilen.
 */
export function useCycleOverlay(times: number[]): Overlay | null {
  const compounds = useMedical((s) => s.compounds);
  const labs = useMedical((s) => s.labs);
  const revealed = useRevealed();
  if (!revealed || times.length < 2) return null;
  return overlayFor(compounds, labs, times[0], times[times.length - 1]);
}
