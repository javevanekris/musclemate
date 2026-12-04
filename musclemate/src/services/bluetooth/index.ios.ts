// iPhone: Bluetooth LE via react-native-ble-plx. Luisteren, en schrijven alleen via write(). Dit bestand geeft alleen de
// BleManager aan de adapter; alle beslissingen zitten in adapter.ts en zijn daar getest. Niet uitgevoerd in tests
// (jest en web gebruiken index.ts).
import { BleManager } from 'react-native-ble-plx';

import { createBleAdapter } from './adapter';
import { injectable } from './injectable';
import type { BluetoothService } from './types';

// Eén manager voor de hele app; pas bij het eerste gebruik, want dan vraagt iOS om toestemming.
let manager: BleManager | null = null;

const slot = injectable(createBleAdapter(() => (manager ??= new BleManager())));

export const bluetooth: BluetoothService = slot.service;
/** Alleen voor tests: vervangt de laag; null zet de standaard terug. */
export const setBluetooth = slot.set;
export type { BluetoothService, BluetoothState, GattCharacteristic, LinkEvent, NearbyDevice } from './types';
