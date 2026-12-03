/** Sleutel-waarde-opslag; getItem mag synchroon of asynchroon antwoorden. */
export interface KeyValueStorage {
  getItem(key: string): string | null | Promise<string | null>;
  setItem(key: string, value: string): void | Promise<void>;
  removeItem(key: string): void | Promise<void>;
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
  };
}

type AsyncStorageLike = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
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

/** Opslag op het toestel (AsyncStorage; localStorage op het web). Valt terug op geheugen als dat niet kan. */
export const deviceStorage: KeyValueStorage = {
  async getItem(key) {
    try {
      const s = device();
      return s ? await s.getItem(key) : await fallback.getItem(key);
    } catch {
      return null;
    }
  },
  async setItem(key, value) {
    try {
      const s = device();
      if (s) await s.setItem(key, value);
      else await fallback.setItem(key, value);
    } catch {
      /* opslaan mislukt: de app blijft werken met wat in het geheugen staat */
    }
  },
  async removeItem(key) {
    try {
      const s = device();
      if (s) await s.removeItem(key);
      else await fallback.removeItem(key);
    } catch {
      /* negeren */
    }
  },
};

let current: KeyValueStorage = deviceStorage;

/** Wisselt de onderliggende opslag (voor tests). Stores lezen bij elke aanroep de huidige opslag. */
export function setStorage(s: KeyValueStorage): void {
  current = s;
}

/** Wat de stores gebruiken: delegeert naar de huidige opslag. */
export const storageProxy: KeyValueStorage = {
  getItem: (key) => current.getItem(key),
  setItem: (key, value) => current.setItem(key, value),
  removeItem: (key) => current.removeItem(key),
};

/** Korte unieke id: tijd plus willekeur. */
export function newId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}
