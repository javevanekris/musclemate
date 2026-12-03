// Terugval voor web en tests: er is geen Bluetooth, dus er wordt nooit een schaal gevonden.
// index.ios.ts (later) levert de echte dienst op dezelfde manier via injectable().
import { injectable } from './injectable';
import type { KitchenScaleService } from './types';

const none: KitchenScaleService = {
  scan: () => () => undefined,
  watch: () => () => undefined,
};

const slot = injectable(none);

export const kitchenScale: KitchenScaleService = slot.service;
/** Alleen voor tests: vervangt de dienst; null zet de standaard terug. */
export const setKitchenScale = slot.set;
export type { KitchenScaleDevice, KitchenScaleService } from './types';
