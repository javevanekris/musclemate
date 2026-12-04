export interface KitchenScaleDevice {
  id: string;
  name: string;
}

/** Keukenweegschaal (KN2432LB). Grammen intypen kan altijd; deze dienst is alleen een gemak. */
export interface KitchenScaleService {
  /** Zoekt weegschalen en meldt elke gevonden schaal; geeft een functie terug die het zoeken stopt. */
  scan(onDevice: (device: KitchenScaleDevice) => void): () => void;
  /** Volgt het gewicht van een schaal (grammen, stabiel of nog in beweging); geeft een functie terug die stopt. */
  watch(deviceId: string, onWeight: (grams: number, stable: boolean) => void): () => void;
}
