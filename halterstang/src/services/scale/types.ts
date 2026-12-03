export interface ScaleDevice {
  id: string;
  name: string;
}

/** Een bericht van de personenweegschaal: live (nog in beweging of stabiel) of het eindresultaat met impedantie. */
export type ScaleFrame =
  | { kind: 'live'; weightKg: number; stable: boolean }
  | { kind: 'final'; weightKg: number; impedanceOhm: number };

/** Personenweegschaal met handgreep. Gewicht intypen kan altijd; deze dienst is het gemak. */
export interface ScaleService {
  /** Zoekt weegschalen en meldt elke gevonden schaal; geeft een functie terug die het zoeken stopt. */
  scan(onDevice: (device: ScaleDevice) => void): () => void;
  /** Meet met een schaal: meldt elk bericht en levert het eindresultaat; impedantie is null zonder contact met de handgreep. */
  measure(deviceId: string, onFrame: (frame: ScaleFrame) => void): Promise<{ weightKg: number; impedanceOhm: number | null }>;
}
