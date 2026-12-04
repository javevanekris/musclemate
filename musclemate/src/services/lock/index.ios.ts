// iPhone: Face ID of Touch ID via expo-local-authentication, met de toegangscode van het toestel als uitweg.
// Niet uitgevoerd in tests (jest en web gebruiken index.ts). Alles gebeurt op het toestel.
import * as LocalAuthentication from 'expo-local-authentication';

import type { AppLock, LockLevel } from './index';

export type { AppLock, LockLevel } from './index';

export const lock: AppLock = {
  level: async (): Promise<LockLevel> => {
    const level = await LocalAuthentication.getEnrolledLevelAsync();
    if (level === LocalAuthentication.SecurityLevel.NONE) return 'geen';
    return level === LocalAuthentication.SecurityLevel.SECRET ? 'toegangscode' : 'biometrie';
  },
  authenticate: async (reason) => {
    const result = await LocalAuthentication.authenticateAsync({ promptMessage: reason, cancelLabel: 'Annuleer', disableDeviceFallback: false });
    return result.success;
  },
};
