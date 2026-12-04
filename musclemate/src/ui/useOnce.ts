import { useRef } from 'react';

/**
 * Laat een opslag-actie één keer door. Een scherm schuift pas na de tik weg, dus een tweede tik valt nog op dezelfde
 * knop en zou de invoer anders twee keer opslaan. Roep het aan nadat de invoer is gecontroleerd.
 */
export function useOnce(): (run: () => void) => void {
  const used = useRef(false);
  return (run) => {
    if (used.current) return;
    used.current = true;
    run();
  };
}
