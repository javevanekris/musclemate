import type { ScaleService } from './types';

/**
 * Een vaste dienst die doorgeeft aan een vervangbare. Schermen importeren één keer `scale`; tests
 * wisselen de echte dienst met `set(fake)` (en `set(null)` herstelt).
 */
export function injectable(real: ScaleService) {
  let current = real;
  const service: ScaleService = {
    scan: (onDevice) => current.scan(onDevice),
    measure: (deviceId, onFrame) => current.measure(deviceId, onFrame),
  };
  return {
    service,
    set: (replacement: ScaleService | null) => {
      current = replacement ?? real;
    },
  };
}
