// iPhone: de weegschaal via Bluetooth LE (zie ble.ts). Niet uitgevoerd in tests; jest en web gebruiken index.ts.
import { bluetooth } from '@/services/bluetooth';

import { bleScale } from './ble';
import { injectable } from './injectable';
import type { ScaleService } from './types';

const slot = injectable(bleScale(bluetooth));

export const scale: ScaleService = slot.service;
/** Alleen voor tests: vervangt de dienst; null zet de standaard terug. */
export const setScale = slot.set;
export type { Measurement, ScaleDevice, ScaleReading, ScaleResult, ScaleService } from './types';
