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

/**
 * Nep-Bluetooth voor tests: houdt bij wat er gezocht en verbonden wordt. `advertise` meldt een apparaat aan elke
 * lopende scan, `emit` stuurt een gebeurtenis naar de laatste verbinding (ook als die al gestopt is, zodat tests
 * kunnen nagaan dat de ontvanger daarna niets meer doet).
 */
export function createFakeBluetooth(state: BluetoothState = 'on') {
  const scans: FakeScan[] = [];
  const links: FakeLink[] = [];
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
  };
  return {
    service,
    scans,
    links,
    advertise: (device: NearbyDevice) => scans.filter((s) => !s.stopped).forEach((s) => s.onDevice(device)),
    emit: (event: LinkEvent) => links[links.length - 1]?.onEvent(event),
  };
}
