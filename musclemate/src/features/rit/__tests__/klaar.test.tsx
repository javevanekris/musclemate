import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { clearAllData, flushRide, memoryStorage, setStorage, useRide, useSettings, useTraining } from '@/data';
import { setLocation } from '@/services/location';
import { fakeLocation } from '@/services/location/testing';

import * as actions from '../actions';
import { startRide } from '../actions';
import { NOW, trackFixes, weigh } from './helpers';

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

/** Een gepauzeerde rit met `sec` seconden op `kmh`. */
async function rideWith(kind: 'fietsen' | 'wandelen', kmh: number, sec: number) {
  setLocation(fakeLocation().service);
  await startRide(kind);
  useRide.getState().addFixes(trackFixes(kind, kmh, sec));
  useRide.getState().pauseRide();
}

describe('Scherm Rit klaar', () => {
  it('toont de samenvatting met kcal en tussentijden', async () => {
    weigh(84.2);
    await rideWith('fietsen', 20, 600);
    await open('/rit/klaar');
    expect(screen.getByText('Fietsrit klaar')).toBeTruthy();
    expect(screen.getByText('3,33')).toBeTruthy();
    expect(screen.getByText('km/u gemiddeld')).toBeTruthy();
    expect(screen.getByText('kcal verbrand')).toBeTruthy();
    expect(screen.getByText(/laatste gewicht, 84,20 kg/)).toBeTruthy();
    expect(screen.getByText('Per kilometer')).toBeTruthy();
    expect(screen.getByLabelText(/^Snelheid per kilometer/)).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Telt mee voor weekdoel' })).toBeChecked();
  });

  it('zonder gewicht rekent hij met 75 kg', async () => {
    await rideWith('fietsen', 20, 600);
    await open('/rit/klaar');
    expect(screen.getByText(/met 75 kg tot je je gewicht hebt ingevoerd/)).toBeTruthy();
  });

  it('onder 1 km geen staven', async () => {
    await rideWith('wandelen', 5, 300);
    await open('/rit/klaar');
    expect(screen.queryByLabelText(/^Snelheid per kilometer/)).toBeNull();
    expect(screen.getByText(/km in/)).toBeTruthy();
  });

  it('Opslaan bewaart en gaat naar Cardio', async () => {
    await rideWith('fietsen', 20, 600);
    await open('/rit/klaar');
    await fireEvent.press(screen.getByRole('radio', { name: 'Korte rit' }));
    await fireEvent.press(screen.getByText('Opslaan'));
    expect(useTraining.getState().cardio).toHaveLength(1);
    expect(useTraining.getState().cardio[0].counts).toBe(false);
    expect(screen).toHavePathname('/training/cardio');
  });

  it('na Opslaan ligt er geen rit-scherm meer onder Cardio', async () => {
    await rideWith('fietsen', 20, 600);
    await open('/training');
    await act(async () => router.push('/rit/bezig'));
    await act(async () => router.push('/rit/klaar'));
    await fireEvent.press(screen.getByText('Opslaan'));
    expect(screen).toHavePathname('/training/cardio');
    await act(async () => router.back());
    expect(screen).toHavePathname('/training');
  });

  it('tweede tik op Opslaan start geen tweede opslag', async () => {
    await rideWith('fietsen', 20, 600);
    // De eerste opslag hangt; de tweede tik moet langs de busy-controle worden tegengehouden.
    const save = jest.spyOn(actions, 'saveRide').mockImplementation(() => new Promise(() => {}));
    await open('/rit/klaar');
    const button = screen.getByText('Opslaan');
    await fireEvent.press(button);
    await fireEvent.press(button);
    expect(save).toHaveBeenCalledTimes(1);
    save.mockRestore();
  });

  it('bij een fout blijft de rit staan en komt er een foutregel', async () => {
    await rideWith('fietsen', 20, 600);
    const before = useRide.getState().ride;
    const add = jest.spyOn(useTraining.getState(), 'addCardio').mockImplementation(() => {
      throw new Error('vol');
    });
    await open('/rit/klaar');
    await fireEvent.press(screen.getByText('Opslaan'));
    expect(screen.getByText('Het lukt nu niet. Je rit is nog niet weg, probeer het opnieuw.')).toBeTruthy();
    expect(screen.getByText('Fietsrit klaar')).toBeTruthy();
    expect(useRide.getState().ride).toEqual(before);
    expect(screen).toHavePathname('/rit/klaar');
    add.mockRestore();
  });

  it('Weggooien vraagt eerst', async () => {
    await rideWith('wandelen', 5, 300);
    await open('/rit/klaar');
    await fireEvent.press(screen.getByText('Weggooien'));
    expect(screen.getByText('Rit weggooien? Je route en tijden gaan verloren.')).toBeTruthy();
    expect(useRide.getState().ride).not.toBeNull();
    await fireEvent.press(screen.getAllByText('Weggooien').at(-1)!);
    expect(useRide.getState().ride).toBeNull();
    expect(screen).toHavePathname('/training');
  });

  it('rit zonder punten', async () => {
    setLocation(fakeLocation().service);
    await startRide('fietsen');
    await open('/rit/klaar');
    expect(screen.getByText('0,00')).toBeTruthy();
    await fireEvent.press(screen.getByText('Opslaan'));
    expect(useTraining.getState().cardio[0].minutes).toBe(1);
  });

  it('zonder rit een weg terug', async () => {
    await open('/rit/klaar');
    expect(screen.getByText('Er loopt geen rit')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Naar Training' })).toBeTruthy();
  });
});
