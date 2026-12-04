/*
 * Welke uitgave draait: de iPhone-app (en de gewone webversie) of het Claude-artifact (`npm run build:artifact`).
 * Lees de vlag alleen via dit bestand.
 *
 * Expo zet `process.env.EXPO_PUBLIC_*` bij een productiebuild vast in de code. In jest blijft het een verwijzing naar
 * process.env, daarom lezen beide functies de vlag bij elke aanroep: een test kan hem zetten en terugzetten
 * (zie `./testing`).
 */

/** Waar in het Claude-artifact: geen Apple Health, geen Bluetooth, geen camera, geen Open Food Facts. */
export function isArtifact(): boolean {
  return process.env.EXPO_PUBLIC_HS_TARGET === 'artifact';
}

// De vlag staat in dezelfde expressie als de teksten. Een gewone build vouwt die bij het bouwen tot null, zodat
// geen van deze teksten in de iPhone-app of de gewone webversie terechtkomt.
function texts() {
  return process.env.EXPO_PUBLIC_HS_TARGET === 'artifact'
    ? {
        scaleOnlyInApp: 'De koppeling met de weegschaal zit alleen in de iPhone-app. Vul je gewicht hier zelf in.',
        noFoodDatabase: 'De productdatabase is in deze versie niet beschikbaar.',
        dishNoFoodDatabase:
          'De productdatabase is in deze versie niet beschikbaar. Voer een product eerst in via Eten toevoegen.',
        sleepHint: 'Voer een nacht met de hand in, dan verschijnt hier je slaap.',
        storedInBrowser: 'Alles blijft in deze browser.',
        storageFailed: 'Opslaan in deze browser lukt niet. Je wijzigingen blijven alleen staan zolang deze pagina open is.',
        copyLog: 'Kopieer log',
        logCopied: 'Log gekopieerd',
        copyFailed: 'Kopiëren is niet gelukt in deze browser.',
      }
    : null;
}

export type ArtifactTextKey = keyof NonNullable<ReturnType<typeof texts>>;

/** Een tekst die alleen het artifact toont; buiten het artifact een lege tekst. */
export function artifactText(key: ArtifactTextKey): string {
  return texts()?.[key] ?? '';
}
