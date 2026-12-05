import type { HealthService } from './types';

/**
 * Een vaste dienst die doorgeeft aan een vervangbare. Schermen importeren één keer `health`; tests
 * wisselen de echte dienst met `set(fake)` (en `set(null)` herstelt).
 */
export function injectable(real: HealthService) {
  let current = real;
  const service: HealthService = {
    available: () => current.available(),
    requestAccess: () => current.requestAccess(),
    steps: (date) => current.steps(date),
    activeKcal: (date) => current.activeKcal(date),
    sleep: (from, to) => current.sleep(from, to),
    weights: (from, to) => current.weights(from, to),
    saveWorkout: (workout) => current.saveWorkout(workout),
    saveRide: (ride) => current.saveRide(ride),
    saveWeight: (entry) => current.saveWeight(entry),
    status: () => current.status(),
  };
  return {
    service,
    set: (replacement: HealthService | null) => {
      current = replacement ?? real;
    },
  };
}
