import { blePermissions } from '../permissions';

describe('blePermissions', () => {
  it('Android 12 en nieuwer: Apparaten in de buurt (zoeken en verbinden)', () => {
    const p = blePermissions(31);
    expect(p.needed).toEqual(['android.permission.BLUETOOTH_SCAN', 'android.permission.BLUETOOTH_CONNECT']);
    expect(p.deniedText).toBe('Geen toestemming voor Apparaten in de buurt. Zet die aan in de Android-instellingen.');
  });

  it('Android 8 tot en met 11: locatie, want zonder vindt het zoeken naar Bluetooth LE niets', () => {
    for (const sdk of [26, 29, 30]) {
      const p = blePermissions(sdk);
      expect(p.needed).toEqual(['android.permission.ACCESS_FINE_LOCATION']);
      expect(p.deniedText).toBe('Geen toestemming voor locatie. Android heeft die nodig om weegschalen te vinden. Zet die aan in de Android-instellingen.');
    }
  });

  it('een onleesbare versie telt als nieuw', () => {
    expect(blePermissions(Number.NaN).needed).toEqual(['android.permission.BLUETOOTH_SCAN', 'android.permission.BLUETOOTH_CONNECT']);
  });
});
