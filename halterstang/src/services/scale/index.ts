// Terugval voor web en tests: er is geen Bluetooth, dus er wordt nooit een weegschaal gevonden.
// index.ios.ts (later) levert de echte dienst op dezelfde manier via injectable().
import { injectable } from './injectable';
import type { ScaleService } from './types';

const none: ScaleService = {
  scan: () => () => undefined,
  measure: () => Promise.reject(new Error('Geen weegschaal gevonden')),
};

const slot = injectable(none);

export const scale: ScaleService = slot.service;
/** Alleen voor tests: vervangt de dienst; null zet de standaard terug. */
export const setScale = slot.set;
export type { ScaleDevice, ScaleFrame, ScaleService } from './types';
