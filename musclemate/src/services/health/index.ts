// Terugval voor web en tests: Apple Health bestaat hier niet. Lezen levert niets, schrijven doet niets.
// index.ios.ts levert de echte dienst op dezelfde manier via injectable().
import { injectable } from './injectable';
import type { HealthService } from './types';

const none: HealthService = {
  available: () => Promise.resolve(false),
  requestAccess: () => Promise.resolve('unavailable'),
  steps: () => Promise.resolve(null),
  activeKcal: () => Promise.resolve(null),
  sleep: () => Promise.resolve([]),
  weights: () => Promise.resolve([]),
  saveWorkout: () => Promise.resolve(),
  saveRide: () => Promise.resolve(),
  saveWeight: () => Promise.resolve(),
  status: () => Promise.resolve({ available: false, request: 'unknown', write: [] }),
};

const slot = injectable(none);

export const health: HealthService = slot.service;
/** Alleen voor tests: vervangt de dienst; null zet de standaard terug. */
export const setHealth = slot.set;
export type { HealthAccess, HealthService, RideWorkout, HealthStatus, HealthWriteState } from './types';
