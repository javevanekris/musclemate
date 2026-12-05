import type { Fix, LocationPermission, LocationPermissionState, LocationService, RideKind } from './types';

/** Een nepdienst voor tests: `emit` stuurt punten naar alle ontvangers, `running` zegt welke rit loopt. */
export function fakeLocation(opts: { permission?: LocationPermission; supported?: boolean; permissionState?: LocationPermissionState } = {}) {
  const listeners = new Set<(fixes: Fix[]) => void>();
  let running: RideKind | null = null;
  const service: LocationService = {
    supported: () => opts.supported ?? true,
    requestPermission: () => Promise.resolve(opts.permission ?? 'granted'),
    permissionState: () => Promise.resolve(opts.permissionState ?? 'altijd'),
    start: (kind) => {
      running ??= kind;
      return Promise.resolve();
    },
    stop: () => {
      running = null;
      return Promise.resolve();
    },
    subscribe: (onFixes) => {
      listeners.add(onFixes);
      return () => {
        listeners.delete(onFixes);
      };
    },
  };
  return {
    service,
    emit: (fixes: Fix[]) => listeners.forEach((l) => l(fixes)),
    running: () => running,
  };
}
