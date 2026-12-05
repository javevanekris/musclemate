import type { LocationService } from './types';

/** Een vaste dienst die doorgeeft aan een vervangbare, zoals bij health. `set(null)` herstelt de standaard. */
export function injectable(real: LocationService) {
  let current = real;
  const service: LocationService = {
    supported: () => current.supported(),
    requestPermission: () => current.requestPermission(),
    permissionState: () => current.permissionState(),
    start: (kind) => current.start(kind),
    stop: () => current.stop(),
    subscribe: (onFixes) => current.subscribe(onFixes),
  };
  return {
    service,
    set: (replacement: LocationService | null) => {
      current = replacement ?? real;
    },
  };
}
