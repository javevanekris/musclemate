export interface ScaleDevice {
  id: string;
  name: string;
}

/** Wat het scherm van een meting te zien krijgt: live (nog in beweging of stabiel) of het eindresultaat. */
export type ScaleReading =
  | { kind: 'live'; weightKg: number; stable: boolean }
  | { kind: 'final'; weightKg: number; impedanceOhm: number | null };

/** Uitkomst van een meting; impedantie is null zonder contact met de handgreep. */
export interface ScaleResult {
  weightKg: number;
  impedanceOhm: number | null;
  /** Acht elektrodes: romp, linkerarm, rechterarm, linkerbeen, rechterbeen op de eerste frequentie, dan dezelfde vijf op de tweede. */
  impedancesOhm?: number[];
}

/** Een lopende meting. `cancel` stopt de Bluetooth-sessie; de uitkomst wordt dan afgewezen. */
export interface Measurement {
  result: Promise<ScaleResult>;
  cancel(): void;
}

/** Personenweegschaal met handgreep. Gewicht intypen kan altijd; deze dienst is het gemak. */
export interface ScaleService {
  /** Zoekt weegschalen en meldt elke gevonden schaal één keer; geeft een functie terug die het zoeken stopt. */
  scan(onDevice: (device: ScaleDevice) => void): () => void;
  /** Meet met een schaal: meldt wat er te tonen is en levert de uitkomst. Precies één sessie per aanroep. */
  measure(deviceId: string, onFrame: (frame: ScaleReading) => void): Measurement;
}
