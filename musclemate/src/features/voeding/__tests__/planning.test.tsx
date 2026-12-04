import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { clearAllData, loadDemoData, memoryStorage, setStorage, useNutrition, useSettings } from '@/data';
import type { Dish, Food } from '@/domain/types';

import { dateFromParam } from '../plan';

// Donderdag 3 december 2026, 17:00: de dag van de ontwerpen en de demodata. De week loopt van 30 november tot 6 december.
const NOW = new Date(2026, 11, 3, 17);

jest.setTimeout(30000);

let fetchMock: jest.Mock;

beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
  setStorage(memoryStorage());
  clearAllData();
  useSettings.getState().update({ onboarded: true }); // de poort stuurt anders naar start/doel
  fetchMock = jest.fn();
  globalThis.fetch = fetchMock as unknown as typeof fetch;
});

afterEach(() => {
  jest.useRealTimers();
});

const open = (url: string) => renderRouter('./app', { initialUrl: url });
const noNaN = () => expect(JSON.stringify(screen.toJSON())).not.toContain('NaN');
const tick = (ms: number) => act(() => jest.advanceTimersByTime(ms));
const reply = (body: unknown, status = 200) =>
  Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) } as Response);
const planned = () => useNutrition.getState().planned;
const chip = (name: string) => screen.getByRole('button', { name });

const kwark: Food = {
  id: 'kwark', name: 'Kwark mager', kcal100: 59, protein100: 10.4, carbs100: 3.6, fat100: 0.3, portionG: 250, source: 'eigen',
};
const bowl: Dish = { id: 'bowl', name: 'Kwark met muesli', favorite: true, ingredients: [{ food: kwark, grams: 250 }] };

describe('Weekplanning', () => {
  it('zonder planning: de week van vandaag, vandaag gekozen en "Nog niets gepland"; binnen de menubalk', async () => {
    await open('/voeding/planning');
    expect(screen).toHavePathname('/voeding/planning');
    expect(screen.getByText('Weekplanning')).toBeTruthy();
    expect(chip('Deze week')).toBeSelected();
    expect(chip('Volgende week')).not.toBeSelected();
    expect(screen.getByLabelText('donderdag 3 december')).toBeSelected();
    expect(screen.getByLabelText('maandag 30 november')).not.toBeSelected();
    expect(screen.getByLabelText('zondag 6 december')).toBeTruthy();
    expect(screen.getByText('Donderdag 3 december')).toBeTruthy();
    expect(screen.getByLabelText('0 kcal gepland')).toBeTruthy();
    expect(screen.getByText('Doel 2.400, nog 2.400 in te plannen')).toBeTruthy();
    expect(screen.getByText('Nog niets gepland')).toBeTruthy();
    expect(screen.queryByText('Kopieer naar')).toBeNull();
    expect(screen.getByTestId('tab-voeding')).toBeSelected();
    noNaN();
  });

  it('met demodata: de geplande kcal per dag in de strook en de dag van vandaag', async () => {
    loadDemoData(NOW);
    await open('/voeding/planning');
    expect(screen.getByLabelText('donderdag 3 december, 650 kcal gepland')).toBeSelected();
    expect(screen.getByLabelText('vrijdag 4 december, 2.015 kcal gepland')).toBeTruthy();
    expect(screen.getByLabelText('zaterdag 5 december, 1.860 kcal gepland')).toBeTruthy();
    expect(screen.getByLabelText('650 kcal gepland')).toBeTruthy();
    expect(screen.getByText('Doel 2.400, nog 1.750 in te plannen')).toBeTruthy();
    expect(screen.getByText('Eiwit 45 g, koolhydraten 70 g, vet 18 g')).toBeTruthy();
    expect(screen.getByText('Avondeten')).toBeTruthy();
    expect(screen.getByText('420 g, 650 kcal, 45 g eiwit')).toBeTruthy();
    noNaN();
  });

  it('een andere dag kiezen; boven het doel staat hoeveel', async () => {
    loadDemoData(NOW);
    useSettings.getState().update({ goalKcal: 1700 });
    await open('/voeding/planning');
    await fireEvent.press(screen.getByLabelText('vrijdag 4 december, 2.015 kcal gepland'));
    expect(screen).toHaveSearchParams({ dag: '2026-12-04' });
    expect(screen.getByText('Vrijdag 4 december')).toBeTruthy();
    expect(screen.getByLabelText('2.015 kcal gepland')).toBeTruthy();
    expect(screen.getByText('315 boven je doel')).toBeTruthy();
    expect(screen.getByText('2 broodjes kip')).toBeTruthy();
  });

  it('Volgende week toont de week erna vanaf maandag; Deze week gaat terug naar vandaag', async () => {
    await open('/voeding/planning');
    await fireEvent.press(screen.getByText('Volgende week'));
    expect(chip('Volgende week')).toBeSelected();
    expect(screen.getByText('Maandag 7 december')).toBeTruthy();
    expect(screen.getByLabelText('zondag 13 december')).toBeTruthy();
    expect(screen.queryByLabelText('donderdag 3 december')).toBeNull();
    await fireEvent.press(screen.getByText('Deze week'));
    expect(screen.getByText('Donderdag 3 december')).toBeTruthy();
  });

  it('de dag komt uit de route; een ongeldige dag wordt vandaag', async () => {
    await open('/voeding/planning?dag=2026-12-09');
    expect(screen.getByText('Woensdag 9 december')).toBeTruthy();
    expect(chip('Volgende week')).toBeSelected();
    await open('/voeding/planning?dag=onzin');
    expect(screen.getByText('Donderdag 3 december')).toBeTruthy();
  });

  it('een gepland item opent met Verwijderen', async () => {
    loadDemoData(NOW);
    await open('/voeding/planning');
    await fireEvent.press(screen.getByText('Avondeten'));
    await fireEvent.press(screen.getByText('Verwijderen'));
    expect(planned().some((p) => p.date === '2026-12-03')).toBe(false);
    expect(screen.getByText('Nog niets gepland')).toBeTruthy();
  });

  it('Kopieer naar toont de andere zes dagen en kopieert de planning', async () => {
    loadDemoData(NOW);
    await open('/voeding/planning?dag=2026-12-04');
    await fireEvent.press(screen.getByText('Kopieer naar'));
    for (const day of ['Maandag', 'Dinsdag', 'Woensdag', 'Donderdag', 'Zaterdag', 'Zondag']) expect(chip(day)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Vrijdag' })).toBeNull();
    await fireEvent.press(chip('Zondag'));
    expect(planned().filter((p) => p.date === '2026-12-06').map((p) => p.name)).toEqual([
      'Havermout met banaan', '2 broodjes kip', 'Kwark met muesli', 'Avondeten',
    ]);
    expect(screen.getByText('Gekopieerd naar zondag 6 december')).toBeTruthy();
    expect(screen.getByLabelText('zondag 6 december, 2.015 kcal gepland')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Zondag' })).toBeNull();
  });

  it('Eten inplannen opent Eten toevoegen voor de gekozen dag', async () => {
    await open('/voeding/planning?dag=2026-12-07');
    await fireEvent.press(screen.getByText('Eten inplannen'));
    expect(screen).toHavePathname('/voeding/toevoegen');
    expect(screen).toHaveSearchParams({ plan: '2026-12-07' });
    expect(screen.getByRole('header', { name: 'Eten inplannen' })).toBeTruthy();
  });
});

describe('Eten toevoegen in planmodus', () => {
  it('heeft een eigen titel, geen Scan en plant het product in voor die dag', async () => {
    useNutrition.setState({ foods: [kwark] });
    await open('/voeding/toevoegen?plan=2026-12-07');
    expect(screen.getByText('Eten inplannen')).toBeTruthy();
    expect(screen.queryByText('Eten toevoegen')).toBeNull();
    expect(screen.queryByText('Scan')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Kwark mager toevoegen'));
    expect(screen.queryByText('Toevoegen aan vandaag')).toBeNull();
    await fireEvent.press(screen.getByText('Inplannen voor maandag'));
    expect(useNutrition.getState().entries).toEqual([]);
    expect(planned()).toEqual([
      { id: expect.any(String), date: '2026-12-07', name: 'Kwark mager', grams: 250, foodId: 'kwark', kcal: 148, protein: 26, carbs: 9, fat: 0.8 },
    ]);
    expect(screen).toHavePathname('/voeding/planning');
    expect(screen).toHaveSearchParams({ dag: '2026-12-07' });
    expect(screen.getByText('Maandag 7 december')).toBeTruthy();
    expect(screen.getByText('Kwark mager')).toBeTruthy();
  });

  it('vanuit de planning: na inplannen terug op de planning van die dag', async () => {
    useNutrition.setState({ foods: [kwark] });
    await open('/voeding/planning');
    await fireEvent.press(screen.getByText('Volgende week'));
    await fireEvent.press(screen.getByText('Eten inplannen'));
    await fireEvent.press(screen.getByLabelText('Kwark mager toevoegen'));
    await fireEvent.press(screen.getByText('Inplannen voor maandag'));
    expect(screen).toHavePathname('/voeding/planning');
    expect(screen.getByText('Maandag 7 december')).toBeTruthy();
    expect(screen.getByLabelText('148 kcal gepland')).toBeTruthy();
  });

  it('een gerecht inplannen', async () => {
    useNutrition.setState({ dishes: [bowl] });
    await open('/voeding/toevoegen?plan=2026-12-05');
    await fireEvent.press(screen.getByText('Eigen gerechten'));
    await fireEvent.press(screen.getByLabelText('Kwark met muesli toevoegen'));
    await fireEvent.press(screen.getByText('Inplannen voor zaterdag'));
    expect(planned()[0]).toMatchObject({ date: '2026-12-05', name: 'Kwark met muesli', dishId: 'bowl', grams: 250, kcal: 148 });
  });

  it('een gevonden product wordt ook in plannen als eigen product bewaard', async () => {
    fetchMock.mockReturnValue(
      reply({ hits: [{ code: '8710398500434', product_name: 'Magere kwark', nutriments: { 'energy-kcal_100g': 59 } }] }),
    );
    await open('/voeding/toevoegen?plan=2026-12-07');
    await fireEvent.changeText(screen.getByLabelText('Zoek product of gerecht'), 'kwark');
    await tick(400);
    expect(await screen.findByText('Magere kwark, 100 g')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Magere kwark toevoegen'));
    await fireEvent.press(screen.getByText('Inplannen voor maandag'));
    expect(useNutrition.getState().foods[0]).toMatchObject({ name: 'Magere kwark', barcode: '8710398500434' });
    expect(planned()[0]).toMatchObject({ name: 'Magere kwark', foodId: useNutrition.getState().foods[0].id, kcal: 59 });
  });

  it('handmatig invoeren in planmodus bewaart het product en plant de portie in', async () => {
    await open('/voeding/toevoegen?plan=2026-12-07');
    await fireEvent.press(screen.getByText('Handmatig invoeren'));
    await fireEvent.changeText(screen.getByLabelText('Naam'), 'Pindakaas');
    await fireEvent.changeText(screen.getByLabelText('Kcal per 100 g'), '600');
    await fireEvent.changeText(screen.getByLabelText('Gewicht in gram'), '20');
    expect(screen.queryByText('Toevoegen aan vandaag')).toBeNull();
    await fireEvent.press(screen.getByText('Inplannen'));
    const { foods, entries } = useNutrition.getState();
    expect(entries).toEqual([]);
    expect(foods).toHaveLength(1);
    expect(planned()).toEqual([expect.objectContaining({ date: '2026-12-07', name: 'Pindakaas', grams: 20, kcal: 120, foodId: foods[0].id })]);
    expect(screen).toHavePathname('/voeding/planning');
  });

  it('twee keer snel tikken plant één keer in', async () => {
    useNutrition.setState({ foods: [kwark] });
    await open('/voeding/toevoegen?plan=2026-12-07');
    await fireEvent.press(screen.getByLabelText('Kwark mager toevoegen'));
    const button = screen.getByText('Inplannen voor maandag');
    await act(async () => {
      fireEvent.press(button);
      fireEvent.press(button);
    });
    expect(planned()).toHaveLength(1);
  });

  it('sluiten gaat terug naar de planning van die dag', async () => {
    await open('/voeding/toevoegen?plan=2026-12-07');
    await fireEvent.press(screen.getByLabelText('Sluiten'));
    expect(screen).toHavePathname('/voeding/planning');
    expect(screen.getByText('Maandag 7 december')).toBeTruthy();
  });

  it('een ongeldige plan-datum is gewoon Eten toevoegen', async () => {
    useNutrition.setState({ foods: [kwark] });
    await open('/voeding/toevoegen?plan=onzin');
    expect(screen.getByText('Eten toevoegen')).toBeTruthy();
    expect(screen.getByText('Scan')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Kwark mager toevoegen'));
    expect(screen.getByText('Toevoegen aan vandaag')).toBeTruthy();
  });
});

describe('dateFromParam', () => {
  it('leest een bestaande dag en weigert onzin en dagen die niet bestaan', () => {
    expect(dateFromParam('2026-12-07')).toEqual(new Date(2026, 11, 7));
    expect(dateFromParam(['2026-12-08', '2026-12-09'])).toEqual(new Date(2026, 11, 8));
    for (const bad of [undefined, '', 'onzin', '2026-02-30', '2026-13-01', '2026-1-5']) expect(dateFromParam(bad)).toBeNull();
  });
});

describe('Gepland vandaag op Voeding', () => {
  it('toont wat er vandaag gepland is en Gegeten zet het in het logboek', async () => {
    loadDemoData(NOW);
    await open('/voeding');
    expect(screen.getByText('Gepland vandaag')).toBeTruthy();
    expect(screen.getByText('420 g, 650 kcal')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Avondeten gegeten'));
    expect(planned().some((p) => p.date === '2026-12-03')).toBe(false);
    expect(useNutrition.getState().entries).toContainEqual(
      expect.objectContaining({ name: 'Avondeten', date: '2026-12-03', time: '17:00', kcal: 650 }),
    );
    expect(screen.queryByText('Gepland vandaag')).toBeNull();
    expect(screen.getByText('110')).toBeTruthy();
  });

  it('zonder planning voor vandaag is er geen sectie', async () => {
    await open('/voeding');
    expect(screen.queryByText('Gepland vandaag')).toBeNull();
  });

  it('de link Planning naast Week opent de weekplanning', async () => {
    await open('/voeding');
    expect(screen.getByText('Week')).toBeTruthy();
    await fireEvent.press(screen.getByText('Planning'));
    expect(screen).toHavePathname('/voeding/planning');
  });
});
