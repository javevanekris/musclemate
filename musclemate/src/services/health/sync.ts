import { addDays, toISODate } from '@/domain/dates';
import { minuteKey } from '@/domain/weight';
import type { SleepNight, WeightEntry } from '@/domain/types';

import type { HealthService } from './types';

/** Zoveel dagen terug worden nachten en gewichten uit Apple Health gehaald. */
export const SYNC_DAYS = 28;

/**
 * Nachten om over te nemen: nieuw of een gewijzigde Health-nacht. Een handmatige nacht op dezelfde datum blijft altijd
 * staan.
 */
export function nightsToImport(existing: SleepNight[], incoming: SleepNight[]): SleepNight[] {
  const byDate = new Map(existing.map((n) => [n.date, n]));
  return incoming.filter((n) => {
    const own = byDate.get(n.date);
    if (!own) return true;
    if (own.source !== 'health') return false;
    return own.minutes !== n.minutes || own.bedAt !== n.bedAt || own.wakeAt !== n.wakeAt;
  });
}

export { minuteKey };

/**
 * Gewichten om over te nemen: niet als ze er al zijn (zelfde id) en niet in dezelfde minuut als een gewicht dat er al
 * staat. Zo komt een meting die de app zelf naar Health schreef niet dubbel terug, en blijft een eigen meting of
 * handmatige invoer leidend. `removed` zijn de ids en minuutsleutels van metingen die de gebruiker verwijderde: die
 * komen nooit terug.
 */
export function weightsToImport(existing: WeightEntry[], incoming: WeightEntry[], removed: string[] = []): WeightEntry[] {
  const seen = new Set<string>([...existing.map((w) => w.id), ...existing.map((w) => minuteKey(w.at)), ...removed]);
  const out: WeightEntry[] = [];
  for (const w of incoming) {
    const m = minuteKey(w.at);
    if (seen.has(w.id) || seen.has(m) || m === 'm:NaN') continue;
    seen.add(w.id);
    seen.add(m);
    out.push(w);
  }
  return out;
}

export interface HealthSnapshot {
  nights: SleepNight[];
  weights: WeightEntry[];
  steps: number | null;
  activeKcal: number | null;
}

/**
 * Hoeveel dagen aan gewichten de sync ophaalt. De lange geschiedenis (historyDays, op Android tien jaar) alleen zolang
 * er nog geen gewicht uit Health in de app staat; daarna is de gewone periode genoeg en blijft elke sync licht.
 */
export function weightDaysFor(existing: WeightEntry[], historyDays: number): number {
  const imported = existing.some((w) => w.source === 'health');
  return imported ? SYNC_DAYS : Math.max(historyDays, SYNC_DAYS);
}

const orNull = <T>(p: Promise<T>, fallback: T) => p.catch(() => fallback);

/**
 * Leest wat de sync nodig heeft. Een fout bij één soort gegevens laat de rest staan. Gewichten mogen verder terug
 * (weightDays), zodat de geschiedenis van een weegschaal-app in het verloop komt.
 */
export async function readHealth(service: HealthService, now: Date, weightDays: number = SYNC_DAYS): Promise<HealthSnapshot> {
  const from = addDays(now, -SYNC_DAYS);
  const [nights, weights, steps, activeKcal] = await Promise.all([
    orNull(service.sleep(from, now), [] as SleepNight[]),
    orNull(service.weights(addDays(now, -Math.max(weightDays, SYNC_DAYS)), now), [] as WeightEntry[]),
    orNull(service.steps(now), null),
    orNull(service.activeKcal(now), null),
  ]);
  // Alleen de laatste SYNC_DAYS nachten; een nacht die voor `from` begon kan half binnenkomen.
  const first = toISODate(addDays(now, 1 - SYNC_DAYS));
  return { nights: nights.filter((n) => n.date >= first), weights, steps, activeKcal };
}
