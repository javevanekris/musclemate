import type { ISODate, LabDraw, LabValue, PlannedDraw } from './types';

export type Marker = { key: string; name: string; unit: string };

/**
 * De vaste lijst om snel in te vullen. De eenheid is een voorstel dat je per uitslag kunt aanpassen. Er staan bewust
 * geen referentiebereiken bij: labs verschillen, dus het bereik komt van je eigen uitslag.
 */
export const MARKERS: readonly Marker[] = [
  { key: 'hematocriet', name: 'Hematocriet', unit: 'L/L' },
  { key: 'hemoglobine', name: 'Hemoglobine', unit: 'mmol/L' },
  { key: 'testosteron', name: 'Testosteron totaal', unit: 'nmol/L' },
  { key: 'testosteron-vrij', name: 'Testosteron vrij', unit: 'pmol/L' },
  { key: 'oestradiol', name: 'Oestradiol', unit: 'pmol/L' },
  { key: 'lh', name: 'LH', unit: 'U/L' },
  { key: 'fsh', name: 'FSH', unit: 'U/L' },
  { key: 'prolactine', name: 'Prolactine', unit: 'mU/L' },
  { key: 'alt', name: 'ALT', unit: 'U/L' },
  { key: 'ast', name: 'AST', unit: 'U/L' },
  { key: 'ggt', name: 'GGT', unit: 'U/L' },
  { key: 'hdl', name: 'HDL', unit: 'mmol/L' },
  { key: 'ldl', name: 'LDL', unit: 'mmol/L' },
  { key: 'triglyceriden', name: 'Triglyceriden', unit: 'mmol/L' },
  { key: 'creatinine', name: 'Creatinine', unit: 'µmol/L' },
  { key: 'egfr', name: 'eGFR', unit: 'ml/min' },
  { key: 'psa', name: 'PSA', unit: 'µg/L' },
];

export const HEMATOCRIT = 'hematocriet';

/** Sleutel van een waarde die je zelf toevoegt: 'eigen:vitamine-d'. */
export function customKey(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `eigen:${slug}`;
}

/** onbekend: de uitslag had geen bereik. */
export type RangeState = 'laag' | 'hoog' | 'binnen' | 'onbekend';

/** Waar een waarde staat tegenover het bereik van zijn eigen uitslag. De grenzen zelf horen bij het bereik. */
export function rangeState(v: Pick<LabValue, 'value' | 'low' | 'high'>): RangeState {
  if (v.low !== undefined && v.value < v.low) return 'laag';
  if (v.high !== undefined && v.value > v.high) return 'hoog';
  return v.low === undefined && v.high === undefined ? 'onbekend' : 'binnen';
}

export const outOfRange = (v: Pick<LabValue, 'value' | 'low' | 'high'>): boolean => {
  const state = rangeState(v);
  return state === 'laag' || state === 'hoog';
};

/** `drawId` is de afname waar het punt uit komt; twee afnames op één dag hebben dezelfde `date`. */
export type MarkerPoint = { drawId: string; date: ISODate; value: LabValue; state: RangeState };

const byDate = (labs: LabDraw[]) => [...labs].sort((a, b) => a.date.localeCompare(b.date));

/** Alle uitslagen van één waarde, oudste eerst. */
export function markerSeries(labs: LabDraw[], key: string): MarkerPoint[] {
  return byDate(labs).flatMap((draw) => {
    const value = draw.values.find((v) => v.key === key);
    return value ? [{ drawId: draw.id, date: draw.date, value, state: rangeState(value) }] : [];
  });
}

export type MarkerSummary = { key: string; name: string; latest: MarkerPoint; count: number };

/** Elke waarde waar een uitslag van is, met de laatste uitslag. Eerst de vaste lijst in haar volgorde, dan eigen waarden. */
export function markerSummaries(labs: LabDraw[]): MarkerSummary[] {
  const keys = new Set(labs.flatMap((d) => d.values.map((v) => v.key)));
  const fixed = MARKERS.map((m) => m.key).filter((k) => keys.has(k));
  const custom = [...keys].filter((k) => !MARKERS.some((m) => m.key === k)).sort();
  return [...fixed, ...custom].map((key) => {
    const series = markerSeries(labs, key);
    const latest = series[series.length - 1];
    return { key, name: latest.value.name, latest, count: series.length };
  });
}

/** De laatste hematocriet als die boven het bereik van zijn uitslag ligt, anders null. */
export function hematocritAlert(labs: LabDraw[]): MarkerPoint | null {
  const series = markerSeries(labs, HEMATOCRIT);
  const latest = series[series.length - 1];
  return latest && latest.state === 'hoog' ? latest : null;
}

export const outOfRangeCount = (draw: LabDraw): number => draw.values.filter(outOfRange).length;

/** Geplande afnames waarvan de dag voorbij is, oudste eerst. */
export function overdueDraws(planned: PlannedDraw[], today: ISODate): PlannedDraw[] {
  return planned.filter((p) => p.date < today).sort((a, b) => a.date.localeCompare(b.date));
}

/** De eerstvolgende geplande afname, vandaag telt mee. */
export function upcomingDraw(planned: PlannedDraw[], today: ISODate): PlannedDraw | null {
  return planned.filter((p) => p.date >= today).sort((a, b) => a.date.localeCompare(b.date))[0] ?? null;
}
