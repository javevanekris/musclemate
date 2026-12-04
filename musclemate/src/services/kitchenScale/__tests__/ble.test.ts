import { fromHex } from '@/services/bluetooth/bytes';
import { createFrameLog } from '@/services/bluetooth/log';
import { createFakeBluetooth } from '@/services/bluetooth/testing';

import { bleKitchenScale, isKitchenScale } from '../ble';

const device = (over: Partial<Parameters<typeof isKitchenScale>[0]> = {}) => ({
  id: 'k1',
  name: null,
  rssi: -55,
  serviceUUIDs: [],
  manufacturerData: null,
  ...over,
});

describe('isKitchenScale', () => {
  it('kiest een apparaat met de Fitdays-dienst FFB0 dat geen bekende personenweegschaal is', () => {
    expect(isKitchenScale(device({ serviceUUIDs: ['FFB0'] }))).toBe(true);
    expect(isKitchenScale(device({ serviceUUIDs: ['FFB0'], name: 'MY_SCALE' }))).toBe(false);
    expect(isKitchenScale(device({ serviceUUIDs: ['FFB0'], name: 'e.volve-10765' }))).toBe(false);
    expect(isKitchenScale(device({ name: 'KN2432LB' }))).toBe(false);
  });
});

describe('bleKitchenScale', () => {
  it('scan meldt kandidaten één keer en stopt', () => {
    const bt = createFakeBluetooth();
    const found: { id: string; name: string }[] = [];
    const stop = bleKitchenScale(bt.service, createFrameLog()).scan((d) => found.push(d));
    bt.advertise(device({ serviceUUIDs: ['FFB0'], name: 'Chipsea' }));
    bt.advertise(device({ serviceUUIDs: ['FFB0'], name: 'Chipsea' }));
    bt.advertise(device({ id: 'h', name: 'Koptelefoon' }));
    expect(found).toEqual([{ id: 'k1', name: 'Chipsea' }]);
    stop();
    expect(bt.scans[0].stopped).toBe(true);
  });

  it('watch verbindt, zet elke melding in het log en meldt geen grammen zonder protocol', () => {
    const bt = createFakeBluetooth();
    const log = createFrameLog();
    const weights: number[] = [];
    const stop = bleKitchenScale(bt.service, log).watch('k1', (g) => weights.push(g));
    expect(bt.links[0].deviceId).toBe('k1');
    bt.emit({
      type: 'notification',
      at: new Date(2026, 11, 4, 12, 30),
      serviceUUID: 'FFB0',
      characteristicUUID: '0000ffb2-0000-1000-8000-00805f9b34fb',
      bytes: fromHex('C0 01 F4 00'),
    });
    expect(weights).toEqual([]);
    expect(log.entries()).toEqual([
      {
        at: new Date(2026, 11, 4, 12, 30),
        source: 'keukenweegschaal',
        device: 'k1',
        characteristic: 'FFB2',
        hex: 'C0 01 F4 00',
        verdict: 'Keukenweegschaal: protocol nog onbekend',
      },
    ]);
    stop();
    expect(bt.links[0].stopped).toBe(true);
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
