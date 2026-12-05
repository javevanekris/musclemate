import { clearAllData, flushRide, loadRoute, memoryStorage, onStorageError, RIDE_WRITE_MS, rehydrateAll, routeKey, saveRoute, setStorage, useRide, useTraining } from '@/data';
import type { KeyValueStorage } from '@/data';
import type { CardioSession, Fix } from '@/domain/types';

const NOW = new Date(2026, 11, 3, 17);
const T0 = NOW.getTime();

let storage: KeyValueStorage;

beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
  storage = memoryStorage();
  setStorage(storage);
  clearAllData();
});

afterEach(() => {
  jest.useRealTimers();
});

// Goede punten, een seconde uit elkaar, ongeveer 4 km/u (kan lopend en fietsend) noordwaarts.
const fixes = (n: number, startSec = 0): Fix[] =>
  Array.from({ length: n }, (_, i) => ({ lat: 52 + (startSec + i) * 0.00001, lon: 5, t: T0 + (startSec + i) * 1000, acc: 5, kmh: 4 }));

const storedPoints = () => JSON.parse(storage.getItem('hs.rit') as string).state.ride.points as unknown[];

const session: CardioSession = {
  id: 'c1', at: NOW.toISOString(), kind: 'fietsen', intensity: 'gemiddeld', minutes: 30, distanceKm: 10, kcal: 300,
};

describe('Lopende rit', () => {
  it('wacht na een terugspringende klok hooguit een schrijfinterval', async () => {
    useRide.getState().startRide('fietsen');
    jest.setSystemTime(T0 - 3 * 3600 * 1000);
    useRide.getState().addFixes(fixes(5));
    jest.advanceTimersByTime(RIDE_WRITE_MS);
    expect(storedPoints()).toHaveLength(5);
  });

  it('bewaart een rit en schrijft punten gebundeld weg', async () => {
    useRide.getState().startRide('fietsen');
    expect(JSON.parse((await storage.getItem('hs.rit'))!).state.ride.kind).toBe('fietsen');
    useRide.getState().addFixes(fixes(5));
    expect(storedPoints()).toHaveLength(0);
    jest.advanceTimersByTime(RIDE_WRITE_MS);
    expect(storedPoints()).toHaveLength(5);
    useRide.getState().addFixes(fixes(2, 6));
    flushRide();
    expect(storedPoints()).toHaveLength(7);
  });

  it('punten in een pauze tellen niet mee, het eerste erna krijgt een markering', () => {
    const r = useRide.getState();
    r.startRide('fietsen'); r.addFixes(fixes(3)); r.pauseRide(); r.addFixes(fixes(3, 4)); r.resumeRide(); r.addFixes(fixes(1, 60));
    const pts = useRide.getState().ride!.points;
    expect(pts).toHaveLength(4);
    expect(pts[3].brk).toBe('pauze');
    expect(useRide.getState().ride!.lastFix?.t).toBe(pts[3].t);
  });

  it('herstart pauzeert de rit', async () => {
    useRide.getState().startRide('wandelen'); useRide.getState().addFixes(fixes(3)); flushRide();
    useRide.setState({ ride: null });
    await rehydrateAll();
    const ride = useRide.getState().ride!;
    expect(ride).toMatchObject({ paused: true, resumePending: true });
    expect(ride.closedAt).toBe(ride.points[2].t);
  });
});

describe('Wegschrijven en wissen', () => {
  it('serialiseert pas bij het wegschrijven: binnen het venster een keer, met de laatste punten', () => {
    const setItem = jest.spyOn(storage, 'setItem');
    useRide.getState().startRide('fietsen');
    expect(setItem).toHaveBeenCalledTimes(1);
    const stringify = jest.spyOn(JSON, 'stringify');
    useRide.getState().addFixes(fixes(2));
    useRide.getState().addFixes(fixes(2, 3));
    useRide.getState().addFixes(fixes(2, 6));
    expect(setItem).toHaveBeenCalledTimes(1);
    expect(stringify).not.toHaveBeenCalled();
    jest.advanceTimersByTime(RIDE_WRITE_MS);
    expect(setItem).toHaveBeenCalledTimes(2);
    expect(stringify).toHaveBeenCalledTimes(1);
    expect(storedPoints()).toHaveLength(6);
    stringify.mockRestore();
  });

  it('clearAllData wist de bewaarde rit ook als het lezen ervan mislukte', async () => {
    const errors: unknown[] = [];
    const stop = onStorageError((e) => errors.push(e));
    await storage.setItem('hs.rit', '{');
    await rehydrateAll();
    clearAllData();
    stop();
    expect(errors.length).toBeGreaterThan(0);
    expect(JSON.parse(storage.getItem('hs.rit') as string).state.ride).toBeNull();
  });

  it('clearAllData wist ook routes waar geen sessie meer naar verwijst', async () => {
    await saveRoute('wees', fixes(2));
    clearAllData();
    for (let i = 0; i < 10; i++) await Promise.resolve();
    expect(await loadRoute('wees')).toBeNull();
  });
});

describe('Routes', () => {
  it('removeCardio verwijdert ook de route', async () => {
    await saveRoute('r1', fixes(2));
    useTraining.getState().addCardio({ ...session, routeId: 'r1' });
    useTraining.getState().removeCardio(useTraining.getState().cardio[0].id);
    await Promise.resolve();
    expect(await loadRoute('r1')).toBeNull();
  });

  it('clearAllData wist rit en routes', async () => {
    await saveRoute('r1', fixes(2));
    useTraining.getState().addCardio({ ...session, routeId: 'r1' });
    useRide.getState().startRide('fietsen');
    clearAllData();
    await Promise.resolve();
    expect(useRide.getState().ride).toBeNull();
    expect(await loadRoute('r1')).toBeNull();
  });

  it('een onleesbare route geeft null', async () => {
    const errors: unknown[] = [];
    const stop = onStorageError((e) => errors.push(e));
    await storage.setItem(routeKey('kapot'), '{');
    expect(await loadRoute('kapot')).toBeNull();
    expect(errors).toHaveLength(1);
    stop();
  });
});
