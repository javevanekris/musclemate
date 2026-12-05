import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { AppState, Share, type AppStateStatus } from 'react-native';

import {
  clearAllData, loadDemoData, memoryStorage, setStorage, useBody, useSettings, useSleep, useTraining,
} from '@/data';
import type { SleepNight, WeightEntry, Workout } from '@/domain/types';
import { fromHex } from '@/services/bluetooth/bytes';
import { setBluetooth } from '@/services/bluetooth';
import { frameLog } from '@/services/bluetooth/log';
import { createFakeBluetooth } from '@/services/bluetooth/testing';
import { health as realHealth, setHealth, type HealthService } from '@/services/health';
import { setLocation } from '@/services/location';
import { fakeLocation } from '@/services/location/testing';
import { setScale } from '@/services/scale';
import { useHealthToday } from '@/features/start/healthSync';

// Vrijdag 4 december 2026, 9:30.
const NOW = new Date(2026, 11, 4, 9, 30);

jest.setTimeout(30000);

beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
  setStorage(memoryStorage());
  clearAllData();
  frameLog.clear();
  useHealthToday.setState({ date: null, steps: null, activeKcal: null });
  useSettings.getState().update({ onboarded: true });
});

afterEach(() => {
  setHealth(null);
  setLocation(null);
  setScale(null);
  setBluetooth(null);
  jest.restoreAllMocks();
  jest.useRealTimers();
});

const open = (url: string) => renderRouter('./app', { initialUrl: url });
const settle = () => act(async () => undefined);
// De scan bundelt advertenties en zet ze ongeveer elke 500 ms op het scherm en in het log.
// Telt de timers nadat de aanraakanimaties zijn uitgelopen, zodat alleen blijvende timers (de scantimer) meetellen.
const timers = async () => {
  await act(async () => jest.advanceTimersByTime(100));
  return jest.getTimerCount();
};
const flushScan = () => act(async () => jest.advanceTimersByTime(500));
const noNaN = () => expect(JSON.stringify(screen.toJSON())).not.toContain('NaN');

const healthNight = (date: string, minutes: number): SleepNight => ({
  date,
  bedAt: new Date(`${date}T00:00:00`).toISOString(),
  wakeAt: new Date(`${date}T07:00:00`).toISOString(),
  minutes,
  source: 'health',
});

type Calls = { sleep: number; saveWorkout: Workout[]; saveWeight: WeightEntry[] };

const fakeHealth = (over: Partial<HealthService> = {}) => {
  const calls: Calls = { sleep: 0, saveWorkout: [], saveWeight: [] };
  setHealth({
    ...realHealth,
    available: () => Promise.resolve(true),
    requestAccess: () => Promise.resolve('granted'),
    sleep: () => {
      calls.sleep += 1;
      return Promise.resolve([healthNight('2026-12-03', 410), healthNight('2026-12-04', 432)]);
    },
    weights: () =>
      Promise.resolve([{ id: 'health-u1', at: new Date(2026, 11, 4, 7, 2).toISOString(), weightKg: 82.1, source: 'health' }]),
    steps: () => Promise.resolve(4210),
    activeKcal: () => Promise.resolve(312),
    saveWorkout: (w) => {
      calls.saveWorkout.push(w);
      return Promise.resolve();
    },
    saveWeight: (e) => {
      calls.saveWeight.push(e);
      return Promise.resolve();
    },
    ...over,
  });
  return calls;
};

describe('Apple Health synchroniseren', () => {
  it('met Health aan komen nachten, gewichten en de stappen van vandaag binnen', async () => {
    useSettings.getState().update({ healthEnabled: true });
    useTraining.setState({ routines: [], workouts: [], active: null });
    fakeHealth();
    await open('/');
    await settle();
    expect(useSleep.getState().nights.map((n) => [n.date, n.minutes])).toEqual([
      ['2026-12-03', 410],
      ['2026-12-04', 432],
    ]);
    expect(useBody.getState().weights).toEqual([expect.objectContaining({ id: 'health-u1', weightKg: 82.1 })]);
    // De iPhone houdt de tekstregel; de rij met een balk is alleen voor Android.
    expect(screen.getByText('Vandaag 4.210 stappen en 312 kcal actief, uit Apple Health')).toBeTruthy();
    expect(screen.queryByText('kcal verbrand')).toBeNull();
    noNaN();
  });

  it('met Health uit wordt er niets gelezen en staat er geen stappenregel', async () => {
    const calls = fakeHealth();
    await open('/');
    await settle();
    expect(calls.sleep).toBe(0);
    expect(useSleep.getState().nights).toEqual([]);
    expect(screen.queryByText(/stappen/)).toBeNull();
  });

  it('een handmatige nacht op dezelfde datum blijft staan', async () => {
    useSettings.getState().update({ healthEnabled: true });
    const manual: SleepNight = { ...healthNight('2026-12-04', 300), source: 'handmatig' };
    useSleep.getState().upsertNight(manual);
    fakeHealth();
    await open('/');
    await settle();
    expect(useSleep.getState().nights.find((n) => n.date === '2026-12-04')).toEqual(manual);
    expect(useSleep.getState().nights).toHaveLength(2);
  });

  it('terug naar de app synchroniseert opnieuw', async () => {
    const listeners: ((s: AppStateStatus) => void)[] = [];
    jest.spyOn(AppState, 'addEventListener').mockImplementation((type, listener) => {
      if (type === 'change') listeners.push(listener as (s: AppStateStatus) => void);
      return { remove: () => undefined } as ReturnType<typeof AppState.addEventListener>;
    });
    useSettings.getState().update({ healthEnabled: true });
    const calls = fakeHealth();
    await open('/');
    await settle();
    expect(calls.sleep).toBe(1);
    await act(async () => listeners.forEach((l) => l('active')));
    expect(calls.sleep).toBe(2);
  });

  it('toegang geven in Health zet de synchronisatie aan', async () => {
    const calls = fakeHealth();
    await open('/start/health');
    await fireEvent.press(screen.getByText('Toegang geven'));
    await settle();
    expect(calls.sleep).toBeGreaterThan(0);
    expect(useSleep.getState().nights).toHaveLength(2);
  });

  it('Slaap haalt bij openen de nachten op', async () => {
    useSettings.getState().update({ healthEnabled: true });
    const calls = fakeHealth();
    await open('/slaap');
    await settle();
    expect(calls.sleep).toBeGreaterThan(0);
    expect(screen.getByText('7:12')).toBeTruthy();
  });

  it('een opgeslagen training gaat naar Apple Health', async () => {
    useSettings.getState().update({ healthEnabled: true });
    const calls = fakeHealth();
    useTraining.getState().startWorkout('push-a');
    useTraining.getState().logSet({ exerciseId: 'bankdrukken', weightKg: 70, reps: 8 });
    await open('/training/klaar');
    await fireEvent.press(screen.getByText('Opslaan'));
    await settle();
    expect(calls.saveWorkout).toHaveLength(1);
    expect(calls.saveWorkout[0]).toMatchObject({ routineId: 'push-a', finishedAt: expect.any(String) });
  });

  it('met Health uit gaat een training niet naar Apple Health', async () => {
    const calls = fakeHealth();
    useTraining.getState().startWorkout('push-a');
    useTraining.getState().logSet({ exerciseId: 'bankdrukken', weightKg: 70, reps: 8 });
    await open('/training/klaar');
    await fireEvent.press(screen.getByText('Opslaan'));
    await settle();
    expect(calls.saveWorkout).toEqual([]);
  });

  it('een handmatig gewicht gaat naar Apple Health', async () => {
    useSettings.getState().update({ healthEnabled: true });
    const calls = fakeHealth({ weights: () => Promise.resolve([]) });
    await open('/gewicht/wegen');
    await act(() => jest.advanceTimersByTime(21000));
    await fireEvent.changeText(screen.getByLabelText('Gewicht in kg'), '82,4');
    await fireEvent.press(screen.getByText('Opslaan'));
    await settle();
    expect(calls.saveWeight).toEqual([expect.objectContaining({ weightKg: 82.4, source: 'handmatig' })]);
  });

  it('een meting van de weegschaal gaat naar Apple Health', async () => {
    useSettings.getState().update({ healthEnabled: true });
    const calls = fakeHealth({ weights: () => Promise.resolve([]) });
    setScale({
      scan: (onDevice) => {
        onDevice({ id: 's1', name: 'Weegschaal' });
        return () => undefined;
      },
      measure: () => ({ result: Promise.resolve({ weightKg: 82.4, impedanceOhm: null }), cancel: () => undefined }),
    });
    await open('/gewicht/wegen');
    await settle();
    expect(calls.saveWeight).toEqual([expect.objectContaining({ weightKg: 82.4, source: 'weegschaal' })]);
  });
});

describe('Diagnose', () => {
  const AC_LIVE = 'AC 27 00 69 5B 8A 02 00 30 01 00 00 00 00 00 00 00 24 D5 1A';

  it('zonder Bluetooth (web en tests) toont het een gewone regel, met lege stores', async () => {
    await open('/diagnose');
    await settle();
    expect(screen.getByText('Diagnose')).toBeTruthy();
    expect(screen.getByText('Bluetooth is alleen beschikbaar in de iPhone-app')).toBeTruthy();
    expect(screen.getByText('Niet beschikbaar')).toBeTruthy();
    expect(screen.getByText('Nog geen berichten')).toBeTruthy();
    expect(screen.getByText('Deel log')).toBeTruthy();
    expect(screen.queryByText('Zoeken')).toBeNull();
    noNaN();
  });

  it('toont de locatietoestemming en geen locatieproef meer', async () => {
    setLocation(fakeLocation({ permissionState: 'bij gebruik' }).service);
    await open('/diagnose');
    await settle();
    expect(screen.getByText('Locatie: bij gebruik')).toBeTruthy();
    expect(screen.queryByText('Start proef')).toBeNull();
  });

  it('toont welke build draait, zodat duidelijk is welke versie op de iPhone staat', async () => {
    process.env.EXPO_PUBLIC_BUILD = 'abc1234';
    try {
      await open('/diagnose');
      await settle();
      expect(screen.getByText('Build abc1234')).toBeTruthy();
    } finally {
      delete process.env.EXPO_PUBLIC_BUILD;
    }
  });

  it('zonder buildnummer (web en tests) staat er geen buildregel', async () => {
    await open('/diagnose');
    await settle();
    expect(screen.queryByText(/^Build /)).toBeNull();
  });

  it('rendert ook met demodata', async () => {
    loadDemoData(NOW);
    await open('/diagnose');
    await settle();
    expect(screen.getByText('Bluetooth is alleen beschikbaar in de iPhone-app')).toBeTruthy();
    noNaN();
  });

  it('toont de status van Apple Health', async () => {
    fakeHealth({
      status: () =>
        Promise.resolve({
          available: true,
          request: 'asked',
          write: [
            { kind: 'workout', state: 'authorized' },
            { kind: 'bodyMass', state: 'denied' },
            { kind: 'bodyFat', state: 'notDetermined' },
          ],
        }),
    });
    await open('/diagnose');
    await settle();
    expect(screen.getByText('Beschikbaar')).toBeTruthy();
    expect(screen.getByText('Ja')).toBeTruthy();
    expect(screen.getByText('Toegestaan')).toBeTruthy();
    expect(screen.getByText('Geweigerd')).toBeTruthy();
    expect(screen.getByText('Niet gevraagd')).toBeTruthy();
  });

  it('zoekt apparaten, verbindt, logt elk bericht met oordeel en deelt het log', async () => {
    const bt = createFakeBluetooth();
    setBluetooth(bt.service);
    const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    await open('/diagnose');
    await settle();
    expect(screen.getByText('Bluetooth staat aan')).toBeTruthy();

    await fireEvent.press(screen.getByText('Zoeken'));
    expect(bt.scans).toHaveLength(1);
    await act(async () => {
      bt.advertise({ id: 'd1', name: 'MY_SCALE', rssi: -70, serviceUUIDs: ['FFB0'], manufacturerData: fromHex('AC 27 01') });
      bt.advertise({ id: 'd1', name: 'MY_SCALE', rssi: -60, serviceUUIDs: ['FFB0'], manufacturerData: fromHex('AC 27 01') });
      bt.advertise({ id: 'd2', name: null, rssi: -90, serviceUUIDs: [], manufacturerData: null });
    });
    // Advertenties komen gebundeld op het scherm, ongeveer twee keer per seconde.
    expect(screen.queryByText('MY_SCALE')).toBeNull();
    await flushScan();
    expect(screen.getAllByText('MY_SCALE')).toHaveLength(1);
    // Nederlandse notatie met een echt minteken (U+2212), zoals overal in de app.
    expect(screen.getByText('−60 dBm')).toBeTruthy();
    expect(screen.getByText('Diensten: FFB0')).toBeTruthy();
    expect(screen.getByText('Fabrikant: AC 27 01')).toBeTruthy();
    expect(screen.getByText('Zonder naam')).toBeTruthy();

    await fireEvent.press(screen.getAllByText('MY_SCALE')[0]);
    expect(bt.scans[0].stopped).toBe(true);
    expect(bt.links[0]).toMatchObject({ deviceId: 'd1', services: undefined });
    await act(async () => {
      bt.emit({
        type: 'connected',
        characteristics: [
          { serviceUUID: 'FFB0', uuid: 'FFB1', notifies: false, readable: false, writable: true },
          { serviceUUID: 'FFB0', uuid: 'FFB2', notifies: true, readable: false, writable: false },
        ],
      });
      bt.emit({ type: 'notification', at: new Date(2026, 11, 4, 9, 30, 5), serviceUUID: 'FFB0', characteristicUUID: 'FFB2', bytes: fromHex(AC_LIVE) });
      bt.emit({ type: 'notification', at: new Date(2026, 11, 4, 9, 30, 6), serviceUUID: 'FFB0', characteristicUUID: 'FFB2', bytes: fromHex('01 02') });
    });
    expect(screen.getByText('FFB0 / FFB1: schrijven')).toBeTruthy();
    expect(screen.getByText('FFB0 / FFB2: meldingen')).toBeTruthy();
    expect(screen.getByText(AC_LIVE)).toBeTruthy();
    expect(screen.getByText('AC 27 D5: live gewicht 88,97 kg, nog niet stabiel')).toBeTruthy();
    expect(screen.getByText('Onbekend bericht')).toBeTruthy();

    await fireEvent.press(screen.getByText('Deel log'));
    expect(share).toHaveBeenCalledTimes(1);
    const message = (share.mock.calls[0][0] as { message?: string }).message ?? '';
    expect(message).toContain('MuscleMate Bluetooth-log, 3 berichten');
    expect(message).toContain('MY_SCALE  advertentie  AC 27 01  advertentie');
    expect(message).toContain('AC 27 D5: live gewicht 88,97 kg, nog niet stabiel');

    await fireEvent.press(screen.getByText('Verbreken'));
    expect(bt.links[0].stopped).toBe(true);

    await fireEvent.press(screen.getByText('Wis log'));
    expect(screen.getByText('Nog geen berichten')).toBeTruthy();
  });

  it('weggaan stopt het zoeken en de verbinding', async () => {
    const bt = createFakeBluetooth();
    setBluetooth(bt.service);
    await open('/instellingen');
    await fireEvent.press(screen.getByText('Diagnose'));
    await settle();
    await fireEvent.press(screen.getByText('Zoeken'));
    await act(async () => bt.advertise({ id: 'd1', name: 'MY_SCALE', rssi: -60, serviceUUIDs: [], manufacturerData: null }));
    await flushScan();
    await fireEvent.press(screen.getByText('MY_SCALE'));
    await fireEvent.press(screen.getByText('Zoeken'));
    expect(bt.scans).toHaveLength(2);
    await act(async () => router.back());
    expect(screen).toHavePathname('/instellingen');
    expect(bt.scans[1].stopped).toBe(true);
    expect(bt.links[0].stopped).toBe(true);
  });

  it('een fout op één kenmerk staat bij de verbinding en in het log, en de verbinding blijft', async () => {
    const bt = createFakeBluetooth();
    setBluetooth(bt.service);
    await open('/diagnose');
    await settle();
    await fireEvent.press(screen.getByText('Zoeken'));
    await act(async () => bt.advertise({ id: 'd1', name: 'MY_SCALE', rssi: -60, serviceUUIDs: ['FFB0'], manufacturerData: null }));
    await flushScan();
    await fireEvent.press(screen.getByText('MY_SCALE'));
    await act(async () => {
      bt.emit({ type: 'connected', characteristics: [{ serviceUUID: 'FFB0', uuid: 'FFB2', notifies: true, readable: false, writable: false }] });
      bt.emit({ type: 'error', message: 'Meldingen van FFB2 mislukt: Encryption is insufficient.', characteristicUUID: 'FFB2' });
    });
    expect(screen.getByText('Verbonden met MY_SCALE')).toBeTruthy();
    expect(screen.getAllByText('Meldingen van FFB2 mislukt: Encryption is insufficient.')).toHaveLength(2);
    expect(frameLog.entries()).toEqual([
      {
        at: expect.any(Date),
        source: 'diagnose',
        device: 'MY_SCALE',
        characteristic: 'FFB2',
        hex: '',
        verdict: 'Meldingen van FFB2 mislukt: Encryption is insufficient.',
      },
    ]);
    expect(screen.getByText('Verbreken')).toBeTruthy();
  });

  describe('advertenties', () => {
    const ad = (hex: string, extra: Partial<{ id: string; name: string | null }> = {}) => ({
      id: 'd1', name: 'MY_SCALE', rssi: -60, serviceUUIDs: [], manufacturerData: fromHex(hex), ...extra,
    });
    const startScan = async () => {
      const bt = createFakeBluetooth();
      setBluetooth(bt.service);
      await open('/diagnose');
      await settle();
      await fireEvent.press(screen.getByText('Zoeken'));
      return bt;
    };

    it('twee advertenties van één apparaat met andere fabrikantgegevens geven twee logregels', async () => {
      const bt = await startScan();
      await act(async () => {
        bt.advertise(ad('AC 27 01'));
        bt.advertise(ad('AC 27 02'));
      });
      await flushScan();
      expect(frameLog.entries().map((e) => [e.source, e.device, e.characteristic, e.hex, e.verdict])).toEqual([
        ['diagnose', 'MY_SCALE', 'advertentie', 'AC 27 01', 'advertentie'],
        ['diagnose', 'MY_SCALE', 'advertentie', 'AC 27 02', 'advertentie'],
      ]);
      expect(screen.getByText('AC 27 02')).toBeTruthy();
    });

    it('dezelfde fabrikantgegevens twee keer geven één logregel, ook in een volgende ronde', async () => {
      const bt = await startScan();
      await act(async () => {
        bt.advertise(ad('AC 27 01'));
        bt.advertise(ad('AC 27 01'));
      });
      await flushScan();
      await act(async () => bt.advertise(ad('AC 27 01', { name: null })));
      await flushScan();
      expect(frameLog.entries()).toHaveLength(1);
    });

    it('een apparaat zonder naam staat met zijn id in het log, en zonder fabrikantgegevens komt er niets in', async () => {
      const bt = await startScan();
      await act(async () => {
        bt.advertise(ad('01 02', { id: 'AAAA-1111', name: null }));
        bt.advertise({ id: 'd9', name: 'Stil', rssi: -80, serviceUUIDs: [], manufacturerData: null });
      });
      await flushScan();
      expect(frameLog.entries().map((e) => e.device)).toEqual(['AAAA-1111']);
    });

    it('apparaten van Apple vullen het log niet', async () => {
      const bt = await startScan();
      await act(async () => {
        bt.advertise(ad('4C 00 10 05', { id: 'phone', name: null }));
        bt.advertise(ad('4C 00 0C 0E', { id: 'phone', name: null }));
      });
      await flushScan();
      expect(frameLog.entries()).toHaveLength(0);
    });

    it('het scherm ververst bij een lawine advertenties maar één keer per 500 ms', async () => {
      const bt = await startScan();
      await act(async () => {
        for (let i = 0; i < 200; i += 1) bt.advertise(ad('AC 27 01', { id: `d${i % 5}`, name: `Apparaat ${i % 5}` }));
      });
      expect(screen.queryByText('Apparaat 0')).toBeNull();
      await flushScan();
      expect(screen.getByText('Apparaat 0')).toBeTruthy();
      expect(screen.getByText('Apparaat 4')).toBeTruthy();
    });

    it('stoppen met zoeken zet wat nog wacht op het scherm en ruimt de timer op', async () => {
      const bt = createFakeBluetooth();
      setBluetooth(bt.service);
      await open('/diagnose');
      await settle();
      const idle = await timers();
      await fireEvent.press(screen.getByText('Zoeken'));
      expect(await timers()).toBe(idle + 1);
      await act(async () => bt.advertise(ad('AC 27 01')));
      await fireEvent.press(screen.getByText('Stop zoeken'));
      expect(screen.getByText('MY_SCALE')).toBeTruthy();
      expect(frameLog.entries()).toHaveLength(1);
      expect(await timers()).toBe(idle);
    });

    it('Wis log vergeet ook wat al gezien was: dezelfde advertentie komt daarna opnieuw in het log', async () => {
      const bt = await startScan();
      await act(async () => bt.advertise(ad('AC 27 01')));
      await flushScan();
      expect(frameLog.entries()).toHaveLength(1);
      await act(async () => bt.advertise(ad('AC 27 02')));
      await fireEvent.press(screen.getByText('Wis log'));
      expect(frameLog.entries()).toHaveLength(0);
      await flushScan();
      expect(frameLog.entries()).toHaveLength(0);
      await act(async () => bt.advertise(ad('AC 27 01')));
      await flushScan();
      expect(frameLog.entries().map((e) => e.hex)).toEqual(['AC 27 01']);
    });

    it('Deel log bevat advertenties die nog wachten', async () => {
      const bt = await startScan();
      const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined });
      await act(async () => bt.advertise(ad('AC 27 01')));
      await fireEvent.press(screen.getByText('Deel log'));
      expect((share.mock.calls[0][0] as { message?: string }).message).toContain('advertentie  AC 27 01  advertentie');
    });

    it('leest de Bluetooth-toestand opnieuw na de eerste advertentie', async () => {
      let state: 'unknown' | 'on' = 'unknown';
      const bt = createFakeBluetooth();
      const service = { ...bt.service, state: () => Promise.resolve(state) };
      setBluetooth(service);
      await open('/diagnose');
      await settle();
      expect(screen.getByText('Toestand van Bluetooth onbekend')).toBeTruthy();
      await fireEvent.press(screen.getByText('Zoeken'));
      await settle();
      state = 'on';
      await act(async () => bt.advertise(ad('AC 27 01')));
      await settle();
      expect(screen.getByText('Bluetooth staat aan')).toBeTruthy();
    });

    it('zet na weggaan geen toestand meer en laat geen timer achter', async () => {
      let resolveState: (s: 'on') => void = () => undefined;
      const bt = createFakeBluetooth();
      const service = { ...bt.service, state: jest.fn(() => new Promise<'on'>((resolve) => { resolveState = resolve; })) };
      setBluetooth(service);
      const spy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
      await open('/instellingen');
      await fireEvent.press(screen.getByText('Diagnose'));
      await settle();
      const idle = await timers();
      await fireEvent.press(screen.getByText('Zoeken'));
      expect(await timers()).toBe(idle + 1);
      await act(async () => router.back());
      await act(async () => resolveState('on'));
      expect(spy).not.toHaveBeenCalled();
      expect(await timers()).toBeLessThanOrEqual(idle);
    });
  });

  it('meldt het als Bluetooth uit staat', async () => {
    setBluetooth(createFakeBluetooth('off').service);
    await open('/diagnose');
    await settle();
    expect(screen.getByText('Bluetooth staat uit')).toBeTruthy();
  });
});
