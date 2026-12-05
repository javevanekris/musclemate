import type { GpsQuality } from '@/domain/ride';
import type { RideKind } from '@/domain/types';
import { nl } from '@/domain/format';

export const kindLabel: Record<RideKind, string> = { wandelen: 'Wandelen', fietsen: 'Fietsen' };
export const rideTitle: Record<RideKind, string> = { wandelen: 'Wandeling', fietsen: 'Fietsrit' };
export const gpsLabel: Record<GpsQuality, string> = {
  zoeken: 'GPS zoeken',
  goed: 'GPS goed',
  zwak: 'GPS zwak',
  geen: 'Geen GPS',
};

/** Afstand van een rit: onder 10 km twee decimalen ("6,93"), daarboven één ("14,8"). */
export function rideKm(km: number): string {
  return nl(km, km < 10 ? 2 : 1);
}
