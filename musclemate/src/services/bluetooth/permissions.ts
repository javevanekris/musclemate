/*
 * Welke toestemming Android vraagt voordat de app Bluetooth LE mag gebruiken. Puur, zodat het te testen is;
 * index.android.ts vraagt ze echt. Android 12 (SDK 31) en nieuwer kent "Apparaten in de buurt". Daarvoor vindt het
 * zoeken naar Bluetooth LE alleen iets met toestemming voor de precieze locatie.
 */

const SCAN = 'android.permission.BLUETOOTH_SCAN';
const CONNECT = 'android.permission.BLUETOOTH_CONNECT';
const FINE_LOCATION = 'android.permission.ACCESS_FINE_LOCATION';

export interface BlePermissions {
  needed: string[];
  /** De melding als de gebruiker de toestemming weigert. */
  deniedText: string;
}

export function blePermissions(sdk: number): BlePermissions {
  if (Number.isFinite(sdk) && sdk < 31) {
    return {
      needed: [FINE_LOCATION],
      deniedText: 'Geen toestemming voor locatie. Android heeft die nodig om weegschalen te vinden. Zet die aan in de Android-instellingen.',
    };
  }
  return {
    needed: [SCAN, CONNECT],
    deniedText: 'Geen toestemming voor Apparaten in de buurt. Zet die aan in de Android-instellingen.',
  };
}
