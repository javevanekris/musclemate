import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { clearAllData, memoryStorage, setStorage, useBody, useSettings, useTraining } from '@/data';
import { toISODate } from '@/domain/dates';
import type { CardioSession } from '@/domain/types';

// Donderdag 3 december 2026, 17:00.
const NOW = new Date(2026, 11, 3, 17);

jest.setTimeout(30000);

beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
  setStorage(memoryStorage());
  clearAllData();
  useSettings.getState().update({ onboarded: true });
});

afterEach(() => {
  jest.useRealTimers();
});

const open = (url: string) => renderRouter('./app', { initialUrl: url });
const chip = (name: string) => screen.getByRole('button', { name });
const sessions = () => useTraining.getState().cardio;
const weigh = (weightKg: number) =>
  useBody.setState({ weights: [{ id: 'w', at: new Date(2026, 11, 3, 7).toISOString(), weightKg, source: 'handmatig' }] });
const run: CardioSession = {
  id: 'c1',
  at: new Date(2026, 11, 2, 18).toISOString(),
  kind: 'hardlopen',
  intensity: 'gemiddeld',
  minutes: 30,
  distanceKm: 5.2,
  kcal: 392,
};

describe('Cardio', () => {
  it('begint leeg en schat de kcal uit het laatste gewicht', async () => {
    weigh(80);
    await open('/training/cardio');
    expect(screen.getByText('Deze week nog geen cardio')).toBeTruthy();
    expect(screen.queryByText('Logboek')).toBeNull();
    await fireEvent.press(chip('Hardlopen'));
    await fireEvent.changeText(screen.getByLabelText('Minuten'), '30');
    expect(screen.getByPlaceholderText('Schatting 392')).toBeTruthy();
    await fireEvent.press(screen.getByText('Cardio opslaan'));
    expect(sessions()).toHaveLength(1);
    expect(sessions()[0]).toMatchObject({ kind: 'hardlopen', intensity: 'gemiddeld', minutes: 30, kcal: 392 });
    expect(sessions()[0]).not.toHaveProperty('distanceKm');
    expect(toISODate(new Date(sessions()[0].at))).toBe('2026-12-03');
    expect(screen.getByText('Deze week 1 keer, 30 min, 392 kcal')).toBeTruthy();
    expect(screen.getByText('Logboek')).toBeTruthy();
    expect(screen.getByLabelText('Hardlopen, 30 minuten, 392 kcal')).toBeTruthy();
    // Het formulier is weer leeg, zodat een tweede tik niets dubbel opslaat.
    await fireEvent.press(screen.getByText('Cardio opslaan'));
    expect(sessions()).toHaveLength(1);
  });

  it('bewaart een eigen kcal-waarde, de afstand en de intensiteit', async () => {
    weigh(80);
    await open('/training/cardio');
    await fireEvent.press(chip('Fietsen'));
    await fireEvent.press(chip('Zwaar'));
    await fireEvent.changeText(screen.getByLabelText('Minuten'), '45');
    await fireEvent.changeText(screen.getByLabelText('Afstand in km (mag leeg)'), '22,5');
    await fireEvent.changeText(screen.getByLabelText('Kcal (mag leeg)'), '640');
    await fireEvent.press(screen.getByText('Cardio opslaan'));
    expect(sessions()[0]).toMatchObject({ kind: 'fietsen', intensity: 'zwaar', minutes: 45, distanceKm: 22.5, kcal: 640 });
  });

  it('zet een sessie van gisteren op gisteren', async () => {
    await open('/training/cardio');
    await fireEvent.changeText(screen.getByLabelText('Minuten'), '20');
    await fireEvent.press(chip('Gisteren'));
    await fireEvent.press(screen.getByText('Cardio opslaan'));
    expect(toISODate(new Date(sessions()[0].at))).toBe('2026-12-02');
  });

  it('rekent zonder gewicht met 75 kg en zegt dat erbij', async () => {
    await open('/training/cardio');
    expect(screen.getByText('De schatting rekent met 75 kg tot je je gewicht hebt ingevoerd.')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Minuten'), '60');
    // Wandelen gemiddeld: 3,5 MET x 75 kg x 1 uur.
    expect(screen.getByPlaceholderText('Schatting 263')).toBeTruthy();
  });

  it('meldt een ongeldige duur, afstand of kcal en bewaart dan niets', async () => {
    await open('/training/cardio');
    await fireEvent.press(screen.getByText('Cardio opslaan'));
    expect(screen.getByText('Vul de duur in minuten in, van 1 tot 600')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Minuten'), '30');
    expect(screen.queryByText('Vul de duur in minuten in, van 1 tot 600')).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Afstand in km (mag leeg)'), 'ver');
    await fireEvent.press(screen.getByText('Cardio opslaan'));
    expect(screen.getByText('Vul de afstand in kilometers in, of laat het veld leeg')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Afstand in km (mag leeg)'), '');
    await fireEvent.changeText(screen.getByLabelText('Kcal (mag leeg)'), '0');
    await fireEvent.press(screen.getByText('Cardio opslaan'));
    expect(screen.getByText('Vul de kcal in als heel getal, of laat het veld leeg')).toBeTruthy();
    expect(sessions()).toHaveLength(0);
  });

  it('toont het logboek en verwijdert een sessie', async () => {
    useTraining.setState({ cardio: [run] });
    await open('/training/cardio');
    expect(screen.getByText('gisteren 18:00')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Hardlopen, 30 minuten, 392 kcal'));
    expect(screen.getByText('Gemiddeld, 5,2 km')).toBeTruthy();
    await fireEvent.press(screen.getByText('Verwijderen'));
    expect(sessions()).toHaveLength(0);
    expect(screen.queryByText('Logboek')).toBeNull();
  });

  it('staat op het trainingsoverzicht met de stand van de week', async () => {
    await open('/training');
    expect(screen.getByText('Cardio')).toBeTruthy();
    expect(screen.getByText('Nog niet deze week')).toBeTruthy();
  });

  it('het overzicht telt de sessies van deze week', async () => {
    useTraining.setState({ cardio: [run] });
    await open('/training');
    expect(screen.getByText('1 keer, 30 min deze week')).toBeTruthy();
    await fireEvent.press(screen.getByText('Cardio'));
    expect(screen).toHavePathname('/training/cardio');
  });
});

describe('cardio in de opslag', () => {
  it('houdt de sessies op volgorde van tijd en geeft elke een id', () => {
    const { addCardio } = useTraining.getState();
    addCardio({ at: '2026-12-03T10:00:00.000Z', kind: 'roeien', intensity: 'rustig', minutes: 20, kcal: 120 });
    addCardio({ at: '2026-12-01T10:00:00.000Z', kind: 'zwemmen', intensity: 'zwaar', minutes: 40, kcal: 500 });
    expect(sessions().map((s) => s.kind)).toEqual(['zwemmen', 'roeien']);
    expect(sessions().every((s) => typeof s.id === 'string' && s.id.length > 0)).toBe(true);
    useTraining.getState().removeCardio(sessions()[0].id);
    expect(sessions().map((s) => s.kind)).toEqual(['roeien']);
  });
});
