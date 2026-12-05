// iPhone en Android (index.android.ts wijst hierheen): GPS via expo-location met een achtergrondtaak, zodat metingen doorlopen als de telefoon op slot gaat.
// Niet uitgevoerd in tests (jest en web gebruiken index.ts). Alles blijft op het toestel: geen netwerkverzoeken.
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';

import { fanout } from './fanout';
import { injectable } from './injectable';
import type { Fix, LocationPermission, LocationPermissionState, LocationService, RideKind } from './types';

const TASK = 'musclemate-rit';

const out = fanout();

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

// Moet op moduleniveau staan: iOS start de app op de achtergrond opnieuw en zoekt de taak dan op naam. Deze module
// wordt daarom bij het opstarten geïmporteerd in app/_layout.tsx. Na zo'n herstart zijn er nog geen ontvangers: de
// punten wachten in fanout (alleen in het geheugen) tot de eerste ontvanger zich aanmeldt. Moet een rit ook een
// herstart van de app zelf overleven zonder ontvanger, dan hoort de opslag in deze taak; dat is aan de ritopslag.
TaskManager.defineTask<{ locations?: Location.LocationObject[] }>(TASK, async ({ data, error }) => {
  if (error || !data?.locations?.length) return;
  const fixes = data.locations.map(toFix);
  out.emit(fixes);
});

const real: LocationService = {
  supported: () => true,
  async requestPermission(): Promise<LocationPermission> {
    try {
      const fg = await Location.requestForegroundPermissionsAsync();
      if (!fg.granted) return 'denied';
    } catch {
      return 'unavailable';
    }
    try {
      // Zonder "altijd" meet hij alleen met het scherm aan; een fout of weigering hier is geen reden om te weigeren.
      await Location.requestBackgroundPermissionsAsync();
    } catch {
      // Bij gebruik is al gegeven.
    }
    return 'granted';
  },
  async permissionState(): Promise<LocationPermissionState> {
    try {
      const bg = await Location.getBackgroundPermissionsAsync();
      if (bg.granted) return 'altijd';
      const fg = await Location.getForegroundPermissionsAsync();
      if (fg.granted) return 'bij gebruik';
      return fg.status === Location.PermissionStatus.UNDETERMINED ? 'nog niet gevraagd' : 'geweigerd';
    } catch {
      return 'geen';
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
      // Alleen Android (iOS negeert het): zonder voorgronddienst met melding stopt Android de metingen op slot.
      foregroundService: {
        notificationTitle: kind === 'fietsen' ? 'Fietsrit loopt' : 'Wandeling loopt',
        notificationBody: 'MuscleMate meet je route. Open de app om te stoppen.',
        killServiceOnDestroy: false,
      },
    });
  },
  async stop() {
    if (await Location.hasStartedLocationUpdatesAsync(TASK)) await Location.stopLocationUpdatesAsync(TASK);
  },
  subscribe: out.subscribe,
};

const slot = injectable(real);

export const location: LocationService = slot.service;
/** Alleen voor tests: vervangt de dienst; null zet de standaard terug. */
export const setLocation = slot.set;
export type { Fix, LocationPermission, LocationPermissionState, LocationService, RideKind } from './types';
