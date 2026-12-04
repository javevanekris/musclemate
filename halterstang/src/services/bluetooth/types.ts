/** Toestand van Bluetooth op het toestel. */
export type BluetoothState = 'on' | 'off' | 'unauthorized' | 'unsupported' | 'unknown';

/** Een apparaat dat in de buurt adverteert. */
export interface NearbyDevice {
  id: string;
  name: string | null;
  /** Signaalsterkte in dBm, null als iOS hem niet meegeeft. */
  rssi: number | null;
  /** Geadverteerde diensten, kort waar het kan ("FFB0"). */
  serviceUUIDs: string[];
  manufacturerData: Uint8Array | null;
}

/** Een kenmerk (characteristic) van een verbonden apparaat. */
export interface GattCharacteristic {
  serviceUUID: string;
  uuid: string;
  /** Kan meldingen sturen (notify of indicate). */
  notifies: boolean;
  readable: boolean;
  writable: boolean;
}

/** Wat er tijdens een verbinding gebeurt, in volgorde. */
export type LinkEvent =
  | { type: 'connected'; characteristics: GattCharacteristic[] }
  | { type: 'notification'; at: Date; serviceUUID: string; characteristicUUID: string; bytes: Uint8Array }
  /** Met characteristicUUID: één kenmerk faalt (bijvoorbeeld meldingen aanzetten) en de verbinding blijft. */
  | { type: 'error'; message: string; characteristicUUID?: string }
  | { type: 'disconnected' };

/**
 * Dunne laag over Bluetooth LE. Alleen luisteren: de app schrijft niets naar een apparaat. De iPhone-versie zit in
 * index.ios.ts; overal anders (web, tests) is Bluetooth er niet.
 */
export interface BluetoothService {
  readonly supported: boolean;
  state(): Promise<BluetoothState>;
  /**
   * Zoekt apparaten; elke advertentie komt binnen, ook herhaald. Zoekt zodra Bluetooth aan staat, ook als dat pas
   * later gebeurt. Geeft een functie die het zoeken stopt.
   */
  scan(onDevice: (device: NearbyDevice) => void): () => void;
  /**
   * Wacht tot de toestand van Bluetooth bekend is (zonder eigen tijdslimiet), verbindt, ontdekt diensten en kenmerken
   * (alleen de gegeven diensten, of alles) en abonneert zich op elk kenmerk dat meldingen stuurt. Geeft een functie
   * die alle abonnementen opzegt en de verbinding verbreekt.
   */
  listen(deviceId: string, onEvent: (event: LinkEvent) => void, serviceUUIDs?: string[]): () => void;
}
