import { Redirect } from 'expo-router';

/**
 * Elk onbekend pad gaat naar Vandaag. Vangnet voor een pagina die op een vreemd pad start, zoals het Claude-artifact
 * in een frame dat het adres niet laat aanpassen.
 */
export default function NotFoundRoute() {
  return <Redirect href="/" />;
}
