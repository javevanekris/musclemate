/*
 * Slot op het toestel: Face ID of Touch ID, met de toegangscode van de iPhone als uitweg. Dit bestand is de variant
 * zonder slot (web, het artifact en de tests). De iPhone krijgt zijn eigen variant in index.ios.ts.
 */

/** geen: het toestel heeft geen toegangscode, dus er valt niets te vergrendelen. */
export type LockLevel = 'geen' | 'toegangscode' | 'biometrie';

export interface AppLock {
  level(): Promise<LockLevel>;
  /** Vraagt om Face ID of de toegangscode. True als het gelukt is. */
  authenticate(reason: string): Promise<boolean>;
}

export const lock: AppLock = {
  level: async () => 'geen',
  authenticate: async () => true,
};
