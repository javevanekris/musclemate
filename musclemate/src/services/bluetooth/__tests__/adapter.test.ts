import { bleScale } from '@/services/scale/ble';

import {
  BLE_ERROR,
  STATE_ERROR,
  createBleAdapter,
  linkGate,
  mapState,
  monitorErrorText,
  scanStep,
  type BleCharacteristicLike,
  type BleErrorLike,
  type BleManagerLike,
  type BleScannedDeviceLike,
} from '../adapter';
import { fromHex } from '../bytes';
import { createFrameLog } from '../log';
import type { LinkEvent, NearbyDevice } from '../types';

const LONG = (s: string) => `0000${s.toLowerCase()}-0000-1000-8000-00805f9b34fb`;
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
/** Hex → base64, zoals react-native-ble-plx waarden levert. */
const b64 = (hex: string) => {
  const bits = [...fromHex(hex)].map((b) => b.toString(2).padStart(8, '0')).join('');
  const chars = (bits.padEnd(Math.ceil(bits.length / 6) * 6, '0').match(/.{6}/g) ?? []).map((s) => ALPHABET[parseInt(s, 2)]);
  return chars.join('').padEnd(Math.ceil(chars.length / 4) * 4, '=');
};
const AC_LIVE = 'AC 27 00 69 5B 8A 02 00 30 01 00 00 00 00 00 00 00 24 D5 1A';

type MonitorListener = (error: BleErrorLike | null, ch: BleCharacteristicLike | null) => void;

/**
 * Nep-BleManager met het gedrag van react-native-ble-plx dat de adapter gebruikt: onStateChange(…, true) meldt de
 * huidige toestand asynchroon, één scan tegelijk, monitor geeft per kenmerk een luisteraar.
 */
function fakeManager(initial: string) {
  let state = initial;
  const stateListeners = new Set<(s: string) => void>();
  const scanListeners: ((error: BleErrorLike | null, device: BleScannedDeviceLike | null) => void)[] = [];
  const monitors = new Map<string, { listener: MonitorListener; removed: boolean }>();
  const disconnect: (() => void)[] = [];
  const calls = {
    scanStarts: 0,
    scanStops: 0,
    connects: [] as string[],
    cancels: [] as string[],
    writes: [] as { uuid: string; value: string }[],
  };
  let writeFailure: BleErrorLike | null = null;

  const characteristic = (uuid: string, notifies: boolean): BleCharacteristicLike => ({
    serviceUUID: LONG('FFB0'),
    uuid: LONG(uuid),
    value: null,
    isNotifiable: notifies,
    isIndicatable: false,
    isReadable: false,
    isWritableWithResponse: !notifies,
    isWritableWithoutResponse: false,
    monitor: (listener) => {
      const entry = { listener, removed: false };
      monitors.set(uuid, entry);
      return { remove: () => (entry.removed = true) };
    },
    writeWithResponse: async (value) => {
      if (writeFailure) throw writeFailure;
      calls.writes.push({ uuid, value });
    },
  });

  const manager: BleManagerLike = {
    state: async () => state,
    onStateChange: (listener, emitCurrentState) => {
      stateListeners.add(listener);
      if (emitCurrentState) void Promise.resolve().then(() => stateListeners.has(listener) && listener(state));
      return { remove: () => stateListeners.delete(listener) };
    },
    startDeviceScan: async (_uuids, _options, listener) => {
      calls.scanStarts++;
      scanListeners.push(listener);
    },
    stopDeviceScan: async () => {
      calls.scanStops++;
    },
    connectToDevice: async (id) => {
      calls.connects.push(id);
      return {
        discoverAllServicesAndCharacteristics: async () => undefined,
        services: async () => [
          { uuid: LONG('FFB0'), characteristics: async () => [characteristic('FFB1', false), characteristic('FFB2', true)] },
          { uuid: LONG('180F'), characteristics: async () => [characteristic('2A19', true)] },
        ],
      };
    },
    onDeviceDisconnected: (_id, listener) => {
      disconnect.push(listener);
      return { remove: () => undefined };
    },
    cancelDeviceConnection: async (id) => {
      calls.cancels.push(id);
    },
  };

  return {
    manager,
    calls,
    monitors,
    stateListeners,
    setState: (s: string) => {
      state = s;
      [...stateListeners].forEach((l) => l(s));
    },
    advertise: (name: string) =>
      scanListeners[scanListeners.length - 1]?.(null, {
        id: 'd1',
        name,
        localName: null,
        rssi: -61,
        serviceUUIDs: [LONG('FFB0')],
        manufacturerData: b64('AC 27'),
      }),
    scanError: () => scanListeners[scanListeners.length - 1]?.({ errorCode: 102, message: 'BluetoothLE is powered off' }, null),
    /** Het apparaat verbreekt de verbinding. */
    drop: () => disconnect.forEach((l) => l()),
    failWrites: (error: BleErrorLike | null) => {
      writeFailure = error;
    },
  };
}

/** Laat beloftes (en de asynchrone huidige toestand) afhandelen zonder de nep-klok te verzetten. */
const flush = async () => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe('mapState', () => {
  it('vertaalt de toestanden van react-native-ble-plx', () => {
    expect(mapState('PoweredOn')).toBe('on');
    expect(mapState('PoweredOff')).toBe('off');
    expect(mapState('Unauthorized')).toBe('unauthorized');
    expect(mapState('Unsupported')).toBe('unsupported');
    expect(mapState('Unknown')).toBe('unknown');
    expect(mapState('Resetting')).toBe('unknown');
  });
});

describe('scanStep', () => {
  it('start bij PoweredOn, stopt bij elke andere toestand en start opnieuw bij de volgende PoweredOn', () => {
    expect(scanStep(false, 'Unknown')).toEqual({ scanning: false, action: 'none' });
    expect(scanStep(false, 'PoweredOn')).toEqual({ scanning: true, action: 'start' });
    expect(scanStep(true, 'PoweredOn')).toEqual({ scanning: true, action: 'none' });
    expect(scanStep(true, 'PoweredOff')).toEqual({ scanning: false, action: 'stop' });
    expect(scanStep(true, 'Resetting')).toEqual({ scanning: false, action: 'stop' });
    expect(scanStep(false, 'Unauthorized')).toEqual({ scanning: false, action: 'none' });
  });
});

describe('linkGate', () => {
  it('wacht zolang de toestand onbekend is of herstart, en verbindt bij PoweredOn', () => {
    expect(linkGate('Unknown')).toBe('wait');
    expect(linkGate('Resetting')).toBe('wait');
    expect(linkGate('PoweredOn')).toBe('go');
  });

  it('meldt een toestand die niet kan werken meteen in het Nederlands', () => {
    expect(linkGate('Unauthorized')).toEqual({ error: 'Bluetooth is niet toegestaan. Zet het aan in Instellingen, Privacy, Bluetooth.' });
    expect(linkGate('Unsupported')).toEqual({ error: 'Dit toestel ondersteunt geen Bluetooth LE.' });
    expect(linkGate('PoweredOff')).toEqual({ error: STATE_ERROR.off });
  });
});

describe('monitorErrorText', () => {
  it('negeert alleen annuleren en verbreken', () => {
    for (const code of [BLE_ERROR.managerDestroyed, BLE_ERROR.cancelled, BLE_ERROR.disconnected, BLE_ERROR.notConnected]) {
      expect(monitorErrorText({ errorCode: code, message: 'weg' }, 'FFB2')).toBeNull();
    }
  });

  it('noemt bij elke andere fout het kenmerk en de reden', () => {
    expect(
      monitorErrorText(
        { errorCode: 403, message: 'Characteristic notify change failed', reason: 'Encryption is insufficient.' },
        'FFB2',
      ),
    ).toBe('Meldingen van FFB2 mislukt: Encryption is insufficient.');
    expect(monitorErrorText({ errorCode: 0, message: 'Unknown error occurred', reason: null }, 'FFB2')).toBe(
      'Meldingen van FFB2 mislukt: Unknown error occurred',
    );
    expect(monitorErrorText({ errorCode: 0 }, 'FFB2')).toBe('Meldingen van FFB2 mislukt: onbekende fout');
  });
});

describe('createBleAdapter.scan', () => {
  it('start pas bij PoweredOn, ook als de toestand langer dan 5 s onbekend blijft (toestemmingsvraag open)', async () => {
    const fake = fakeManager('Unknown');
    const found: NearbyDevice[] = [];
    const stop = createBleAdapter(() => fake.manager).scan((d) => found.push(d));
    await flush();
    jest.advanceTimersByTime(30000);
    await flush();
    expect(fake.calls.scanStarts).toBe(0);

    fake.setState('PoweredOn');
    expect(fake.calls.scanStarts).toBe(1);
    fake.advertise('MY_SCALE');
    expect(found).toEqual([
      { id: 'd1', name: 'MY_SCALE', rssi: -61, serviceUUIDs: ['FFB0'], manufacturerData: fromHex('AC 27') },
    ]);
    stop();
  });

  it('PoweredOff en daarna PoweredOn start het zoeken, en na uit en aan opnieuw', async () => {
    const fake = fakeManager('PoweredOff');
    const stop = createBleAdapter(() => fake.manager).scan(() => undefined);
    await flush();
    expect(fake.calls.scanStarts).toBe(0);
    fake.setState('PoweredOn');
    expect(fake.calls.scanStarts).toBe(1);
    fake.setState('PoweredOff');
    expect(fake.calls.scanStops).toBe(1);
    fake.setState('PoweredOn');
    expect(fake.calls.scanStarts).toBe(2);
    stop();
  });

  it('start meteen als Bluetooth al aan staat, en na een scanfout opnieuw bij de volgende PoweredOn', async () => {
    const fake = fakeManager('PoweredOn');
    const stop = createBleAdapter(() => fake.manager).scan(() => undefined);
    await flush();
    expect(fake.calls.scanStarts).toBe(1);
    fake.scanError();
    fake.setState('PoweredOn');
    expect(fake.calls.scanStarts).toBe(2);
    stop();
  });

  it('stoppen zegt het toestandsabonnement op en stopt het zoeken', async () => {
    const fake = fakeManager('PoweredOn');
    const found: NearbyDevice[] = [];
    const stop = createBleAdapter(() => fake.manager).scan((d) => found.push(d));
    await flush();
    stop();
    expect(fake.stateListeners.size).toBe(0);
    expect(fake.calls.scanStops).toBe(1);
    fake.advertise('MY_SCALE');
    fake.setState('PoweredOff');
    fake.setState('PoweredOn');
    expect(found).toEqual([]);
    expect(fake.calls.scanStarts).toBe(1);
  });

  it('een oude stopfunctie stopt een nieuwere scan niet', async () => {
    const fake = fakeManager('PoweredOn');
    const adapter = createBleAdapter(() => fake.manager);
    const stopOld = adapter.scan(() => undefined);
    await flush();
    const stopNew = adapter.scan(() => undefined);
    await flush();
    expect(fake.calls.scanStarts).toBe(2);
    stopOld();
    expect(fake.calls.scanStops).toBe(0);
    stopNew();
    expect(fake.calls.scanStops).toBe(1);
  });
});

describe('createBleAdapter.listen', () => {
  const setup = (initial: string, services?: string[]) => {
    const fake = fakeManager(initial);
    const events: LinkEvent[] = [];
    const stop = createBleAdapter(() => fake.manager).listen('d1', (e) => events.push(e), services);
    return { fake, events, stop };
  };

  it('wacht zolang de toestand onbekend is of herstart, zonder eigen tijdslimiet, en verbindt bij PoweredOn', async () => {
    const { fake, events, stop } = setup('Unknown', ['FFB0']);
    await flush();
    jest.advanceTimersByTime(30000);
    fake.setState('Resetting');
    await flush();
    expect(events).toEqual([]);
    expect(fake.calls.connects).toEqual([]);

    fake.setState('PoweredOn');
    await flush();
    expect(fake.calls.connects).toEqual(['d1']);
    expect(fake.stateListeners.size).toBe(0);
    expect(events).toEqual([
      {
        type: 'connected',
        characteristics: [
          { serviceUUID: 'FFB0', uuid: 'FFB1', notifies: false, readable: false, writable: true },
          { serviceUUID: 'FFB0', uuid: 'FFB2', notifies: true, readable: false, writable: false },
        ],
      },
    ]);
    expect([...fake.monitors.keys()]).toEqual(['FFB2']);
    stop();
  });

  it('Unauthorized geeft meteen een Nederlandse fout en verbindt niet', async () => {
    const { fake, events } = setup('Unauthorized');
    await flush();
    expect(events).toEqual([{ type: 'error', message: 'Bluetooth is niet toegestaan. Zet het aan in Instellingen, Privacy, Bluetooth.' }]);
    expect(fake.calls.connects).toEqual([]);
    expect(fake.stateListeners.size).toBe(0);
  });

  it('Unsupported, ook als die pas na het wachten komt, geeft meteen een Nederlandse fout', async () => {
    const { fake, events } = setup('Unknown');
    await flush();
    fake.setState('Unsupported');
    await flush();
    expect(events).toEqual([{ type: 'error', message: 'Dit toestel ondersteunt geen Bluetooth LE.' }]);
    expect(fake.calls.connects).toEqual([]);
  });

  it('stoppen tijdens het wachten zegt het toestandsabonnement op en verbindt nooit', async () => {
    const { fake, events, stop } = setup('Unknown');
    await flush();
    stop();
    fake.setState('PoweredOn');
    await flush();
    expect(fake.stateListeners.size).toBe(0);
    expect(fake.calls.connects).toEqual([]);
    expect(events).toEqual([]);
  });

  it('geeft meldingen door met korte UUIDs en bytes', async () => {
    const { fake, events, stop } = setup('PoweredOn', ['FFB0']);
    await flush();
    jest.setSystemTime(new Date(2026, 11, 4, 7, 5));
    fake.monitors.get('FFB2')?.listener(null, { serviceUUID: LONG('FFB0'), uuid: LONG('FFB2'), value: b64(AC_LIVE) } as BleCharacteristicLike);
    expect(events[1]).toEqual({
      type: 'notification',
      at: new Date(2026, 11, 4, 7, 5),
      serviceUUID: 'FFB0',
      characteristicUUID: 'FFB2',
      bytes: fromHex(AC_LIVE),
    });
    stop();
    expect(fake.monitors.get('FFB2')?.removed).toBe(true);
    expect(fake.calls.cancels).toEqual(['d1']);
  });

  it('een monitorfout die geen verbreken is komt door met het kenmerk', async () => {
    const { fake, events, stop } = setup('PoweredOn', ['FFB0']);
    await flush();
    fake.monitors.get('FFB2')?.listener(
      { errorCode: 403, message: 'Characteristic notify change failed', reason: 'Encryption is insufficient.' },
      null,
    );
    expect(events[1]).toEqual({
      type: 'error',
      message: 'Meldingen van FFB2 mislukt: Encryption is insufficient.',
      characteristicUUID: 'FFB2',
    });
    stop();
  });

  it('een verbreek- of annuleerfout van monitor wordt genegeerd', async () => {
    const { fake, events, stop } = setup('PoweredOn', ['FFB0']);
    await flush();
    const listener = fake.monitors.get('FFB2')?.listener;
    listener?.({ errorCode: BLE_ERROR.disconnected, message: 'Device d1 was disconnected' }, null);
    listener?.({ errorCode: BLE_ERROR.cancelled, message: 'Operation was cancelled' }, null);
    listener?.({ errorCode: BLE_ERROR.notConnected, message: 'Device d1 is not connected' }, null);
    expect(events.map((e) => e.type)).toEqual(['connected']);
    stop();
  });

  it('bleScale.measure faalt meteen met de monitorfout in plaats van na 60 s zonder meting', async () => {
    const fake = fakeManager('PoweredOn');
    const scale = bleScale(createBleAdapter(() => fake.manager), createFrameLog());
    const outcome: { error?: Error } = {};
    const { result } = scale.measure('d1', () => undefined);
    result.catch((e: Error) => (outcome.error = e));
    await flush();
    fake.monitors.get('FFB2')?.listener({ errorCode: 403, message: 'notify change failed', reason: 'Encryption is insufficient.' }, null);
    await flush();
    expect(outcome.error).toEqual(new Error('Meldingen van FFB2 mislukt: Encryption is insufficient.'));
    expect(fake.calls.cancels).toEqual(['d1']);
  });
});

describe('createBleAdapter.write', () => {
  const setup = async (services?: string[]) => {
    const fake = fakeManager('PoweredOn');
    const adapter = createBleAdapter(() => fake.manager);
    const events: LinkEvent[] = [];
    const stop = adapter.listen('d1', (e) => events.push(e), services);
    await flush();
    return { fake, adapter, events, stop };
  };

  it('schrijft de bytes als base64 naar een kenmerk van de open verbinding', async () => {
    const { fake, adapter, stop } = await setup(['FFB0']);
    await adapter.write('d1', 'FFB0', LONG('FFB1'), fromHex('AC 42 00 D4'));
    expect(fake.calls.writes).toEqual([{ uuid: 'FFB1', value: b64('AC 42 00 D4') }]);
    stop();
  });

  it('meldt de verbinding pas nadat de abonnementen op meldingen zijn aangevraagd', async () => {
    const fake = fakeManager('PoweredOn');
    let monitorsAtConnect = -1;
    const stop = createBleAdapter(() => fake.manager).listen(
      'd1',
      (e) => {
        if (e.type === 'connected') monitorsAtConnect = fake.monitors.size;
      },
      ['FFB0'],
    );
    await flush();
    expect(monitorsAtConnect).toBe(1);
    stop();
  });

  it('weigert zonder verbinding, buiten de diensten van de verbinding en bij een kenmerk dat alleen meldt', async () => {
    const { fake, adapter, stop } = await setup(['FFB0']);
    const bytes = fromHex('AC 42');
    await expect(adapter.write('x9', 'FFB0', 'FFB1', bytes)).rejects.toThrow('Schrijven naar FFB1 mislukt: geen verbinding met dit kenmerk');
    await expect(adapter.write('d1', '180F', '2A19', bytes)).rejects.toThrow('Schrijven naar 2A19 mislukt: geen verbinding met dit kenmerk');
    await expect(adapter.write('d1', 'FFB0', 'FFB2', bytes)).rejects.toThrow('Schrijven naar FFB2 mislukt: het kenmerk neemt geen berichten aan');
    expect(fake.calls.writes).toEqual([]);
    stop();
  });

  it('schrijft niet meer na stoppen of nadat het apparaat de verbinding verbreekt', async () => {
    const stopped = await setup(['FFB0']);
    stopped.stop();
    await expect(stopped.adapter.write('d1', 'FFB0', 'FFB1', fromHex('AC 42'))).rejects.toThrow('geen verbinding');

    const dropped = await setup(['FFB0']);
    dropped.fake.drop();
    await expect(dropped.adapter.write('d1', 'FFB0', 'FFB1', fromHex('AC 42'))).rejects.toThrow('geen verbinding');
    expect(dropped.events.map((e) => e.type)).toEqual(['connected', 'disconnected']);
    expect(dropped.fake.calls.writes).toEqual([]);
  });

  it('geeft de reden van iOS door als het schrijven mislukt', async () => {
    const { fake, adapter, stop } = await setup(['FFB0']);
    fake.failWrites({ errorCode: 401, message: 'Characteristic write failed', reason: 'Encryption is insufficient.' });
    await expect(adapter.write('d1', 'FFB0', 'FFB1', fromHex('AC 42'))).rejects.toThrow(
      'Schrijven naar FFB1 mislukt: Encryption is insufficient.',
    );
    stop();
  });
});
