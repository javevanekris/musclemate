import { parseDecimal } from '@/domain/format';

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

/** Uren met komma of punt ("7,5") naar minuten; 0 tot en met 24 uur is te veel of te weinig voor een doel. */
export function parseHours(text: string): number | null {
  const hours = parseDecimal(text);
  return hours !== null && hours > 0 && hours <= 16 ? Math.round(hours * 60) : null;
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
