import type { Fix, RideKind } from '@/domain/types';

export type { Fix, RideKind };

/** Uitkomst van toestemming vragen: gegeven, geweigerd, of locatie bestaat hier niet (web, tests). */
export type LocationPermission = 'granted' | 'denied' | 'unavailable';

/** Wat de gebruiker de app toestaat: altijd, alleen bij gebruik, niets, nog niet gevraagd, of locatie bestaat hier niet. */
export type LocationPermissionState = 'altijd' | 'bij gebruik' | 'geweigerd' | 'nog niet gevraagd' | 'geen';

/** GPS-metingen, ook met de telefoon op slot. Alles blijft op het toestel. */
export interface LocationService {
  supported(): boolean;
  /** Vraagt eerst "bij gebruik", daarna "altijd". granted zodra minstens "bij gebruik" is gegeven. */
  requestPermission(): Promise<LocationPermission>;
  /** De toestemming zoals die nu staat, zonder te vragen. */
  permissionState(): Promise<LocationPermissionState>;
  /** Start metingen; nog een keer aanroepen doet niets. */
  start(kind: RideKind): Promise<void>;
  stop(): Promise<void>;
  /** Elke ontvanger krijgt alle nieuwe punten; geeft een afmeldfunctie terug. */
  subscribe(onFixes: (fixes: Fix[]) => void): () => void;
}
