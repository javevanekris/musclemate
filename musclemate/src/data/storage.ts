/** Sleutel-waarde-opslag; getItem mag synchroon of asynchroon antwoorden. */
export interface KeyValueStorage {
  getItem(key: string): string | null | Promise<string | null>;
  setItem(key: string, value: string): void | Promise<void>;
  removeItem(key: string): void | Promise<void>;
  getAllKeys(): string[] | Promise<string[]>;
}

/** Opslag in het geheugen (tests, terugval). Synchroon, dus stores herstellen direct. */
export function memoryStorage(): KeyValueStorage {
  const map = new Map<string, string>();
  return {
    getItem: (key) => (map.has(key) ? (map.get(key) as string) : null),
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
    getAllKeys: () => [...map.keys()],
  };
}

type AsyncStorageLike = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
  getAllKeys(): Promise<readonly string[]>;
};

const fallback = memoryStorage();
let asyncStorage: AsyncStorageLike | null | undefined;

// AsyncStorage pas bij het eerste gebruik laden: zonder native module (jest) valt het terug op geheugen.
function device(): AsyncStorageLike | null {
  if (asyncStorage === undefined) {
    try {
      const mod = require('@react-native-async-storage/async-storage');
      asyncStorage = (mod.default ?? mod) as AsyncStorageLike;
    } catch {
      asyncStorage = null;
    }
  }
  return asyncStorage;
}

/**
 * Opslag op het toestel (AsyncStorage; localStorage op het web). Valt alleen terug op geheugen als de
 * native module ontbreekt (jest). Fouten van AsyncStorage worden doorgegeven, nooit omgezet in "leeg";
 * de storageProxy meldt ze via onStorageError.
 */
export const deviceStorage: KeyValueStorage = {
  getItem: async (key) => {
    const s = device();
    return s ? s.getItem(key) : fallback.getItem(key);
  },
  setItem: async (key, value) => {
    const s = device();
    if (s) await s.setItem(key, value);
    else await fallback.setItem(key, value);
  },
  removeItem: async (key) => {
    const s = device();
    if (s) await s.removeItem(key);
    else await fallback.removeItem(key);
  },
  getAllKeys: async () => {
    const s = device();
    return s ? [...(await s.getAllKeys())] : fallback.getAllKeys();
  },
};

export type StorageError = { op: 'read' | 'write' | 'remove'; key: string; error: unknown };
const errorListeners = new Set<(e: StorageError) => void>();

/** Meldt elke lees-, schrijf- en verwijderfout van de opslag. Geeft een functie terug om te stoppen met luisteren. */
export function onStorageError(listener: (e: StorageError) => void): () => void {
  errorListeners.add(listener);
  return () => {
    errorListeners.delete(listener);
  };
}

// Fouten die al gemeld zijn, zodat dezelfde fout die via de store terugkomt niet nog een keer in de melding belandt.
const reported = new WeakSet<object>();

function report(op: StorageError['op'], key: string, error: unknown): void {
  if (typeof error === 'object' && error !== null) reported.add(error);
  if (errorListeners.size === 0) console.warn(`Opslagfout (${op} ${key})`, error);
  errorListeners.forEach((l) => l({ op, key, error }));
}

/**
 * Meldt een fout die niet uit de opslag zelf kwam (bewaarde tekst die geen JSON is) op dezelfde plek als een
 * opslagfout, tenzij hij al gemeld is.
 */
export function reportStorageError(op: StorageError['op'], key: string, error: unknown): void {
  if (typeof error === 'object' && error !== null && reported.has(error)) return;
  report(op, key, error);
}

const isPromise = (v: unknown): v is Promise<unknown> => typeof (v as { then?: unknown })?.then === 'function';

// Houdt sync opslag sync (stores herstellen dan direct) en meldt fouten één keer.
function guarded<T>(op: StorageError['op'], key: string, rethrow: boolean, run: () => T | Promise<T>): T | Promise<T | undefined> | undefined {
  const fail = (error: unknown) => {
    report(op, key, error);
    if (rethrow) throw error;
    return undefined;
  };
  try {
    const r = run();
    return isPromise(r) ? (r as Promise<T>).catch(fail) : r;
  } catch (e) {
    return fail(e);
  }
}

let current: KeyValueStorage = deviceStorage;

/** Wisselt de onderliggende opslag (voor tests). Stores lezen bij elke aanroep de huidige opslag. */
export function setStorage(s: KeyValueStorage): void {
  current = s;
}

/** Wat de stores gebruiken: delegeert naar de huidige opslag. */
export const storageProxy: KeyValueStorage = {
  // Leesfouten worden doorgegeven: de store blijft dan op zijn geheugenstand en schrijft niets terug.
  getItem: (key) => guarded('read', key, true, () => current.getItem(key)) as string | null | Promise<string | null>,
  setItem: (key, value) => guarded('write', key, false, () => current.setItem(key, value)) as void | Promise<void>,
  removeItem: (key) => guarded('remove', key, false, () => current.removeItem(key)) as void | Promise<void>,
  getAllKeys: async () => ((await guarded('read', '*', false, () => current.getAllKeys())) ?? []) as string[],
};

/** Korte unieke id: tijd plus willekeur. */
export function newId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}
