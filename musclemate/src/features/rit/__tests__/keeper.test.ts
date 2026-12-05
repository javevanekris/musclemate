import { renderHook } from 'expo-router/testing-library';
import { AppState } from 'react-native';

import { clearAllData, flushRide, memoryStorage, rehydrateAll, setStorage, useRide } from '@/data';
import { fakeLocation } from '@/services/location/testing';
import { setLocation } from '@/services/location';

import { useRideKeeper } from '../useRideKeeper';
import { trackFixes } from './helpers';

beforeEach(() => {
  setStorage(memoryStorage());
  clearAllData();
});

afterEach(() => {
  flushRide();
  setLocation(null);
  jest.restoreAllMocks();
});

describe('useRideKeeper', () => {
  it('stuurt punten naar de rit en stopt na afmelden', async () => {
    const fake = fakeLocation();
    setLocation(fake.service);
    const view = await renderHook(() => useRideKeeper());
    useRide.getState().startRide('fietsen');
    fake.emit(trackFixes('fietsen', 20, 5));
    expect(useRide.getState().ride!.points).toHaveLength(6);
    await view.unmount();
    fake.emit(trackFixes('fietsen', 20, 5, new Date(2026, 11, 5, 11)));
    expect(useRide.getState().ride!.points).toHaveLength(6);
  });

  it('schrijft de rit weg als de app naar de achtergrond gaat', async () => {
    let listener: (s: string) => void = () => undefined;
    jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, l: (s: string) => void) => {
      listener = l;
      return { remove: () => undefined };
    }) as never);
    setLocation(fakeLocation().service);
    const storage = memoryStorage();
    setStorage(storage);
    await renderHook(() => useRideKeeper());
    useRide.getState().startRide('fietsen');
    useRide.getState().addFixes(trackFixes('fietsen', 20, 3));
    listener('background');
    const saved = JSON.parse((await storage.getItem('hs.rit'))!).state.ride.points;
    expect(saved).toHaveLength(4);
  });

  it('stopt de locatie bij het openen van een rit die de app sloot', async () => {
    useRide.getState().startRide('fietsen');
    useRide.getState().addFixes(trackFixes('fietsen', 20, 3));
    flushRide();
    useRide.setState({ ride: null });
    await rehydrateAll();
    const fake = fakeLocation();
    setLocation(fake.service);
    await fake.service.start('fietsen');
    await renderHook(() => useRideKeeper());
    expect(fake.running()).toBeNull();
  });

  it('stopt de locatie als de rit wegvalt', async () => {
    const fake = fakeLocation();
    setLocation(fake.service);
    await renderHook(() => useRideKeeper());
    useRide.getState().startRide('fietsen');
    await fake.service.start('fietsen');
    expect(fake.running()).toBe('fietsen');
    useRide.setState({ ride: null });
    expect(fake.running()).toBeNull();
  });

  it('stopt de locatie bij het openen zonder rit', async () => {
    const fake = fakeLocation();
    setLocation(fake.service);
    await fake.service.start('wandelen');
    await renderHook(() => useRideKeeper());
    expect(fake.running()).toBeNull();
  });

  it('laat de locatie lopen bij het openen met een lopende rit', async () => {
    const fake = fakeLocation();
    setLocation(fake.service);
    useRide.getState().startRide('wandelen');
    await fake.service.start('wandelen');
    await renderHook(() => useRideKeeper());
    expect(fake.running()).toBe('wandelen');
  });
});
