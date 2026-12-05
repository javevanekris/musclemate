import type { Fix } from './types';

/** Zoveel punten bewaart de verdeler zolang niemand luistert (ruim een uur bij één punt per seconde). */
const MAX_WAITING = 5000;

/**
 * Verdeelt punten over ontvangers. Na een koude herstart door iOS komen er punten binnen voordat de app een
 * ontvanger heeft aangemeld; die wachten hier en gaan naar de eerste ontvanger die zich aanmeldt. De opslag blijft
 * bij de ontvanger: de dienst kent de data-laag niet.
 */
export function fanout() {
  const listeners = new Set<(fixes: Fix[]) => void>();
  let waiting: Fix[] = [];
  return {
    emit(fixes: Fix[]) {
      if (listeners.size === 0) waiting = [...waiting, ...fixes].slice(-MAX_WAITING);
      else listeners.forEach((l) => l(fixes));
    },
    subscribe(onFixes: (fixes: Fix[]) => void) {
      listeners.add(onFixes);
      if (waiting.length) {
        const queued = waiting;
        waiting = [];
        onFixes(queued);
      }
      return () => {
        listeners.delete(onFixes);
      };
    },
  };
}
