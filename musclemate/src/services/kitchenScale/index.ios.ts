// iPhone: de keukenweegschaal via Bluetooth LE (zie ble.ts): meldt zich aan en levert grammen. Niet uitgevoerd in tests.
import { bluetooth } from '@/services/bluetooth';

import { bleKitchenScale } from './ble';
import { injectable } from './injectable';
import type { KitchenScaleService } from './types';

const slot = injectable(bleKitchenScale(bluetooth));

export const kitchenScale: KitchenScaleService = slot.service;
/** Alleen voor tests: vervangt de dienst; null zet de standaard terug. */
export const setKitchenScale = slot.set;
export type { KitchenScaleDevice, KitchenScaleService } from './types';
