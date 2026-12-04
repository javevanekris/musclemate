import { parseReference } from '../calibration';

/**
 * Controle voor de build: de workflow geeft de ijkcode uit het secret mee in SCALE_REFERENCE_CHECK. Een code die de app
 * niet kan lezen stopt de build hier, in plaats van een app op te leveren die stil zonder ijking rekent. Zonder die
 * variabele, dus in een gewone testrun, wordt de test overgeslagen.
 */
const code = process.env.SCALE_REFERENCE_CHECK;

(code ? it : it.skip)('de ijkcode voor de build is te lezen', () => {
  // Bewust geen expect op de uitkomst zelf: bij een fout zou jest de code afdrukken.
  const readable = parseReference(code ?? '') !== null;
  expect(readable).toBe(true);
});
