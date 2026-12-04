// UUID's van Bluetooth-diensten en -kenmerken. iOS geeft soms "FFB0" en soms de volle basis-UUID.
const BASE = /^0000([0-9A-F]{4})-0000-1000-8000-00805F9B34FB$/;

/** "0000ffb0-0000-1000-8000-00805f9b34fb" → "FFB0"; een eigen 128-bits UUID blijft heel, in hoofdletters. */
export function shortUUID(uuid: string): string {
  const upper = uuid.trim().toUpperCase();
  const m = BASE.exec(upper);
  return m ? m[1] : upper;
}

export function sameUUID(a: string, b: string): boolean {
  return shortUUID(a) === shortUUID(b);
}
