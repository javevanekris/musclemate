import { useEffect } from 'react';
import { AppState } from 'react-native';
import { create } from 'zustand';

import { lock } from '@/services/lock';

/**
 * checking: de app weet nog niet of het toestel een slot heeft. unprotected: er is geen slot (geen toegangscode, de
 * browser), dus het onderdeel staat open. locked en open: het slot werkt.
 */
export type LockStatus = 'checking' | 'locked' | 'open' | 'unprotected';

type LockStore = {
  status: LockStatus;
  busy: boolean;
  check: () => Promise<void>;
  unlock: () => Promise<void>;
  relock: () => void;
};

const REASON = 'Ontgrendel Gezondheid';

/** Stand van het slot op Gezondheid. Staat alleen in het geheugen: na het sluiten van de app zit het weer dicht. */
export const useLock = create<LockStore>()((set, get) => ({
  status: 'checking',
  busy: false,
  check: async () => {
    // Een fout is geen "geen toegangscode": dan blijft het dicht en kan de gebruiker nog steeds ontgrendelen.
    const level = await lock.level().catch(() => 'toegangscode' as const);
    if (get().status === 'checking') set({ status: level === 'geen' ? 'unprotected' : 'locked' });
  },
  unlock: async () => {
    if (get().busy || get().status !== 'locked') return;
    set({ busy: true });
    const ok = await lock.authenticate(REASON).catch(() => false);
    set({ busy: false, status: ok ? 'open' : 'locked' });
  },
  relock: () => {
    if (get().status === 'open') set({ status: 'locked' });
  },
}));

/** True als gegevens van Gezondheid nu op het scherm mogen staan, ook buiten het tabblad (banden in een grafiek). */
export const useRevealed = (): boolean => useLock((s) => s.status === 'open' || s.status === 'unprotected');

/** Kijkt bij de start of het toestel een slot heeft en doet het slot dicht zodra de app naar de achtergrond gaat. */
export function useLockWatch(): void {
  useEffect(() => {
    void useLock.getState().check();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') useLock.getState().relock();
    });
    return () => sub.remove();
  }, []);
}
