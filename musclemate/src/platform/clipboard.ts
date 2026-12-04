type BrowserClipboard = { writeText?: (text: string) => Promise<void> };

/**
 * Zet tekst op het klembord van de browser. Roep dit direct vanuit een klik aan: de browser staat het alleen dan toe.
 * Een weigering of een ontbrekend klembord geeft false, nooit een fout.
 */
export function copyText(text: string): Promise<boolean> {
  try {
    const clipboard = (globalThis as { navigator?: { clipboard?: BrowserClipboard } }).navigator?.clipboard;
    if (typeof clipboard?.writeText !== 'function') return Promise.resolve(false);
    return clipboard.writeText(text).then(
      () => true,
      () => false,
    );
  } catch {
    return Promise.resolve(false);
  }
}
