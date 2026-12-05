// Android: Bluetooth LE via react-native-ble-plx, net als op de iPhone (index.ios.ts). Verschil: Android vraagt zelf
// geen toestemming bij het eerste gebruik. De app vraagt vooraf wat permissions.ts noemt (Apparaten in de buurt, of op
// Android 11 en ouder de precieze locatie), vóór scannen en verbinden. Niet uitgevoerd in tests.
import { PermissionsAndroid, Platform, type Permission } from 'react-native';
import { BleManager } from 'react-native-ble-plx';

import { createBleAdapter } from './adapter';
import { injectable } from './injectable';
import { blePermissions } from './permissions';
import type { BluetoothService } from './types';

let manager: BleManager | null = null;
const ble = createBleAdapter(() => (manager ??= new BleManager()));

const needs = blePermissions(Number(Platform.Version));

let permission: Promise<boolean> | null = null;
function allowed(): Promise<boolean> {
  permission ??= PermissionsAndroid.requestMultiple(needs.needed as Permission[])
    .then((r) => {
      const ok = needs.needed.every((p) => r[p as Permission] === PermissionsAndroid.RESULTS.GRANTED);
      if (!ok) permission = null; // later opnieuw vragen mag
      return ok;
    })
    .catch(() => {
      permission = null;
      return false;
    });
  return permission;
}

/** Start `run` pas na toestemming; de teruggegeven stopfunctie werkt ook als de toestemming nog loopt. */
function afterPermission(run: () => () => void, denied: () => void): () => void {
  let stop: (() => void) | null = null;
  let cancelled = false;
  void allowed().then((ok) => {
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
  // Zonder toestemming vindt het zoeken niets; Diagnose toont dan "Geen toestemming voor Bluetooth" via state().
  scan: (onDevice) => afterPermission(() => ble.scan(onDevice), () => undefined),
  listen: (deviceId, onEvent, serviceUUIDs) =>
    afterPermission(
      () => ble.listen(deviceId, onEvent, serviceUUIDs),
      () => onEvent({ type: 'error', message: needs.deniedText }),
    ),
  write: async (deviceId, serviceUUID, characteristicUUID, bytes) => {
    if (!(await allowed())) throw new Error(needs.deniedText);
    return ble.write(deviceId, serviceUUID, characteristicUUID, bytes);
  },
};

const slot = injectable(android);

export const bluetooth: BluetoothService = slot.service;
/** Alleen voor tests: vervangt de laag; null zet de standaard terug. */
export const setBluetooth = slot.set;
export type { BluetoothService, BluetoothState, GattCharacteristic, LinkEvent, NearbyDevice } from './types';
