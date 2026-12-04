import { router } from 'expo-router';

import { useSettings } from '@/data';

/** True tijdens de eerste keer: zolang `onboarded` onwaar is. Daarna zijn de startschermen losse stappen vanuit Instellingen. */
export function useFirstRun(): boolean {
  return useSettings((s) => !s.settings.onboarded);
}

/** Terug naar Instellingen, het scherm waar je de losse stap vandaan opende. */
export function leaveToSettings(): void {
  router.dismissTo('/instellingen');
}

/** Naar Vandaag, zonder dat de startschermen onder Vandaag blijven staan. */
export function enterApp(): void {
  if (router.canDismiss()) router.dismissAll();
  router.replace('/');
}
