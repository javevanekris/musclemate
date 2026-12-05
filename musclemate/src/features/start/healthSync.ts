import { useEffect } from 'react';
import { AppState } from 'react-native';
import { create } from 'zustand';

import { useBody, useSettings, useSleep } from '@/data';
import { toISODate } from '@/domain/dates';
import { nl } from '@/domain/format';
import type { WeightEntry, Workout } from '@/domain/types';
import { health, type RideWorkout } from '@/services/health';
import { WEIGHT_DAYS } from '@/services/health/history';
import { nightsToImport, readHealth, weightDaysFor, weightsToImport } from '@/services/health/sync';
import { HEALTH } from '@/platform/names';

/*
 * Apple Health in de app: ophalen na de hydratie, bij terugkeer naar de app en als Health aangaat; trainingen en
 * gewichten terugschrijven als ze worden opgeslagen. Alles alleen met `healthEnabled` aan.
 */

export interface HealthToday {
  /** Dag waarvoor de waarden gelden ('YYYY-MM-DD'), null zolang er niets is opgehaald. */
  date: string | null;
  steps: number | null;
  activeKcal: number | null;
}

/** Stappen en actieve energie van vandaag uit Apple Health. Niet bewaard: komen bij elke sync opnieuw. */
export const useHealthToday = create<HealthToday>(() => ({ date: null, steps: null, activeKcal: null }));

const enabled = () => useSettings.getState().settings.healthEnabled;
const noop = () => undefined;

let running: Promise<void> | null = null;

/**
 * Haalt de laatste 28 nachten, recente gewichten en de stappen van vandaag op. Overschrijft nooit een handmatige
 * nacht of een eigen meting (zie sync.ts). Loopt er al een sync, dan komt die terug.
 */
export function syncHealth(now: Date = new Date()): Promise<void> {
  if (!enabled()) return Promise.resolve();
  if (running) return running;
  running = (async () => {
    try {
      const snapshot = await readHealth(health, now, weightDaysFor(useBody.getState().weights, WEIGHT_DAYS));
      if (!enabled()) return;
      for (const night of nightsToImport(useSleep.getState().nights, snapshot.nights)) useSleep.getState().upsertNight(night);
      for (const w of weightsToImport(useBody.getState().weights, snapshot.weights, useBody.getState().removedWeights)) {
        useBody.getState().addWeight(w);
      }
      const today = { date: toISODate(now), steps: snapshot.steps, activeKcal: snapshot.activeKcal };
      const current = useHealthToday.getState();
      if (current.date !== today.date || current.steps !== today.steps || current.activeKcal !== today.activeKcal) {
        useHealthToday.setState(today);
      }
    } catch {
      // Health is een gemak; zonder sync werkt de app gewoon verder.
    } finally {
      running = null;
    }
  })();
  return running;
}

/** In de poort: sync bij het openen, als Health aangaat en elke keer dat de app weer op de voorgrond komt. */
export function useHealthSync() {
  const on = useSettings((s) => s.settings.healthEnabled);
  useEffect(() => {
    if (!on) return;
    syncHealth().catch(noop);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') syncHealth().catch(noop);
    });
    return () => sub.remove();
  }, [on]);
}

/** Een opgeslagen training naar Apple Health, op de achtergrond. */
export function shareWorkout(workout: Workout) {
  if (enabled()) health.saveWorkout(workout).catch(noop);
}

/** Een opgeslagen rit naar Apple Health, op de achtergrond. */
export function shareRide(ride: RideWorkout) {
  if (enabled()) health.saveRide(ride).catch(noop);
}

/** Een opgeslagen gewicht naar Apple Health, op de achtergrond. */
export function shareWeight(entry: WeightEntry) {
  if (enabled()) health.saveWeight(entry).catch(noop);
}

/** "Vandaag 4.210 stappen en 312 kcal actief, uit Apple Health", of null zonder waarden van vandaag. */
export function activityText(today: HealthToday, now: Date): string | null {
  if (today.date !== toISODate(now)) return null;
  const parts: string[] = [];
  if (today.steps !== null) parts.push(`${nl(today.steps)} stappen`);
  if (today.activeKcal !== null) parts.push(`${nl(today.activeKcal)} kcal actief`);
  return parts.length ? `Vandaag ${parts.join(' en ')}, uit ${HEALTH}` : null;
}
