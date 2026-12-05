// Terugval voor web en tests: locatie bestaat hier niet. index.ios.ts levert de echte dienst op dezelfde manier.
import { injectable } from './injectable';
import type { LocationService } from './types';

const none: LocationService = {
  supported: () => false,
  requestPermission: () => Promise.resolve('unavailable'),
  permissionState: () => Promise.resolve('geen'),
  start: () => Promise.resolve(),
  stop: () => Promise.resolve(),
  subscribe: () => () => undefined,
};

const slot = injectable(none);

export const location: LocationService = slot.service;
/** Alleen voor tests: vervangt de dienst; null zet de standaard terug. */
export const setLocation = slot.set;
export type { Fix, LocationPermission, LocationPermissionState, LocationService, RideKind } from './types';
