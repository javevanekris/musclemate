import { AppState } from 'react-native';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { clearAllData, flushRide, memoryStorage, rehydrateAll, setStorage, useRide, useSettings } from '@/data';
import type { Fix } from '@/domain/types';
import { setLocation } from '@/services/location';
import { fakeLocation } from '@/services/location/testing';

import { startRide } from '../actions';
import { NOW, trackFixes } from './helpers';

jest.setTimeout(30000);

beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
  setStorage(memoryStorage());
  clearAllData();
  useSettings.getState().update({ onboarded: true });
});

afterEach(() => {
  jest.restoreAllMocks();
  flushRide();
  setLocation(null);
  jest.useRealTimers();
});

const open = (url: string) => renderRouter('./app', { initialUrl: url });

/** Een rit die loopt met de nepdienst, geopend op het scherm. */
async function riding(opts: Parameters<typeof fakeLocation>[0] = {}) {
  const fake = fakeLocation(opts);
  setLocation(fake.service);
  await startRide('fietsen');
  await open('/rit/bezig');
  return fake;
}

describe('Scherm Rit bezig', () => {
  it('zoekt eerst gps en toont daarna snelheid en waarden', async () => {
    const fake = await riding();
    expect(screen.getByText('GPS zoeken')).toBeTruthy();
    await act(() => fake.emit(trackFixes('fietsen', 20, 120)));
    expect(screen.getByText('GPS goed')).toBeTruthy();
    expect(screen.getByText('Snelheid nu')).toBeTruthy();
    expect(screen.getByText('km afstand')).toBeTruthy();
    expect(screen.getByText('0,67')).toBeTruthy(); // 2 minuten op 20 km/u
    expect(screen.getByText('Sinds 10:00')).toBeTruthy();
    expect(screen.getByText('Blijft meten als je telefoon op slot gaat')).toBeTruthy();
    expect(screen.getByLabelText('Kaart met je route en je plek')).toBeTruthy();
  });

  it('staat stil bij een stoplicht', async () => {
    const fake = await riding();
    const moving = trackFixes('fietsen', 20, 60);
    const last = moving[moving.length - 1];
    const waiting: Fix[] = Array.from({ length: 30 }, (_, i) => ({ ...last, t: last.t + (i + 1) * 1000 }));
    await act(() => fake.emit([...moving, ...waiting]));
    expect(screen.getByText('Stilstand, de tijd staat stil')).toBeTruthy();
    expect(screen.getByText('Gaat vanzelf verder zodra je weer rijdt')).toBeTruthy();
  });

  it('pauze, hervatten en afronden', async () => {
    const fake = await riding();
    await act(() => fake.emit(trackFixes('fietsen', 20, 30)));
    await fireEvent.press(screen.getByRole('button', { name: 'Pauze' }));
    expect(screen.getByText('Gepauzeerd')).toBeTruthy();
    expect(screen.getByText('Je rit wordt pas bewaard als je hem opslaat')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Hervatten' }));
    expect(fake.running()).toBe('fietsen');
    expect(useRide.getState().ride?.paused).toBe(false);
    await fireEvent.press(screen.getByRole('button', { name: 'Pauze' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Afronden' }));
    expect(screen).toHavePathname('/rit/klaar');
  });

  it('Geen GPS na 15 seconden zonder punten', async () => {
    const fake = await riding();
    await act(() => fake.emit(trackFixes('fietsen', 20, 0)));
    expect(screen.getByText('GPS goed')).toBeTruthy();
    await act(() => jest.advanceTimersByTime(16000));
    expect(screen.getByText('Geen GPS')).toBeTruthy();
  });

  it('toont dat de app gesloten was', async () => {
    setLocation(fakeLocation().service);
    await startRide('fietsen');
    useRide.getState().addFixes(trackFixes('fietsen', 20, 120));
    flushRide();
    useRide.setState({ ride: null });
    await rehydrateAll();
    await open('/rit/bezig');
    expect(screen.getByText(/^De app was gesloten vanaf \d{1,2}:\d{2}$/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Hervatten' })).toBeTruthy();
  });

  it('rekent en tekent niet opnieuw in de achtergrond en loopt bij als de app terugkomt', async () => {
    const listeners: ((state: string) => void)[] = [];
    jest.spyOn(AppState, 'addEventListener').mockImplementation(((_type: never, l: (state: string) => void) => {
      listeners.push(l);
      return { remove: () => undefined };
    }) as never);
    const fake = await riding();
    await act(() => fake.emit(trackFixes('fietsen', 20, 120)));
    expect(screen.getByText('0,67')).toBeTruthy();
    const app = AppState as { currentState: unknown };
    const original = app.currentState; // in jest een mockfunctie
    app.currentState = 'background';
    await act(() => fake.emit(trackFixes('fietsen', 20, 240, new Date(NOW.getTime() + 121000))));
    expect(useRide.getState().ride!.points.length).toBeGreaterThan(200); // de store meet door
    expect(screen.getByText('0,67')).toBeTruthy(); // het scherm houdt de laatste stand
    app.currentState = original;
    await act(async () => listeners.forEach((l) => l('active')));
    expect(screen.queryByText('0,67')).toBeNull();
    expect(screen.getByText('1,92')).toBeTruthy();
  });

  it('zonder rit een weg terug', async () => {
    await open('/rit/bezig');
    expect(screen.getByText('Er loopt geen rit')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Naar Training' })).toBeTruthy();
  });

  it('meldt dat meten alleen met het scherm aan gaat als iemand geen altijd gaf', async () => {
    const fake = await riding({ permissionState: 'bij gebruik' });
    await act(() => fake.emit(trackFixes('fietsen', 20, 30)));
    expect(screen.getByText('Meet alleen zolang het scherm aan is')).toBeTruthy();
  });
});
