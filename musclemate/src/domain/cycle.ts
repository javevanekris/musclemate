import { addDays, daysBetween, fromISODate, toISODate } from './dates';
import type { Compound, ID, Intake, ISODate, Phase } from './types';

/*
 * De app houdt bij wat je zelf invult. Er staat hier bewust geen lijst met middelen en geen doseeradvies.
 */

export const PHASES: readonly { phase: Phase; label: string }[] = [
  { phase: 'kuur', label: 'Kuur' },
  { phase: 'pct', label: 'PCT' },
  { phase: 'cruise', label: 'Cruise' },
];

export const phaseLabel = (phase: Phase): string => PHASES.find((p) => p.phase === phase)?.label ?? '';

/** Injectieplekken in de volgorde waarin de app ze voorstelt. */
export const SITES: readonly string[] = [
  'Bil links', 'Bil rechts', 'Bovenbeen links', 'Bovenbeen rechts', 'Schouder links', 'Schouder rechts', 'Buik links', 'Buik rechts',
];

/** De plek die het langst niet is gebruikt. Een plek die nog nooit is gebruikt gaat voor, in de volgorde van de lijst. */
export function nextSite(intakes: Intake[], sites: readonly string[] = SITES): string {
  const last = new Map<string, number>();
  for (const i of intakes) {
    if (i.site !== undefined) last.set(i.site, Math.max(last.get(i.site) ?? 0, Date.parse(i.at)));
  }
  return [...sites].sort((a, b) => (last.get(a) ?? 0) - (last.get(b) ?? 0))[0];
}

export function lastIntake(intakes: Intake[], compoundId: ID): Intake | null {
  const own = intakes.filter((i) => i.compoundId === compoundId);
  return own.length ? own.reduce((a, b) => (a.at >= b.at ? a : b)) : null;
}

/** Loopt het middel op deze dag: vanaf de startdatum tot en met de einddatum, of zonder einddatum voor onbepaalde tijd. */
export function isActive(c: Compound, today: ISODate): boolean {
  return c.start <= today && (c.end === undefined || c.end >= today);
}

/** Een aaneengesloten periode van één fase. `to` is de laatste dag; null betekent dat de periode nog loopt. */
export type CycleBand = { phase: Phase; from: ISODate; to: ISODate | null };

const nextDay = (iso: ISODate) => toISODate(addDays(fromISODate(iso), 1));

/** Perioden per fase, op startdatum. Middelen van dezelfde fase die overlappen of op elkaar aansluiten worden één periode. */
export function cycleBands(compounds: Compound[]): CycleBand[] {
  const bands: CycleBand[] = [];
  for (const { phase } of PHASES) {
    const own = compounds.filter((c) => c.phase === phase).sort((a, b) => a.start.localeCompare(b.start));
    let current: CycleBand | null = null;
    for (const c of own) {
      const to = c.end ?? null;
      if (current && (current.to === null || c.start <= nextDay(current.to))) {
        current.to = current.to === null || to === null ? null : to > current.to ? to : current.to;
      } else {
        current = { phase, from: c.start, to };
        bands.push(current);
      }
    }
  }
  return bands.sort((a, b) => a.from.localeCompare(b.from));
}

/** De laatste kuurperiode, of null zonder middel in de fase kuur. */
export function currentCycle(compounds: Compound[]): CycleBand | null {
  const cycles = cycleBands(compounds).filter((b) => b.phase === 'kuur');
  return cycles[cycles.length - 1] ?? null;
}

const BEFORE_DAYS = 7;
const AFTER_DAYS = 7;

/**
 * Voorstel voor de bloedafnames rond een kuur: een nulmeting een week voor de start, een meting halverwege en één een
 * week na afloop. Zonder einddatum alleen de nulmeting. Het zijn voorstellen; de datums pas je zelf aan.
 */
export function drawPlan(cycle: CycleBand): { date: ISODate; label: string }[] {
  const start = fromISODate(cycle.from);
  const plan = [{ date: toISODate(addDays(start, -BEFORE_DAYS)), label: 'Nulmeting' }];
  if (cycle.to === null) return plan;
  const length = daysBetween(cycle.from, cycle.to);
  return [
    ...plan,
    { date: toISODate(addDays(start, Math.round(length / 2))), label: 'Halverwege de kuur' },
    { date: toISODate(addDays(fromISODate(cycle.to), AFTER_DAYS)), label: 'Na de kuur' },
  ];
}
