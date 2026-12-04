/*
 * Welke build draait. De workflow voor de iOS-build zet de korte commit in EXPO_PUBLIC_BUILD; Expo zet die waarde bij
 * het bouwen vast in de code. Lokaal, op het web en in tests is er geen waarde. Net als bij `./target` leest de functie
 * de vlag bij elke aanroep, zodat een test hem kan zetten.
 */

/** De korte commit van deze build, of null als de app niet door de workflow is gebouwd. */
export function buildLabel(): string | null {
  const value = (process.env.EXPO_PUBLIC_BUILD ?? '').trim();
  return /^[0-9a-f]{7,40}$/i.test(value) ? value.slice(0, 7).toLowerCase() : null;
}
