import { toHex } from './bytes';
import type { BluetoothService, BluetoothState, LinkEvent, NearbyDevice } from './types';

export interface FakeScan {
  onDevice: (device: NearbyDevice) => void;
  stopped: boolean;
}

export interface FakeLink {
  deviceId: string;
  services: string[] | undefined;
  onEvent: (event: LinkEvent) => void;
  stopped: boolean;
}

export interface FakeWrite {
  deviceId: string;
  serviceUUID: string;
  characteristicUUID: string;
  hex: string;
}

/**
 * Nep-Bluetooth voor tests: houdt bij wat er gezocht, verbonden en geschreven wordt. `advertise` meldt een apparaat aan
 * elke lopende scan, `emit` stuurt een gebeurtenis naar de laatste verbinding (ook als die al gestopt is, zodat tests
 * kunnen nagaan dat de ontvanger daarna niets meer doet). `failWrites` laat elk volgend schrijven mislukken met die
 * tekst; null herstelt.
 */
export function createFakeBluetooth(state: BluetoothState = 'on') {
  const scans: FakeScan[] = [];
  const links: FakeLink[] = [];
  const writes: FakeWrite[] = [];
  let writeError: string | null = null;
  const service: BluetoothService = {
    supported: true,
    state: () => Promise.resolve(state),
    scan: (onDevice) => {
      const scan: FakeScan = { onDevice, stopped: false };
      scans.push(scan);
      return () => {
        scan.stopped = true;
      };
    },
    listen: (deviceId, onEvent, services) => {
      const link: FakeLink = { deviceId, services, onEvent, stopped: false };
      links.push(link);
      return () => {
        link.stopped = true;
      };
    },
    write: (deviceId, serviceUUID, characteristicUUID, bytes) => {
      if (writeError) return Promise.reject(new Error(writeError));
      writes.push({ deviceId, serviceUUID, characteristicUUID, hex: toHex(bytes) });
      return Promise.resolve();
    },
  };
  return {
    service,
    scans,
    links,
    writes,
    advertise: (device: NearbyDevice) => scans.filter((s) => !s.stopped).forEach((s) => s.onDevice(device)),
    emit: (event: LinkEvent) => links[links.length - 1]?.onEvent(event),
    failWrites: (message: string | null) => {
      writeError = message;
    },
  };
}
