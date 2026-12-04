// iPhone: Bluetooth LE via react-native-ble-plx. Alleen luisteren, nooit schrijven. Niet uitgevoerd in tests (jest en
// web gebruiken index.ts); alles wat te beslissen valt zit in de gedeelde, geteste modules.
import { BleManager, State, type Characteristic, type Device, type Subscription } from 'react-native-ble-plx';

import { fromBase64 } from './bytes';
import { injectable } from './injectable';
import type { BluetoothService, BluetoothState, GattCharacteristic, LinkEvent, NearbyDevice } from './types';
import { sameUUID, shortUUID } from './uuid';

const CONNECT_TIMEOUT_MS = 15000;
const STATE_WAIT_MS = 5000;
const noop = () => undefined;

// Eén manager voor de hele app; pas bij het eerste gebruik, want dan vraagt iOS om toestemming.
let manager: BleManager | null = null;
const ble = () => (manager ??= new BleManager());

function mapState(s: State): BluetoothState {
  switch (s) {
    case State.PoweredOn:
      return 'on';
    case State.PoweredOff:
      return 'off';
    case State.Unauthorized:
      return 'unauthorized';
    case State.Unsupported:
      return 'unsupported';
    default:
      return 'unknown';
  }
}

/** Wacht tot iOS de toestand van Bluetooth weet (bij het opstarten is die even onbekend). */
function settledState(): Promise<BluetoothState> {
  return new Promise((resolve) => {
    let done = false;
    let sub: Subscription | null = null;
    const finish = (s: BluetoothState) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      sub?.remove();
      resolve(s);
    };
    const timer = setTimeout(() => finish('unknown'), STATE_WAIT_MS);
    try {
      sub = ble().onStateChange((s) => {
        const mapped = mapState(s);
        if (mapped !== 'unknown') finish(mapped);
      }, true);
      if (done) sub.remove();
    } catch {
      finish('unsupported');
    }
  });
}

const STATE_MESSAGE: Record<Exclude<BluetoothState, 'on'>, string> = {
  off: 'Bluetooth staat uit',
  unauthorized: 'Geen toestemming voor Bluetooth',
  unsupported: 'Dit toestel ondersteunt geen Bluetooth LE',
  unknown: 'Bluetooth reageert niet',
};

function nearby(d: Device): NearbyDevice {
  return {
    id: d.id,
    name: d.name ?? d.localName ?? null,
    rssi: d.rssi ?? null,
    serviceUUIDs: (d.serviceUUIDs ?? []).map(shortUUID),
    manufacturerData: d.manufacturerData ? fromBase64(d.manufacturerData) : null,
  };
}

function gatt(c: Characteristic): GattCharacteristic {
  return {
    serviceUUID: shortUUID(c.serviceUUID),
    uuid: shortUUID(c.uuid),
    notifies: c.isNotifiable || c.isIndicatable,
    readable: c.isReadable,
    writable: c.isWritableWithResponse || c.isWritableWithoutResponse,
  };
}

const message = (e: unknown) => (e instanceof Error && e.message ? e.message : 'onbekende fout');

// ble-plx kent één scan tegelijk; een oude stopfunctie mag een nieuwere scan niet stoppen.
let scanToken = 0;

const real: BluetoothService = {
  supported: true,

  state: async () => {
    try {
      return mapState(await ble().state());
    } catch {
      return 'unsupported';
    }
  },

  scan: (onDevice) => {
    const token = ++scanToken;
    let stopped = false;
    settledState().then((state) => {
      if (stopped || state !== 'on') return;
      ble()
        .startDeviceScan(null, { allowDuplicates: true }, (error, device) => {
          if (stopped || error || !device) return;
          onDevice(nearby(device));
        })
        .catch(noop);
    }, noop);
    return () => {
      if (stopped) return;
      stopped = true;
      if (token === scanToken) ble().stopDeviceScan().catch(noop);
    };
  },

  listen: (deviceId, onEvent, serviceUUIDs) => {
    let closed = false;
    const subs: Subscription[] = [];
    const emit = (e: LinkEvent) => {
      if (!closed) onEvent(e);
    };

    (async () => {
      const state = await settledState();
      if (state !== 'on') {
        emit({ type: 'error', message: STATE_MESSAGE[state] });
        return;
      }
      const m = ble();
      // Gestopt terwijl er nog werd verbonden: de verbinding alsnog verbreken.
      const abandoned = () => {
        if (closed) m.cancelDeviceConnection(deviceId).catch(noop);
        return closed;
      };
      try {
        const device = await m.connectToDevice(deviceId, { timeout: CONNECT_TIMEOUT_MS });
        if (abandoned()) return;
        subs.push(m.onDeviceDisconnected(deviceId, () => emit({ type: 'disconnected' })));
        await device.discoverAllServicesAndCharacteristics();
        const services = (await device.services()).filter(
          (s) => !serviceUUIDs || serviceUUIDs.some((u) => sameUUID(u, s.uuid)),
        );
        const characteristics: Characteristic[] = [];
        for (const s of services) characteristics.push(...(await s.characteristics()));
        if (abandoned()) return;
        emit({ type: 'connected', characteristics: characteristics.map(gatt) });
        for (const c of characteristics) {
          if (!c.isNotifiable && !c.isIndicatable) continue;
          subs.push(
            c.monitor((error, ch) => {
              // Een fout hier volgt meestal op het verbreken; dat meldt onDeviceDisconnected al.
              if (error || !ch?.value) return;
              emit({
                type: 'notification',
                at: new Date(),
                serviceUUID: shortUUID(ch.serviceUUID),
                characteristicUUID: shortUUID(ch.uuid),
                bytes: fromBase64(ch.value),
              });
            }),
          );
        }
      } catch (e) {
        emit({ type: 'error', message: `Verbinding mislukt: ${message(e)}` });
      }
    })().catch(noop);

    return () => {
      if (closed) return;
      closed = true;
      subs.forEach((s) => s.remove());
      ble().cancelDeviceConnection(deviceId).catch(noop);
    };
  },
};

const slot = injectable(real);

export const bluetooth: BluetoothService = slot.service;
/** Alleen voor tests: vervangt de laag; null zet de standaard terug. */
export const setBluetooth = slot.set;
export type { BluetoothService, BluetoothState, GattCharacteristic, LinkEvent, NearbyDevice } from './types';
