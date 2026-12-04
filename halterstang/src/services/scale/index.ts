// Terugval voor web en tests: er is geen Bluetooth, dus er wordt nooit een weegschaal gevonden.
// index.ios.ts levert de echte dienst op dezelfde manier via injectable().
import { injectable } from './injectable';
import type { ScaleService } from './types';

const none: ScaleService = {
  scan: () => () => undefined,
  measure: () => {
    const result = Promise.reject(new Error('Geen weegschaal gevonden'));
    // Wie de uitkomst niet afwacht, krijgt geen melding over een onafgehandelde afwijzing.
    result.catch(() => undefined);
    return { result, cancel: () => undefined };
  },
};

const slot = injectable(none);

export const scale: ScaleService = slot.service;
/** Alleen voor tests: vervangt de dienst; null zet de standaard terug. */
export const setScale = slot.set;
export type { Measurement, ScaleDevice, ScaleReading, ScaleResult, ScaleService } from './types';
