import { fromHex } from '@/services/bluetooth/bytes';
import { createFrameLog } from '@/services/bluetooth/log';
import { createFakeBluetooth } from '@/services/bluetooth/testing';

import { bleKitchenScale, isKitchenScale } from '../ble';

// Zelf samengestelde waarden: fabrikantgegevens met apparaattype 42 (keuken) en 2C (personenweegschaal).
const KITCHEN_ADVERT = fromHex('AC 42 01 02 03 04 05 06');
const BODY_ADVERT = fromHex('AC 2C 01 02 03 04 05 06');
// 250 g stabiel en 137 g nog in beweging.
const WEIGHT_250 = 'AC 42 00 0E 00 01 00 03 D0 90 00 00 00 00 00 00 00 01 00 A6 19';
const WEIGHT_137 = 'AC 42 00 0E 00 00 00 02 17 28 00 00 00 00 00 00 00 01 00 A6 F6';

const device = (over: Partial<Parameters<typeof isKitchenScale>[0]> = {}) => ({
  id: 'k1',
  name: null,
  rssi: -55,
  serviceUUIDs: [],
  manufacturerData: null,
  ...over,
});

const notification = (hex: string, minute = 30) => ({
  type: 'notification' as const,
  at: new Date(2026, 11, 4, 12, minute),
  serviceUUID: 'FFB0',
  characteristicUUID: '0000ffb2-0000-1000-8000-00805f9b34fb',
  bytes: fromHex(hex),
});

describe('isKitchenScale', () => {
  it('kiest een apparaat dat zich in de advertentie als keukenweegschaal meldt, wat de naam ook is', () => {
    expect(isKitchenScale(device({ manufacturerData: KITCHEN_ADVERT }))).toBe(true);
    expect(isKitchenScale(device({ serviceUUIDs: ['FFB0'], name: 'MY_SCALE', manufacturerData: KITCHEN_ADVERT }))).toBe(true);
  });

  it('slaat een personenweegschaal met dezelfde dienst en naam over', () => {
    expect(isKitchenScale(device({ serviceUUIDs: ['FFB0'], name: 'MY_SCALE', manufacturerData: BODY_ADVERT }))).toBe(false);
    expect(isKitchenScale(device({ serviceUUIDs: ['FFB0'] }))).toBe(false);
    expect(isKitchenScale(device({ name: 'KN2432LB' }))).toBe(false);
  });
});

describe('bleKitchenScale', () => {
  it('scan meldt een keukenweegschaal één keer en stopt', () => {
    const bt = createFakeBluetooth();
    const found: { id: string; name: string }[] = [];
    const stop = bleKitchenScale(bt.service, createFrameLog()).scan((d) => found.push(d));
    bt.advertise(device({ serviceUUIDs: ['FFB0'], name: 'MY_SCALE', manufacturerData: KITCHEN_ADVERT }));
    bt.advertise(device({ serviceUUIDs: ['FFB0'], name: 'MY_SCALE', manufacturerData: KITCHEN_ADVERT }));
    bt.advertise(device({ id: 'p', serviceUUIDs: ['FFB0'], name: 'e.volve-10765', manufacturerData: BODY_ADVERT }));
    bt.advertise(device({ id: 'h', name: 'Koptelefoon' }));
    expect(found).toEqual([{ id: 'k1', name: 'MY_SCALE' }]);
    stop();
    expect(bt.scans[0].stopped).toBe(true);
  });

  it('scan geeft een schaal zonder naam de naam Keukenweegschaal', () => {
    const bt = createFakeBluetooth();
    const found: { id: string; name: string }[] = [];
    bleKitchenScale(bt.service, createFrameLog()).scan((d) => found.push(d));
    bt.advertise(device({ manufacturerData: KITCHEN_ADVERT }));
    expect(found).toEqual([{ id: 'k1', name: 'Keukenweegschaal' }]);
  });

  it('watch verbindt alleen met de dienst FFB0 en meldt elk gewicht in grammen', () => {
    const bt = createFakeBluetooth();
    const weights: [number, boolean][] = [];
    const stop = bleKitchenScale(bt.service, createFrameLog()).watch('k1', (g, stable) => weights.push([g, stable]));
    expect(bt.links[0].deviceId).toBe('k1');
    expect(bt.links[0].services).toEqual(['FFB0']);
    bt.emit(notification(WEIGHT_137));
    bt.emit(notification(WEIGHT_250));
    bt.emit(notification(WEIGHT_250));
    expect(weights).toEqual([
      [137, false],
      [250, true],
      [250, true],
    ]);
    stop();
    expect(bt.links[0].stopped).toBe(true);
  });

  it('watch zet een bericht in het log met het oordeel van de decoder, een herhaling niet nog eens', () => {
    const bt = createFakeBluetooth();
    const log = createFrameLog();
    const weights: number[] = [];
    bleKitchenScale(bt.service, log).watch('k1', (g) => weights.push(g));
    bt.emit(notification(WEIGHT_250));
    bt.emit(notification(WEIGHT_250, 31));
    bt.emit(notification('C0 01 F4 00', 32));
    expect(weights).toEqual([250, 250]);
    expect(log.entries()).toEqual([
      {
        at: new Date(2026, 11, 4, 12, 30),
        source: 'keukenweegschaal',
        device: 'k1',
        characteristic: 'FFB2',
        hex: WEIGHT_250,
        verdict: 'Keukenweegschaal: 250 g, stabiel',
      },
      {
        at: new Date(2026, 11, 4, 12, 32),
        source: 'keukenweegschaal',
        device: 'k1',
        characteristic: 'FFB2',
        hex: 'C0 01 F4 00',
        verdict: 'Keukenweegschaal: geen geldig bericht',
      },
    ]);
  });

  it('watch zet een fout van de verbinding in het log, met het kenmerk als dat bekend is', () => {
    jest.useFakeTimers({ now: new Date(2026, 11, 4, 12, 31) });
    const bt = createFakeBluetooth();
    const log = createFrameLog();
    bleKitchenScale(bt.service, log).watch('k1', () => undefined);
    bt.emit({ type: 'error', message: 'Meldingen van FFB2 mislukt: Encryption is insufficient.', characteristicUUID: 'FFB2' });
    bt.emit({ type: 'error', message: 'Bluetooth staat uit.' });
    expect(log.entries()).toEqual([
      {
        at: new Date(2026, 11, 4, 12, 31),
        source: 'keukenweegschaal',
        device: 'k1',
        characteristic: 'FFB2',
        hex: '',
        verdict: 'Meldingen van FFB2 mislukt: Encryption is insufficient.',
      },
      { at: new Date(2026, 11, 4, 12, 31), source: 'keukenweegschaal', device: 'k1', characteristic: '', hex: '', verdict: 'Bluetooth staat uit.' },
    ]);
    jest.useRealTimers();
  });
});
