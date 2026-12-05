import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { clearAllData, flushRide, memoryStorage, setStorage, useRide, useSettings, useTraining } from '@/data';
import { setLocation } from '@/services/location';
import { fakeLocation } from '@/services/location/testing';

import { NOW } from './helpers';

jest.setTimeout(30000);

beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
  setStorage(memoryStorage());
  clearAllData();
  useSettings.getState().update({ onboarded: true });
});

afterEach(() => {
  flushRide();
  setLocation(null);
  jest.useRealTimers();
});

const open = (url: string) => renderRouter('./app', { initialUrl: url });

describe('Knoppen Wandelen en Fietsen', () => {
  it('toont de twee knoppen en start een fietsrit', async () => {
    setLocation(fakeLocation().service);
    await open('/training');
    expect(screen.getByText('Naar buiten, met kaart en snelheid')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Fietsen' }));
    expect(useRide.getState().ride?.kind).toBe('fietsen');
    expect(screen).toHavePathname('/rit/bezig');
  });
  it('zonder toestemming een melding met de instellingen', async () => {
    setLocation(fakeLocation({ permission: 'denied' }).service);
    await open('/training');
    await fireEvent.press(screen.getByRole('button', { name: 'Wandelen' }));
    expect(screen.getByText('Zonder toegang tot je locatie kan MuscleMate je rit niet volgen.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Instellingen' })).toBeTruthy();
  });
  it('op web zegt de knop dat het alleen in de app werkt', async () => {
    setLocation(null);
    await open('/training');
    await fireEvent.press(screen.getByRole('button', { name: 'Wandelen' }));
    expect(screen.getByText('Een rit volgen kan alleen in de iPhone-app.')).toBeTruthy();
  });
  it('als de metingen niet starten staat er een eigen melding met de instellingen', async () => {
    const fake = fakeLocation();
    setLocation({ ...fake.service, start: () => Promise.reject(new Error('uit')) });
    await open('/training');
    await fireEvent.press(screen.getByRole('button', { name: 'Wandelen' }));
    expect(screen.getByText('De metingen starten niet. Staat Locatievoorzieningen aan?')).toBeTruthy();
    expect(screen.queryByText('Een rit volgen kan alleen in de iPhone-app.')).toBeNull();
    expect(screen.getByRole('button', { name: 'Instellingen' })).toBeTruthy();
    expect(useRide.getState().ride).toBeNull();
  });
  it('een lopende rit geeft Ga verder met je rit', async () => {
    useRide.getState().startRide('wandelen');
    await open('/training');
    expect(screen.queryByRole('button', { name: 'Fietsen' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Ga verder met je rit' }));
    expect(screen).toHavePathname('/rit/bezig');
  });
  it('een krachttraining en een rit lopen naast elkaar', async () => {
    useTraining.getState().startWorkout(useTraining.getState().routines[0]?.id ?? null);
    useRide.getState().startRide('fietsen');
    await open('/training');
    expect(screen.getByText('Ga verder met training')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Ga verder met je rit' })).toBeTruthy();
  });
  it('een tweede tik tijdens de toestemmingsvraag start geen tweede rit', async () => {
    let grant: (p: 'granted') => void = () => {};
    const permission = new Promise<'granted'>((r) => (grant = r));
    const fake = fakeLocation();
    const start = jest.spyOn(fake.service, 'start');
    setLocation({ ...fake.service, requestPermission: () => permission });
    await open('/training');
    const push = jest.spyOn(router, 'push');
    await fireEvent.press(screen.getByRole('button', { name: 'Fietsen' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Wandelen' }));
    await act(async () => grant('granted'));
    expect(useRide.getState().ride?.kind).toBe('fietsen');
    expect(start).toHaveBeenCalledTimes(1);
    expect(fake.running()).toBe('fietsen');
    expect(screen).toHavePathname('/rit/bezig');
    expect(push.mock.calls.filter(([to]) => to === '/rit/bezig')).toHaveLength(1);
  });
  it('een fout bij de toestemming geeft een melding', async () => {
    setLocation({ ...fakeLocation().service, requestPermission: () => Promise.reject(new Error('kapot')) });
    await open('/training');
    await fireEvent.press(screen.getByRole('button', { name: 'Fietsen' }));
    expect(screen.getByText('De metingen starten niet. Staat Locatievoorzieningen aan?')).toBeTruthy();
    expect(useRide.getState().ride).toBeNull();
  });
});
