import type { KitchenScaleService } from './types';

/**
 * Een vaste dienst die doorgeeft aan een vervangbare. Schermen importeren één keer `kitchenScale`; tests
 * wisselen de echte dienst met `set(fake)` (en `set(null)` herstelt).
 */
export function injectable(real: KitchenScaleService) {
  let current = real;
  const service: KitchenScaleService = {
    scan: (onDevice) => current.scan(onDevice),
    watch: (deviceId, onWeight) => current.watch(deviceId, onWeight),
  };
  return {
    service,
    set: (replacement: KitchenScaleService | null) => {
      current = replacement ?? real;
    },
  };
}
