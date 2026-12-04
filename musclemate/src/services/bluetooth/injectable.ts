import type { BluetoothService } from './types';

/** Vaste dienst die doorgeeft aan een vervangbare; tests wisselen met `set(fake)` en `set(null)` herstelt. */
export function injectable(real: BluetoothService) {
  let current = real;
  const service: BluetoothService = {
    get supported() {
      return current.supported;
    },
    state: () => current.state(),
    scan: (onDevice) => current.scan(onDevice),
    listen: (deviceId, onEvent, serviceUUIDs) => current.listen(deviceId, onEvent, serviceUUIDs),
    write: (...args) => current.write(...args),
  };
  return {
    service,
    set: (replacement: BluetoothService | null) => {
      current = replacement ?? real;
    },
  };
}
