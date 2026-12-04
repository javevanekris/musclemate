import { fromHex, toHex } from '@/services/bluetooth/bytes';
import { createFrameLog } from '@/services/bluetooth/log';
import { createFakeBluetooth } from '@/services/bluetooth/testing';
import type { GattCharacteristic } from '@/services/bluetooth/types';

import { KITCHEN_USER_ID, REPLY_INTERVAL_MS, SIGN_IN_RETRY_MS, bleKitchenScale, isKitchenScale } from '../ble';
import { KITCHEN_CMD, encodeFrame, userInfoFrame } from '../protocol';

// Zelf samengestelde waarden: fabrikantgegevens met apparaattype 42 (keuken) en 2C (personenweegschaal).
const KITCHEN_ADVERT = fromHex('AC 42 01 02 03 04 05 06');
const BODY_ADVERT = fromHex('AC 2C 01 02 03 04 05 06');
// 250 g stabiel en 137 g nog in beweging.
const WEIGHT_250 = 'AC 42 00 0E 00 01 00 03 D0 90 00 00 00 00 00 00 00 01 00 A6 19';
const WEIGHT_137 = 'AC 42 00 0E 00 00 00 02 17 28 00 00 00 00 00 00 00 01 00 A6 F6';
const FUN_INFO = toHex(encodeFrame(KITCHEN_CMD.funInfo, [1, 2, 3]));
const ACK = 'AC 42 00 02 00 DB 00 A1 7E';
const REPLY = 'AC 42 00 02 00 A0 00 D1 73';

const FFB1: GattCharacteristic = { serviceUUID: 'FFB0', uuid: 'FFB1', notifies: false, readable: false, writable: true };
const FFB2: GattCharacteristic = { serviceUUID: 'FFB0', uuid: 'FFB2', notifies: true, readable: false, writable: false };
const CONNECTED = { type: 'connected' as const, characteristics: [FFB1, FFB2] };

const NOW = new Date(2026, 11, 4, 12, 30);
const later = (ms: number) => new Date(NOW.getTime() + ms);
const signInHex = (at: Date) => toHex(userInfoFrame(at, -at.getTimezoneOffset(), KITCHEN_USER_ID));

const device = (over: Partial<Parameters<typeof isKitchenScale>[0]> = {}) => ({
  id: 'k1',
  name: null,
  rssi: -55,
  serviceUUIDs: [],
  manufacturerData: null,
  ...over,
});

const notification = (hex: string, at: Date = NOW) => ({
  type: 'notification' as const,
  at,
  serviceUUID: 'FFB0',
  characteristicUUID: '0000ffb2-0000-1000-8000-00805f9b34fb',
  bytes: fromHex(hex),
});

/** Laat beloftes afhandelen zonder de nep-klok te verzetten. */
const flush = async () => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};

beforeEach(() => jest.useFakeTimers({ now: NOW }));
afterEach(() => jest.useRealTimers());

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

describe('bleKitchenScale.scan', () => {
  it('meldt een keukenweegschaal één keer en stopt', () => {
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

  it('geeft een schaal zonder naam de naam Keukenweegschaal', () => {
    const bt = createFakeBluetooth();
    const found: { id: string; name: string }[] = [];
    bleKitchenScale(bt.service, createFrameLog()).scan((d) => found.push(d));
    bt.advertise(device({ manufacturerData: KITCHEN_ADVERT }));
    expect(found).toEqual([{ id: 'k1', name: 'Keukenweegschaal' }]);
  });
});

describe('bleKitchenScale.watch: aanmelden', () => {
  it('schrijft het gebruikersbericht naar FFB1 zodra de verbinding staat', async () => {
    const bt = createFakeBluetooth();
    const log = createFrameLog();
    bleKitchenScale(bt.service, log).watch('k1', () => undefined);
    expect(bt.links[0].services).toEqual(['FFB0']);
    expect(bt.writes).toEqual([]);
    bt.emit(CONNECTED);
    expect(bt.writes).toEqual([{ deviceId: 'k1', serviceUUID: 'FFB0', characteristicUUID: 'FFB1', hex: signInHex(NOW) }]);
    await flush();
    expect(log.entries()).toEqual([
      {
        at: NOW,
        source: 'keukenweegschaal',
        device: 'k1',
        characteristic: 'FFB1',
        hex: signInHex(NOW),
        verdict: 'Keukenweegschaal: aanmelding gestuurd',
      },
    ]);
  });

  it('beantwoordt het functiebericht één keer, en opnieuw als de weegschaal het een seconde later nog herhaalt', () => {
    const bt = createFakeBluetooth();
    bleKitchenScale(bt.service, createFrameLog()).watch('k1', () => undefined);
    bt.emit(CONNECTED);
    bt.emit(notification(ACK));
    expect(bt.writes).toHaveLength(1);
    bt.emit(notification(FUN_INFO, later(100)));
    bt.emit(notification(FUN_INFO, later(220)));
    bt.emit(notification(FUN_INFO, later(100 + REPLY_INTERVAL_MS - 1)));
    expect(bt.writes.map((w) => w.hex)).toEqual([signInHex(NOW), REPLY]);
    bt.emit(notification(FUN_INFO, later(100 + REPLY_INTERVAL_MS)));
    expect(bt.writes.map((w) => w.hex)).toEqual([signInHex(NOW), REPLY, REPLY]);
    expect(bt.writes[1]).toEqual({ deviceId: 'k1', serviceUUID: 'FFB0', characteristicUUID: 'FFB1', hex: REPLY });
  });

  it('herhaalt de aanmelding één keer als de weegschaal stil blijft', () => {
    const bt = createFakeBluetooth();
    bleKitchenScale(bt.service, createFrameLog()).watch('k1', () => undefined);
    bt.emit(CONNECTED);
    jest.advanceTimersByTime(SIGN_IN_RETRY_MS - 1);
    expect(bt.writes).toHaveLength(1);
    jest.advanceTimersByTime(1);
    expect(bt.writes.map((w) => w.hex)).toEqual([signInHex(NOW), signInHex(later(SIGN_IN_RETRY_MS))]);
    jest.advanceTimersByTime(SIGN_IN_RETRY_MS * 5);
    expect(bt.writes).toHaveLength(2);
  });

  it('herhaalt de aanmelding niet als de weegschaal iets terugstuurt of de verbinding verbreekt', () => {
    const answered = createFakeBluetooth();
    bleKitchenScale(answered.service, createFrameLog()).watch('k1', () => undefined);
    answered.emit(CONNECTED);
    answered.emit(notification(ACK));
    jest.advanceTimersByTime(SIGN_IN_RETRY_MS * 2);
    expect(answered.writes).toHaveLength(1);

    const dropped = createFakeBluetooth();
    const log = createFrameLog();
    bleKitchenScale(dropped.service, log).watch('k1', () => undefined);
    dropped.emit(CONNECTED);
    dropped.emit({ type: 'disconnected' });
    jest.advanceTimersByTime(SIGN_IN_RETRY_MS * 2);
    expect(dropped.writes).toHaveLength(1);
    expect(log.entries().map((e) => e.verdict)).toContain('Keukenweegschaal: verbinding verbroken');
  });

  it('meldt zich niet aan zonder schrijfbaar kenmerk FFB1 en zet dat in het log', () => {
    const bt = createFakeBluetooth();
    const log = createFrameLog();
    bleKitchenScale(bt.service, log).watch('k1', () => undefined);
    bt.emit({ type: 'connected', characteristics: [FFB2, { ...FFB1, writable: false }] });
    jest.advanceTimersByTime(SIGN_IN_RETRY_MS * 2);
    expect(bt.writes).toEqual([]);
    expect(log.entries().map((e) => e.verdict)).toEqual(['Keukenweegschaal: geen kenmerk FFB1 voor de aanmelding']);
  });

  it('zet een mislukte aanmelding met de reden in het log', async () => {
    const bt = createFakeBluetooth();
    const log = createFrameLog();
    bt.failWrites('Schrijven naar FFB1 mislukt: Encryption is insufficient.');
    bleKitchenScale(bt.service, log).watch('k1', () => undefined);
    bt.emit(CONNECTED);
    await flush();
    expect(log.entries()).toEqual([
      {
        at: NOW,
        source: 'keukenweegschaal',
        device: 'k1',
        characteristic: 'FFB1',
        hex: signInHex(NOW),
        verdict: 'Keukenweegschaal: aanmelding niet gestuurd. Schrijven naar FFB1 mislukt: Encryption is insufficient.',
      },
    ]);
  });

  it('schrijft en meldt niets meer na stoppen', async () => {
    const bt = createFakeBluetooth();
    const log = createFrameLog();
    const weights: number[] = [];
    const stop = bleKitchenScale(bt.service, log).watch('k1', (g) => weights.push(g));
    bt.emit(CONNECTED);
    stop();
    expect(bt.links[0].stopped).toBe(true);
    jest.advanceTimersByTime(SIGN_IN_RETRY_MS * 2);
    bt.emit(CONNECTED);
    bt.emit(notification(FUN_INFO));
    bt.emit(notification(WEIGHT_250));
    await flush();
    expect(bt.writes).toHaveLength(1);
    expect(weights).toEqual([]);
    expect(log.entries()).toEqual([]);
  });
});

describe('bleKitchenScale.watch: wegen', () => {
  it('meldt elk gewicht in grammen', () => {
    const bt = createFakeBluetooth();
    const weights: [number, boolean][] = [];
    const stop = bleKitchenScale(bt.service, createFrameLog()).watch('k1', (g, stable) => weights.push([g, stable]));
    expect(bt.links[0].deviceId).toBe('k1');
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

  it('zet een bericht in het log met het oordeel van de decoder, een herhaling niet nog eens', () => {
    const bt = createFakeBluetooth();
    const log = createFrameLog();
    const weights: number[] = [];
    bleKitchenScale(bt.service, log).watch('k1', (g) => weights.push(g));
    bt.emit(notification(WEIGHT_250));
    bt.emit(notification(WEIGHT_250, later(125)));
    bt.emit(notification('C0 01 F4 00', later(250)));
    expect(weights).toEqual([250, 250]);
    expect(log.entries()).toEqual([
      {
        at: NOW,
        source: 'keukenweegschaal',
        device: 'k1',
        characteristic: 'FFB2',
        hex: WEIGHT_250,
        verdict: 'Keukenweegschaal: 250 g, stabiel',
      },
      {
        at: later(250),
        source: 'keukenweegschaal',
        device: 'k1',
        characteristic: 'FFB2',
        hex: 'C0 01 F4 00',
        verdict: 'Keukenweegschaal: geen geldig bericht',
      },
    ]);
  });

  it('zet een fout van de verbinding in het log, met het kenmerk als dat bekend is', () => {
    const bt = createFakeBluetooth();
    const log = createFrameLog();
    bleKitchenScale(bt.service, log).watch('k1', () => undefined);
    bt.emit({ type: 'error', message: 'Meldingen van FFB2 mislukt: Encryption is insufficient.', characteristicUUID: 'FFB2' });
    bt.emit({ type: 'error', message: 'Bluetooth staat uit.' });
    expect(log.entries()).toEqual([
      {
        at: NOW,
        source: 'keukenweegschaal',
        device: 'k1',
        characteristic: 'FFB2',
        hex: '',
        verdict: 'Meldingen van FFB2 mislukt: Encryption is insufficient.',
      },
      { at: NOW, source: 'keukenweegschaal', device: 'k1', characteristic: '', hex: '', verdict: 'Bluetooth staat uit.' },
    ]);
  });
});
