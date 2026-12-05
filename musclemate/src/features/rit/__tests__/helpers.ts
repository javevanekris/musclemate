import { useBody } from '@/data';
import type { Fix, RideKind } from '@/domain/types';

export const NOW = new Date(2026, 11, 5, 10, 0, 0);
const M_PER_DEG = 111194.9;

/** Een beginpunt plus `sec` punten, één per seconde, noordwaarts op `kmh`. */
export function trackFixes(_kind: RideKind, kmh: number, sec: number, start: Date = NOW): Fix[] {
  const t0 = start.getTime();
  return Array.from({ length: sec + 1 }, (_, i) => ({
    lat: 52 + (i * kmh) / 3.6 / M_PER_DEG,
    lon: 5,
    t: t0 + i * 1000,
    acc: 5,
    kmh: null,
  }));
}

/** Zet een gemeten gewicht in de lichaamsstore. */
export function weigh(kg: number, at: Date = NOW): void {
  useBody.getState().addWeight({ at: at.toISOString(), weightKg: kg, source: 'handmatig' });
}
