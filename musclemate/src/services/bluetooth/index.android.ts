// Android: Bluetooth LE via react-native-ble-plx, net als op de iPhone (index.ios.ts). Verschil: Android 12+ vraagt
// zelf geen toestemming bij het eerste gebruik; de app moet "Apparaten in de buurt" (BLUETOOTH_SCAN en _CONNECT)
// vooraf vragen. Dat gebeurt hier, vóór scannen en verbinden. Niet uitgevoerd in tests.
import { PermissionsAndroid, Platform } from 'react-native';
import { BleManager } from 'react-native-ble-plx';

import { createBleAdapter } from './adapter';
import { injectable } from './injectable';
import type { BluetoothService } from './types';

let manager: BleManager | null = null;
const ble = createBleAdapter(() => (manager ??= new BleManager()));

let permission: Promise<boolean> | null = null;
function allowed(): Promise<boolean> {
  if (Number(Platform.Version) < 31) return Promise.resolve(true);
  permission ??= PermissionsAndroid.requestMultiple([
    PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
    PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
  ]).then((r) => {
    const ok = Object.values(r).every((v) => v === PermissionsAndroid.RESULTS.GRANTED);
    if (!ok) permission = null; // later opnieuw vragen mag
    return ok;
  });
  return permission;
}

/** Start `run` pas na toestemming; de teruggegeven stopfunctie werkt ook als de toestemming nog loopt. */
function afterPermission(run: () => () => void, denied: () => void): () => void {
  let stop: (() => void) | null = null;
  let cancelled = false;
  allowed().then((ok) => {
    if (cancelled) return;
    if (ok) stop = run();
    else denied();
  });
  return () => {
    cancelled = true;
    stop?.();
  };
}

const android: BluetoothService = {
  supported: true,
  state: async () => ((await allowed()) ? ble.state() : 'unauthorized'),
  scan: (onDevice) => afterPermission(() => ble.scan(onDevice), () => undefined),
  listen: (deviceId, onEvent, serviceUUIDs) =>
    afterPermission(
      () => ble.listen(deviceId, onEvent, serviceUUIDs),
      () => onEvent({ type: 'error', message: 'Geen toestemming voor Apparaten in de buurt. Zet die aan in de Android-instellingen.' }),
    ),
  write: async (deviceId, serviceUUID, characteristicUUID, bytes) => {
    if (!(await allowed())) throw new Error('Geen toestemming voor Apparaten in de buurt');
    return ble.write(deviceId, serviceUUID, characteristicUUID, bytes);
  },
};

const slot = injectable(android);

export const bluetooth: BluetoothService = slot.service;
/** Alleen voor tests: vervangt de laag; null zet de standaard terug. */
export const setBluetooth = slot.set;
export type { BluetoothService, BluetoothState, GattCharacteristic, LinkEvent, NearbyDevice } from './types';
