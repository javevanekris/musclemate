import { parseDecimal } from '@/domain/format';

import { parseWeight } from '../lichaam/body';

/**
 * Een heel getal uit getypte tekst. "2500" en "2.500" (punt als duizendtal, zoals in de app) zijn 2500;
 * "2,5", "2.5" en andere onzin geven null.
 */
export function parseWhole(text: string): number | null {
  const t = text.trim();
  if (/^\d+$/.test(t)) return Number(t);
  if (/^\d{1,3}(\.\d{3})+$/.test(t)) return Number(t.replace(/\./g, ''));
  return null;
}

/**
 * Uren met komma of punt ("7,5") naar minuten, afgerond op 0,1 uur (6 minuten): zo is de bewaarde waarde dezelfde als
 * de getoonde ("7,8"). Meer dan 16 uur of minder dan 0,05 uur is geen doel.
 */
export function parseHours(text: string): number | null {
  const hours = parseDecimal(text);
  if (hours === null || hours > 16) return null;
  const minutes = Math.round(hours * 10) * 6;
  return minutes > 0 ? minutes : null;
}

/** Rusttijd als "2:30" of als seconden ("90"); 10 tot 900 seconden. */
export function parseRest(text: string): number | null {
  const t = text.trim();
  const clock = /^(\d{1,2}):([0-5]\d)$/.exec(t);
  const seconds = clock ? Number(clock[1]) * 60 + Number(clock[2]) : /^\d+$/.test(t) ? Number(t) : null;
  return seconds !== null && seconds >= 10 && seconds <= 900 ? seconds : null;
}

/** 120 wordt "2:00". */
export function restText(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

/** Uitkomst van een regel: de waarde om te bewaren, of de Nederlandse foutmelding. */
export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

export const GOAL_WEIGHT_ERROR = 'Vul een gewicht in kg in';
export const PER_WEEK_ERROR = 'Vul een getal van 1 tot 14 in';

/** Doelgewicht: lege tekst betekent geen doel (null), anders een gewicht van 20 tot 400 kg met komma of punt. */
export function parseGoalWeight(text: string): Parsed<number | null> {
  if (text.trim() === '') return { ok: true, value: null };
  const kg = parseWeight(text);
  return kg === null ? { ok: false, error: GOAL_WEIGHT_ERROR } : { ok: true, value: kg };
}

/** Trainingen per week: een heel getal van 1 tot 14. */
export function parseTrainingsPerWeek(text: string): Parsed<number> {
  const n = parseWhole(text);
  return n === null || n < 1 || n > 14 ? { ok: false, error: PER_WEEK_ERROR } : { ok: true, value: n };
}

/** Maakt van een regel de `onCommit` van een NumberRow: bewaart bij een geldige waarde, meldt anders false. */
export function commitWith<T>(parse: (text: string) => Parsed<T>, store: (value: T) => void): (text: string) => boolean {
  return (text) => {
    const result = parse(text);
    if (!result.ok) return false;
    store(result.value);
    return true;
  };
}
