// De Bluetooth-laag van de iPhone, zonder de native module: index.ios.ts geeft hier alleen de BleManager van
// react-native-ble-plx aan. Zo zijn de beslissingen (wanneer zoeken, wanneer verbinden, welke fout telt) in jest te
// testen met een nep-manager. De types hieronder zijn het deel van react-native-ble-plx 3.5 dat de adapter gebruikt;
// tsc controleert in index.ios.ts dat de echte BleManager eraan voldoet.
import { fromBase64, toBase64 } from './bytes';
import type { BluetoothService, BluetoothState, GattCharacteristic, LinkEvent, NearbyDevice } from './types';
import { sameUUID, shortUUID } from './uuid';

export interface BleSubscription {
  remove(): void;
}

/** BleError van react-native-ble-plx: errorCode uit BleErrorCode, reason is de tekst van iOS. */
export interface BleErrorLike {
  errorCode: number;
  message?: string;
  reason?: string | null;
}

export interface BleScannedDeviceLike {
  id: string;
  name: string | null;
  localName: string | null;
  rssi: number | null;
  serviceUUIDs: string[] | null;
  manufacturerData: string | null;
}

export interface BleCharacteristicLike {
  serviceUUID: string;
  uuid: string;
  value: string | null;
  isNotifiable: boolean;
  isIndicatable: boolean;
  isReadable: boolean;
  isWritableWithResponse: boolean;
  isWritableWithoutResponse: boolean;
  monitor(listener: (error: BleErrorLike | null, characteristic: BleCharacteristicLike | null) => void): BleSubscription;
  writeWithResponse(valueBase64: string): Promise<unknown>;
}

export interface BleServiceLike {
  uuid: string;
  characteristics(): Promise<BleCharacteristicLike[]>;
}

export interface BleConnectedDeviceLike {
  discoverAllServicesAndCharacteristics(): Promise<unknown>;
  services(): Promise<BleServiceLike[]>;
}

/** Toestanden zijn de strings van State in react-native-ble-plx: Unknown, Resetting, Unsupported, Unauthorized, PoweredOff, PoweredOn. */
export interface BleManagerLike {
  state(): Promise<string>;
  onStateChange(listener: (state: string) => void, emitCurrentState: boolean): BleSubscription;
  startDeviceScan(
    uuids: null,
    options: { allowDuplicates: boolean },
    listener: (error: BleErrorLike | null, device: BleScannedDeviceLike | null) => void,
  ): Promise<void>;
  stopDeviceScan(): Promise<void>;
  connectToDevice(id: string, options: { timeout: number }): Promise<BleConnectedDeviceLike>;
  onDeviceDisconnected(id: string, listener: () => void): BleSubscription;
  cancelDeviceConnection(id: string): Promise<unknown>;
}

const CONNECT_TIMEOUT_MS = 15000;
const noop = () => undefined;

export function mapState(s: string): BluetoothState {
  switch (s) {
    case 'PoweredOn':
      return 'on';
    case 'PoweredOff':
      return 'off';
    case 'Unauthorized':
      return 'unauthorized';
    case 'Unsupported':
      return 'unsupported';
    default:
      return 'unknown';
  }
}

/** Foutteksten voor een verbinding die door de toestand van Bluetooth niet kan. */
export const STATE_ERROR = {
  off: 'Bluetooth staat uit. Zet het aan en probeer het opnieuw.',
  unauthorized: 'Bluetooth is niet toegestaan. Zet het aan in Instellingen, Privacy, Bluetooth.',
  unsupported: 'Dit toestel ondersteunt geen Bluetooth LE.',
} as const;

export type ScanAction = 'start' | 'stop' | 'none';

/**
 * Wat een lopende scan doet bij een nieuwe toestand. Het abonnement blijft de hele scan staan: bij elke PoweredOn
 * start het zoeken (ook als de toestemmingsvraag lang openstond of Bluetooth later aangaat), bij elke andere toestand
 * stopt het, zodat de volgende PoweredOn opnieuw start.
 */
export function scanStep(scanning: boolean, state: string): { scanning: boolean; action: ScanAction } {
  if (state === 'PoweredOn') return { scanning: true, action: scanning ? 'none' : 'start' };
  return { scanning: false, action: scanning ? 'stop' : 'none' };
}

export type LinkGate = 'go' | 'wait' | { error: string };

/**
 * Mag een verbinding beginnen? Onbekend of herstartend: wachten, zonder eigen tijdslimiet (die heeft de aanroeper).
 * Een toestand die nu niet kan werken geeft meteen een fout.
 */
export function linkGate(state: string): LinkGate {
  switch (state) {
    case 'PoweredOn':
      return 'go';
    case 'PoweredOff':
      return { error: STATE_ERROR.off };
    case 'Unauthorized':
      return { error: STATE_ERROR.unauthorized };
    case 'Unsupported':
      return { error: STATE_ERROR.unsupported };
    default:
      return 'wait';
  }
}

/** Codes uit BleErrorCode van react-native-ble-plx 3.5 (src/BleError.js). */
export const BLE_ERROR = {
  managerDestroyed: 1,
  cancelled: 2,
  disconnected: 201,
  notConnected: 205,
} as const;

const IGNORED_MONITOR_ERRORS = new Set<number>(Object.values(BLE_ERROR));

/**
 * Tekst voor een fout van monitor(), of null als die genegeerd mag worden: annuleren (ook door ons eigen opzeggen) en
 * verbreken, want dat meldt onDeviceDisconnected al. Al het andere, zoals meldingen aanzetten die versleuteling of
 * koppelen vragen, komt door met het kenmerk.
 */
export function monitorErrorText(error: BleErrorLike, characteristicUUID: string): string | null {
  if (IGNORED_MONITOR_ERRORS.has(error.errorCode)) return null;
  const why = error.reason || error.message || 'onbekende fout';
  return `Meldingen van ${characteristicUUID} mislukt: ${why}`;
}

function nearby(d: BleScannedDeviceLike): NearbyDevice {
  return {
    id: d.id,
    name: d.name ?? d.localName ?? null,
    rssi: d.rssi ?? null,
    serviceUUIDs: (d.serviceUUIDs ?? []).map(shortUUID),
    manufacturerData: d.manufacturerData ? fromBase64(d.manufacturerData) : null,
  };
}

function gatt(c: BleCharacteristicLike): GattCharacteristic {
  return {
    serviceUUID: shortUUID(c.serviceUUID),
    uuid: shortUUID(c.uuid),
    notifies: c.isNotifiable || c.isIndicatable,
    readable: c.isReadable,
    writable: c.isWritableWithResponse || c.isWritableWithoutResponse,
  };
}

const message = (e: unknown) => (e instanceof Error && e.message ? e.message : 'onbekende fout');

/** Abonneert op de toestand; ble-plx kan de huidige toestand ook meteen melden, dus opzeggen kan al vóór de return. */
function watchState(m: BleManagerLike, onState: (s: string) => boolean): () => void {
  let done = false;
  let sub: BleSubscription | null = null;
  const end = () => {
    done = true;
    sub?.remove();
  };
  sub = m.onStateChange((s) => {
    if (!done && onState(s)) end();
  }, true);
  if (done) sub.remove();
  return end;
}

/**
 * Bluetooth LE over een BleManager. `manager` wordt pas bij het eerste gebruik aangeroepen, want op de iPhone vraagt
 * het maken van de manager om toestemming.
 */
export function createBleAdapter(manager: () => BleManagerLike): BluetoothService {
  // ble-plx kent één scan tegelijk; een oude scan mag een nieuwere niet starten of stoppen.
  let scanToken = 0;
  // Kenmerken van elke open verbinding, alleen uit de diensten waar listen om vroeg. Daarbuiten valt niets te schrijven.
  const open = new Map<string, BleCharacteristicLike[]>();

  return {
    supported: true,

    state: async () => {
      try {
        return mapState(await manager().state());
      } catch {
        return 'unsupported';
      }
    },

    scan: (onDevice) => {
      const token = ++scanToken;
      let stopped = false;
      let scanning = false;
      let m: BleManagerLike;
      try {
        m = manager();
      } catch {
        return noop;
      }
      const current = () => !stopped && token === scanToken;

      const unwatch = watchState(m, (state) => {
        if (!current()) return false;
        const step = scanStep(scanning, state);
        scanning = step.scanning;
        if (step.action === 'start') {
          m.startDeviceScan(null, { allowDuplicates: true }, (error, device) => {
            if (!current()) return;
            // Na een scanfout moet opnieuw gestart worden; dat gebeurt bij de volgende PoweredOn.
            if (error) scanning = false;
            else if (device) onDevice(nearby(device));
          }).catch(() => {
            scanning = false;
          });
        } else if (step.action === 'stop') {
          m.stopDeviceScan().catch(noop);
        }
        return false;
      });

      return () => {
        if (stopped) return;
        stopped = true;
        unwatch();
        if (token === scanToken && scanning) m.stopDeviceScan().catch(noop);
        scanning = false;
      };
    },

    listen: (deviceId, onEvent, serviceUUIDs) => {
      let closed = false;
      const subs: BleSubscription[] = [];
      const emit = (e: LinkEvent) => {
        if (!closed) onEvent(e);
      };
      let m: BleManagerLike;
      try {
        m = manager();
      } catch {
        emit({ type: 'error', message: STATE_ERROR.unsupported });
        return noop;
      }

      // Gestopt terwijl er nog werd verbonden: de verbinding alsnog verbreken.
      const abandoned = () => {
        if (closed) m.cancelDeviceConnection(deviceId).catch(noop);
        return closed;
      };

      const connect = async () => {
        try {
          const device = await m.connectToDevice(deviceId, { timeout: CONNECT_TIMEOUT_MS });
          if (abandoned()) return;
          subs.push(
            m.onDeviceDisconnected(deviceId, () => {
              open.delete(deviceId);
              emit({ type: 'disconnected' });
            }),
          );
          await device.discoverAllServicesAndCharacteristics();
          const services = (await device.services()).filter(
            (s) => !serviceUUIDs || serviceUUIDs.some((u) => sameUUID(u, s.uuid)),
          );
          const characteristics: BleCharacteristicLike[] = [];
          for (const s of services) characteristics.push(...(await s.characteristics()));
          if (abandoned()) return;
          open.set(deviceId, characteristics);
          for (const c of characteristics) {
            if (!c.isNotifiable && !c.isIndicatable) continue;
            const uuid = shortUUID(c.uuid);
            subs.push(
              c.monitor((error, ch) => {
                if (error) {
                  const text = monitorErrorText(error, uuid);
                  if (text) emit({ type: 'error', message: text, characteristicUUID: uuid });
                  return;
                }
                if (!ch?.value) return;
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
          // Pas na het aanvragen van de abonnementen: wie hierop schrijft, komt bij het apparaat na die aanvragen aan.
          emit({ type: 'connected', characteristics: characteristics.map(gatt) });
        } catch (e) {
          emit({ type: 'error', message: `Verbinding mislukt: ${message(e)}` });
        }
      };

      const unwatch = watchState(m, (state) => {
        if (closed) return true;
        const gate = linkGate(state);
        if (gate === 'wait') return false;
        if (gate === 'go') void connect();
        else emit({ type: 'error', message: gate.error });
        return true;
      });

      return () => {
        if (closed) return;
        closed = true;
        unwatch();
        open.delete(deviceId);
        subs.forEach((s) => s.remove());
        m.cancelDeviceConnection(deviceId).catch(noop);
      };
    },

    write: async (deviceId, serviceUUID, characteristicUUID, bytes) => {
      const name = shortUUID(characteristicUUID);
      const c = open
        .get(deviceId)
        ?.find((x) => sameUUID(x.serviceUUID, serviceUUID) && sameUUID(x.uuid, characteristicUUID));
      const fail = (why: string) => new Error(`Schrijven naar ${name} mislukt: ${why}`);
      if (!c) throw fail('geen verbinding met dit kenmerk');
      if (!c.isWritableWithResponse) throw fail('het kenmerk neemt geen berichten aan');
      try {
        await c.writeWithResponse(toBase64(bytes));
      } catch (e) {
        // BleError zet de tekst van iOS in reason.
        throw fail((e as BleErrorLike | null)?.reason || message(e));
      }
    },
  };
}
