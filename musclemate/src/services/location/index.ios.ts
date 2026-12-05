// iPhone: GPS via expo-location met een achtergrondtaak, zodat metingen doorlopen als de telefoon op slot gaat.
// Niet uitgevoerd in tests (jest en web gebruiken index.ts). Alles blijft op het toestel: geen netwerkverzoeken.
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';

import { injectable } from './injectable';
import type { Fix, LocationPermission, LocationService, RideKind } from './types';

const TASK = 'musclemate-rit';

const listeners = new Set<(fixes: Fix[]) => void>();

/** m/s van iOS naar km/u; iOS geeft een negatieve waarde als de snelheid onbekend is. */
function toFix(l: Location.LocationObject): Fix {
  const speed = l.coords.speed;
  return {
    lat: l.coords.latitude,
    lon: l.coords.longitude,
    t: l.timestamp,
    acc: l.coords.accuracy ?? Infinity,
    kmh: speed == null || speed < 0 ? null : speed * 3.6,
  };
}

// Moet op moduleniveau staan: iOS start de app op de achtergrond opnieuw en zoekt de taak dan op naam.
TaskManager.defineTask<{ locations?: Location.LocationObject[] }>(TASK, async ({ data, error }) => {
  if (error || !data?.locations?.length) return;
  const fixes = data.locations.map(toFix);
  listeners.forEach((l) => l(fixes));
});

const real: LocationService = {
  supported: () => true,
  async requestPermission(): Promise<LocationPermission> {
    try {
      const fg = await Location.requestForegroundPermissionsAsync();
      if (!fg.granted) return 'denied';
      // Zonder "altijd" meet hij alleen met het scherm aan; dat is geen reden om te weigeren.
      await Location.requestBackgroundPermissionsAsync();
      return 'granted';
    } catch {
      return 'unavailable';
    }
  },
  async start(kind: RideKind) {
    if (await Location.hasStartedLocationUpdatesAsync(TASK)) return;
    await Location.startLocationUpdatesAsync(TASK, {
      accuracy: Location.Accuracy.BestForNavigation,
      // 0: anders komen er bij stilstand geen punten en lijkt een stoplicht een gps-gat.
      distanceInterval: 0,
      activityType: kind === 'fietsen' ? Location.ActivityType.OtherNavigation : Location.ActivityType.Fitness,
      pausesUpdatesAutomatically: false,
      showsBackgroundLocationIndicator: true,
    });
  },
  async stop() {
    if (await Location.hasStartedLocationUpdatesAsync(TASK)) await Location.stopLocationUpdatesAsync(TASK);
  },
  subscribe(onFixes) {
    listeners.add(onFixes);
    return () => {
      listeners.delete(onFixes);
    };
  },
};

const slot = injectable(real);

export const location: LocationService = slot.service;
/** Alleen voor tests: vervangt de dienst; null zet de standaard terug. */
export const setLocation = slot.set;
export type { Fix, LocationPermission, LocationService, RideKind } from './types';
