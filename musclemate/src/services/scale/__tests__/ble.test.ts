import { fromHex } from '@/services/bluetooth/bytes';
import { createFrameLog } from '@/services/bluetooth/log';
import { createFakeBluetooth } from '@/services/bluetooth/testing';
import type { GattCharacteristic } from '@/services/bluetooth/types';

import { FINAL_WAIT_MS, MEASURE_TIMEOUT_MS, bleScale, isBodyScale } from '../ble';
import type { ScaleReading } from '../types';

const FFB2: GattCharacteristic = { serviceUUID: 'FFB0', uuid: 'FFB2', notifies: true, readable: false, writable: false };
const FFB3: GattCharacteristic = { serviceUUID: 'FFB0', uuid: 'FFB3', notifies: true, readable: false, writable: false };

// Echte opnames uit openScale PR 1534 (ALPHA Smart Scale PRO 3).
const AC_LIVE = 'AC 27 00 69 5B 8A 02 00 30 01 00 00 00 00 00 00 00 24 D5 1A';
const AC_LOCKED = 'AC 27 80 69 5B 8A 02 00 30 01 00 00 00 00 00 00 00 24 D5 1A';
const AC_FINAL = 'AC 27 01 00 01 D5 01 80 69 5B 8A 00 00 00 00 00 00 24 D6 00';

const device = (over: Partial<Parameters<typeof isBodyScale>[0]> = {}) => ({
  id: 'd1',
  name: null,
  rssi: -60,
  serviceUUIDs: [],
  manufacturerData: null,
  ...over,
});

beforeEach(() => jest.useFakeTimers({ now: new Date(2026, 11, 4, 7, 5) }));
afterEach(() => jest.useRealTimers());

describe('isBodyScale', () => {
  it('herkent de gedeelde dienst FFB0 en de namen uit de bronnen', () => {
    expect(isBodyScale(device({ serviceUUIDs: ['0000ffb0-0000-1000-8000-00805f9b34fb'] }))).toBe(true);
    expect(isBodyScale(device({ name: 'MY_SCALE' }))).toBe(true);
    expect(isBodyScale(device({ name: 'JEETIF2421' }))).toBe(true);
    expect(isBodyScale(device({ name: 'e.volve-10765' }))).toBe(true);
    expect(isBodyScale(device({ name: 'AirPods', serviceUUIDs: ['180F'] }))).toBe(false);
  });

  it('slaat een keukenweegschaal over, ook met dezelfde dienst en naam', () => {
    // Zelf samengestelde fabrikantgegevens: apparaattype 42 is keuken, 2C een personenweegschaal.
    const kitchen = { name: 'MY_SCALE', serviceUUIDs: ['FFB0'], manufacturerData: fromHex('AC 42 01 02 03 04 05 06') };
    const body = { name: 'MY_SCALE', serviceUUIDs: ['FFB0'], manufacturerData: fromHex('AC 2C 01 02 03 04 05 06') };
    expect(isBodyScale(device(kitchen))).toBe(false);
    expect(isBodyScale(device(body))).toBe(true);
  });
});

describe('bleScale.scan', () => {
  it('meldt alleen weegschalen, elk één keer, en stopt het zoeken', () => {
    const bt = createFakeBluetooth();
    const found: { id: string; name: string }[] = [];
    const stop = bleScale(bt.service, createFrameLog()).scan((d) => found.push(d));
    bt.advertise(device({ id: 'a', name: 'AirPods' }));
    bt.advertise(device({ id: 's', name: 'MY_SCALE' }));
    bt.advertise(device({ id: 's', name: 'MY_SCALE' }));
    bt.advertise(device({ id: 'x', serviceUUIDs: ['FFB0'] }));
    expect(found).toEqual([
      { id: 's', name: 'MY_SCALE' },
      { id: 'x', name: 'Weegschaal' },
    ]);
    stop();
    expect(bt.scans[0].stopped).toBe(true);
  });
});

describe('bleScale.measure', () => {
  const setup = () => {
    const bt = createFakeBluetooth();
    const log = createFrameLog();
    const frames: ScaleReading[] = [];
    const m = bleScale(bt.service, log).measure('d1', (f) => frames.push(f));
    const outcome = { value: undefined as unknown, error: undefined as unknown };
    m.result.then((v) => (outcome.value = v)).catch((e) => (outcome.error = e));
    const notify = (hex: string, characteristicUUID = 'FFB2') =>
      bt.emit({ type: 'notification', at: new Date(), serviceUUID: 'FFB0', characteristicUUID, bytes: fromHex(hex) });
    return { bt, log, frames, m, outcome, notify };
  };
  const flush = () => Promise.resolve().then(() => undefined);

  it('luistert alleen naar de dienst FFB0 en levert gewicht en impedantie', async () => {
    const { bt, frames, outcome, notify } = setup();
    expect(bt.links[0]).toMatchObject({ deviceId: 'd1', services: ['FFB0'] });
    bt.emit({ type: 'connected', characteristics: [FFB2, FFB3] });
    notify(AC_LIVE);
    notify(AC_LOCKED);
    notify(AC_FINAL);
    await flush();
    expect(frames).toEqual([
      { kind: 'live', weightKg: 88.97, stable: false },
      { kind: 'live', weightKg: 88.97, stable: true },
      { kind: 'final', weightKg: 88.97, impedanceOhm: 469 },
    ]);
    expect(outcome.value).toEqual({ weightKg: 88.97, impedanceOhm: 469 });
    expect(bt.links[0].stopped).toBe(true);
  });

  it('schrijft elk bericht in het log, met het oordeel van de decoder', () => {
    const { bt, log, notify } = setup();
    bt.emit({ type: 'connected', characteristics: [FFB2] });
    notify(AC_LIVE);
    notify('01 02 03');
    expect(log.entries()).toEqual([
      expect.objectContaining({
        source: 'weegschaal',
        device: 'd1',
        characteristic: 'FFB2',
        hex: AC_LIVE,
        verdict: 'AC 27 D5: live gewicht 88,97 kg, nog niet stabiel',
      }),
      expect.objectContaining({ hex: '01 02 03', verdict: 'Onbekend bericht' }),
    ]);
  });

  it('zonder eindresultaat telt het stabiele gewicht na een tijd, zonder impedantie', async () => {
    const { bt, outcome, notify } = setup();
    bt.emit({ type: 'connected', characteristics: [FFB2] });
    notify(AC_LOCKED);
    jest.advanceTimersByTime(FINAL_WAIT_MS - 1);
    await flush();
    expect(outcome.value).toBeUndefined();
    jest.advanceTimersByTime(1);
    await flush();
    expect(outcome.value).toEqual({ weightKg: 88.97, impedanceOhm: null });
  });

  it('cancel stopt de verbinding en wijst de uitkomst af', async () => {
    const { bt, m, outcome } = setup();
    m.cancel();
    await flush();
    expect(bt.links[0].stopped).toBe(true);
    expect(outcome.error).toEqual(new Error('Meting gestopt'));
  });

  it('na cancel komen er geen berichten meer door', () => {
    const { m, frames, notify } = setup();
    m.cancel();
    notify(AC_LIVE);
    expect(frames).toEqual([]);
  });

  it('zonder FFB0 met meldingen wordt de weegschaal niet herkend', async () => {
    const { bt, outcome } = setup();
    bt.emit({ type: 'connected', characteristics: [] });
    await flush();
    expect(outcome.error).toEqual(new Error('Deze weegschaal wordt nog niet herkend. Bekijk de berichten in Diagnose.'));
    expect(bt.links[0].stopped).toBe(true);
  });

  it('een fout van Bluetooth wordt de foutmelding', async () => {
    const { bt, outcome } = setup();
    bt.emit({ type: 'error', message: 'Bluetooth staat uit' });
    await flush();
    expect(outcome.error).toEqual(new Error('Bluetooth staat uit'));
  });

  it('verbroken na een stabiel gewicht levert dat gewicht; ervoor is het een fout', async () => {
    const a = setup();
    a.bt.emit({ type: 'connected', characteristics: [FFB2] });
    a.notify(AC_LOCKED);
    a.bt.emit({ type: 'disconnected' });
    await flush();
    expect(a.outcome.value).toEqual({ weightKg: 88.97, impedanceOhm: null });

    const b = setup();
    b.bt.emit({ type: 'connected', characteristics: [FFB2] });
    b.bt.emit({ type: 'disconnected' });
    await flush();
    expect(b.outcome.error).toEqual(new Error('De verbinding met de weegschaal is verbroken'));
  });

  // Vorm van de Evolve EV10765 met verzonnen waarden, zie protocol.test.ts.
  const EVOLVE_SETTLED = '90000700a203256119a40008';
  const EVOLVE_SEGMENTS = [25, 300, 295, 250, 245, 22, 270, 265.5, 225, 220.5];
  const EVOLVE_RESULT = '02002600a7000000c9256119a4000a00fa0bb80b8609c4099200dc0a8c0a5f08ca089d010203040100fa0a';

  it('het resultaat van de Evolve komt 16 seconden na het stabiele gewicht en telt nog mee', async () => {
    const { bt, outcome, notify } = setup();
    bt.emit({ type: 'connected', characteristics: [FFB2, FFB3] });
    notify(EVOLVE_SETTLED);
    jest.advanceTimersByTime(16000);
    await flush();
    expect(outcome.value).toBeUndefined();
    notify(EVOLVE_RESULT, 'FFB3');
    await flush();
    expect(outcome.value).toEqual({ weightKg: 72.1, impedanceOhm: 537.3, impedancesOhm: EVOLVE_SEGMENTS });
  });

  it('wie laat op de weegschaal stapt krijgt de volle wachttijd op het resultaat', async () => {
    const { bt, outcome, notify } = setup();
    bt.emit({ type: 'connected', characteristics: [FFB2, FFB3] });
    jest.advanceTimersByTime(MEASURE_TIMEOUT_MS - 1000);
    notify(EVOLVE_SETTLED);
    jest.advanceTimersByTime(FINAL_WAIT_MS - 1);
    await flush();
    expect(outcome.error).toBeUndefined();
    expect(outcome.value).toBeUndefined();
    notify(EVOLVE_RESULT, 'FFB3');
    await flush();
    expect(outcome.value).toEqual({ weightKg: 72.1, impedanceOhm: 537.3, impedancesOhm: EVOLVE_SEGMENTS });
  });

  it('zonder meting binnen de tijd komt er een melding', async () => {
    const { outcome } = setup();
    jest.advanceTimersByTime(MEASURE_TIMEOUT_MS);
    await flush();
    expect(outcome.error).toEqual(new Error('Geen meting ontvangen van de weegschaal'));
  });
});
