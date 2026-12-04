// Terugval voor web en tests: geen Bluetooth. index.ios.ts levert de echte laag via injectable().
import { injectable } from './injectable';
import type { BluetoothService } from './types';

const none: BluetoothService = {
  supported: false,
  state: () => Promise.resolve('unsupported'),
  scan: () => () => undefined,
  listen: (_deviceId, onEvent) => {
    onEvent({ type: 'error', message: 'Bluetooth is alleen beschikbaar in de iPhone-app' });
    return () => undefined;
  },
  write: () => Promise.reject(new Error('Bluetooth is alleen beschikbaar in de iPhone-app')),
};

const slot = injectable(none);

export const bluetooth: BluetoothService = slot.service;
/** Alleen voor tests: vervangt de laag; null zet de standaard terug. */
export const setBluetooth = slot.set;
export type { BluetoothService, BluetoothState, GattCharacteristic, LinkEvent, NearbyDevice } from './types';
