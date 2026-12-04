import { parseReference } from '../domain/calibration';
import type { ScaleReference, Settings } from '../domain/types';

/**
 * De ijking die bij het bouwen in de app is gezet: een ijkcode in EXPO_PUBLIC_SCALE_REFERENCE (zie de workflow voor de
 * iOS-build). Zo rekent de app zonder de app van de fabrikant, en staan de waarden van iemands rapport niet in de
 * broncode. Zonder die waarde, of met een code die niet klopt, is er geen ingebouwde ijking.
 */
let builtin: ScaleReference | null = parseReference(process.env.EXPO_PUBLIC_SCALE_REFERENCE ?? '');

export function builtinReference(): ScaleReference | null {
  return builtin;
}

/** Voor tests: een andere ingebouwde ijking, of null voor geen. */
export function setBuiltinReference(reference: ScaleReference | null): void {
  builtin = reference;
}

/** De ijking die geldt: een eigen code uit Instellingen gaat voor op de ingebouwde. */
export function activeReference(settings: Pick<Settings, 'scaleReference'>): ScaleReference | null {
  return settings.scaleReference ?? builtin;
}
