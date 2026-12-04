import { daysBetween } from '@/domain/dates';
import { decimal } from '@/domain/format';
import type { RangeState } from '@/domain/labs';
import type { ISODate, LabValue } from '@/domain/types';

export type Tab = 'bloedwaarden' | 'bloeddruk' | 'kuur';

export const TABS: readonly { tab: Tab; label: string }[] = [
  { tab: 'bloedwaarden', label: 'Bloedwaarden' },
  { tab: 'bloeddruk', label: 'Bloeddruk' },
  { tab: 'kuur', label: 'Kuur' },
];

export const isTab = (text: unknown): text is Tab => TABS.some((t) => t.tab === text);

/** "0,47 L/L"; zonder eenheid alleen het getal. */
export const valueText = (v: Pick<LabValue, 'value' | 'unit'>): string => `${decimal(v.value)} ${v.unit}`.trim();

/** Het bereik van een uitslag: "0,40 tot 0,50", "tot 45", "vanaf 90", of null zonder bereik. */
export function rangeText(v: Pick<LabValue, 'low' | 'high'>): string | null {
  if (v.low !== undefined && v.high !== undefined) return `${decimal(v.low)} tot ${decimal(v.high)}`;
  if (v.high !== undefined) return `tot ${decimal(v.high)}`;
  return v.low !== undefined ? `vanaf ${decimal(v.low)}` : null;
}

export const STATE_TEXT: Record<RangeState, string> = {
  laag: 'onder het bereik',
  hoog: 'boven het bereik',
  binnen: 'binnen het bereik',
  onbekend: 'geen bereik ingevuld',
};

export const pressureText = (p: { systolic: number; diastolic: number }): string => `${p.systolic}/${p.diastolic}`;

/** Een dag tegenover vandaag: "vandaag", "morgen", "over 5 dagen", "gisteren", "12 dagen geleden". */
export function whenText(date: ISODate, today: ISODate): string {
  const days = daysBetween(today, date);
  if (days === 0) return 'vandaag';
  if (days === 1) return 'morgen';
  if (days === -1) return 'gisteren';
  return days > 0 ? `over ${days} dagen` : `${-days} dagen geleden`;
}

/** Tijd uit een invoerveld: "8:05", "08.05" of "0805" worden uren en minuten; anders null. */
export function parseTime(text: string): { hours: number; minutes: number } | null {
  const m = /^(\d{1,2})[:.]?(\d{2})$/.exec(text.trim());
  if (!m) return null;
  const [hours, minutes] = [Number(m[1]), Number(m[2])];
  return hours <= 23 && minutes <= 59 ? { hours, minutes } : null;
}
