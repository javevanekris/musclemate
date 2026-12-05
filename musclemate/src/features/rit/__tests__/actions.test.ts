import { renderHook } from 'expo-router/testing-library';

import { clearAllData, flushRide, loadRoute, memoryStorage, routeKey, setStorage, useRide, useSettings, useTraining } from '@/data';
import { setHealth, type HealthService } from '@/services/health';
import { fakeLocation } from '@/services/location/testing';
import { setLocation } from '@/services/location';

import { discardRide, resumeRide, rideWeight, saveRide, startRide } from '../actions';
import { useRideKeeper } from '../useRideKeeper';
import { NOW, trackFixes, weigh } from './helpers';

const saveRideSpy = jest.fn<Promise<void>, [unknown]>();

beforeEach(() => {
  setStorage(memoryStorage());
  clearAllData();
  saveRideSpy.mockReset().mockResolvedValue(undefined);
  setHealth({ saveRide: saveRideSpy } as unknown as HealthService);
});

afterEach(() => {
  flushRide();
  setHealth(null);
  setLocation(null);
});

/** Start een rit met een nepdienst en speelt `sec` seconden af. */
async function ride(kind: 'fietsen' | 'wandelen', kmh: number, sec: number) {
  const fake = fakeLocation();
  setLocation(fake.service);
  await renderHook(() => useRideKeeper());
  expect(await startRide(kind)).toBe('started');
  fake.emit(trackFixes(kind, kmh, sec));
  return fake;
}

describe('rit opslaan mislukt', () => {
  it('zet de rit terug als bewaren faalt', async () => {
    await ride('fietsen', 20, 60);
    flushRide();
    const original = useRide.getState().ride;
    const add = jest.spyOn(useTraining.getState(), 'addCardio').mockImplementation(() => {
      throw new Error('vol');
    });
    await expect(saveRide(true)).rejects.toThrow('vol');
    add.mockRestore();
    expect(useRide.getState().ride).toEqual(original);
    expect(useTraining.getState().cardio).toHaveLength(0);
  });

  it('schrijft de teruggezette rit meteen weg', async () => {
    const storage = memoryStorage();
    setStorage(storage);
    await ride('fietsen', 20, 60);
    const add = jest.spyOn(useTraining.getState(), 'addCardio').mockImplementation(() => {
      throw new Error('vol');
    });
    await expect(saveRide(true)).rejects.toThrow('vol');
    add.mockRestore();
    const saved = JSON.parse((await storage.getItem('hs.rit'))!).state.ride;
    expect(saved?.points).toHaveLength(61);
  });
});

describe('rit starten', () => {
  it('zonder locatiedienst start er geen rit', async () => {
    setLocation(null);
    expect(await startRide('fietsen')).toBe('unsupported');
    expect(useRide.getState().ride).toBeNull();
  });

  it('geweigerde toestemming start geen rit', async () => {
    setLocation(fakeLocation({ permission: 'denied' }).service);
    expect(await startRide('fietsen')).toBe('denied');
    expect(useRide.getState().ride).toBeNull();
  });

  it('een lopende rit hervat je alleen als hij gepauzeerd is', async () => {
    const fake = await ride('fietsen', 20, 5);
    await resumeRide();
    expect(useRide.getState().ride!.resumePending).toBe(false);
    useRide.getState().pauseRide();
    await resumeRide();
    expect(useRide.getState().ride).toMatchObject({ paused: false, resumePending: true });
    expect(fake.running()).toBe('fietsen');
  });
});

describe('metingen die niet starten', () => {
  const failing = () => {
    const fake = fakeLocation();
    return { ...fake.service, start: () => Promise.reject(new Error('x')) };
  };

  it('start geen rit als de metingen niet starten', async () => {
    setLocation(failing());
    expect(await startRide('fietsen')).toBe('failed');
    expect(useRide.getState().ride).toBeNull();
  });

  it('hervatten dat mislukt laat de rit gepauzeerd staan', async () => {
    await ride('fietsen', 20, 5);
    useRide.getState().pauseRide();
    const before = useRide.getState().ride;
    setLocation(failing());
    await expect(resumeRide()).rejects.toThrow('x');
    expect(useRide.getState().ride).toEqual(before);
    expect(useRide.getState().ride!.paused).toBe(true);
  });
});

describe('rit opslaan', () => {
  it('de sessie staat er ook als de route nooit klaar komt', async () => {
    const storage = memoryStorage();
    const setItem = storage.setItem.bind(storage);
    storage.setItem = (k, v) => (k.startsWith(routeKey('')) ? new Promise(() => undefined) : setItem(k, v));
    setStorage(storage);
    await ride('fietsen', 20, 60);
    void saveRide(true);
    expect(useTraining.getState().cardio).toHaveLength(1);
    expect(useRide.getState().ride).toBeNull();
  });

  it('slaat een rit op als cardio, met route, en stuurt hem naar Apple Health', async () => {
    useSettings.getState().update({ healthEnabled: true });
    weigh(80);
    const fake = await ride('fietsen', 20, 600);
    const id = await saveRide(true);
    const s = useTraining.getState().cardio.find((c) => c.id === id)!;
    expect(s).toMatchObject({ kind: 'fietsen', intensity: 'gemiddeld', minutes: 10 });
    expect(s.distanceKm).toBeCloseTo(3.33, 1);
    expect(s).not.toHaveProperty('counts');
    expect(await loadRoute(s.routeId!)).toHaveLength(601);
    expect(saveRideSpy).toHaveBeenCalledWith(expect.objectContaining({ kind: 'fietsen', kcal: s.kcal }));
    expect(useRide.getState().ride).toBeNull();
    expect(fake.running()).toBeNull();
  });

  it('een korte rit telt niet mee voor het weekdoel', async () => {
    await ride('wandelen', 5, 120);
    const id = await saveRide(false);
    expect(useTraining.getState().cardio.find((c) => c.id === id)!.counts).toBe(false);
  });

  it('Apple Health uit: niets naar Health', async () => {
    useSettings.getState().update({ healthEnabled: false });
    await ride('fietsen', 20, 60);
    await saveRide(true);
    expect(saveRideSpy).not.toHaveBeenCalled();
  });

  it('mislukt Health, dan blijft de rit staan', async () => {
    useSettings.getState().update({ healthEnabled: true });
    saveRideSpy.mockRejectedValue(new Error('geen recht'));
    await ride('fietsen', 20, 60);
    const id = await saveRide(true);
    expect(useTraining.getState().cardio.some((c) => c.id === id)).toBe(true);
  });

  it('rit zonder punten wordt 1 minuut en 0 km', async () => {
    setLocation(fakeLocation().service);
    await startRide('wandelen');
    const id = await saveRide(true);
    expect(useTraining.getState().cardio.find((c) => c.id === id)).toMatchObject({ minutes: 1, distanceKm: 0 });
  });

  it('zonder rit geeft opslaan null', async () => {
    expect(await saveRide(true)).toBeNull();
  });

  it('twee keer opslaan geeft maar een sessie', async () => {
    await ride('fietsen', 20, 60);
    const [a, b] = await Promise.all([saveRide(true), saveRide(true)]);
    expect([a, b].filter(Boolean)).toHaveLength(1);
    expect(useTraining.getState().cardio).toHaveLength(1);
  });
});

describe('rit weggooien', () => {
  it('weggooien stopt de locatie en wist de rit', async () => {
    const fake = await ride('fietsen', 20, 30);
    await discardRide();
    expect(useRide.getState().ride).toBeNull();
    expect(fake.running()).toBeNull();
    expect(useTraining.getState().cardio).toHaveLength(0);
  });
});

describe('gewicht voor de schatting', () => {
  it('neemt het laatst gemeten gewicht, anders de terugval', () => {
    expect(rideWeight()).toEqual({ kg: 75, measured: false });
    weigh(82, NOW);
    expect(rideWeight()).toEqual({ kg: 82, measured: true });
  });
});
