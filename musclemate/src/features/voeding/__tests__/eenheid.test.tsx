import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { clearAllData, memoryStorage, setStorage, useNutrition, useSettings } from '@/data';
import type { Food } from '@/domain/types';
import { parseOffProduct } from '@/services/food/off';
import { setKitchenScale } from '@/services/kitchenScale';

import { amountText, foodEntry, plannedFood, withUnit } from '../food';

// Donderdag 3 december 2026, 17:00.
const NOW = new Date(2026, 11, 3, 17);

jest.setTimeout(30000);

beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
  setStorage(memoryStorage());
  clearAllData();
  useSettings.getState().update({ onboarded: true }); // de poort stuurt anders naar start/doel
});

afterEach(() => {
  setKitchenScale(null);
  jest.useRealTimers();
});

const open = (url: string) => renderRouter('./app', { initialUrl: url });

const melk: Food = {
  id: 'melk', name: 'Halfvolle melk', kcal100: 47, protein100: 3.4, carbs100: 4.7, fat100: 1.5, portionG: 200, source: 'eigen',
};

describe('gram en milliliter', () => {
  it('amountText schrijft de eenheid erachter, gram als er geen staat', () => {
    expect(amountText(82.5)).toBe('82,5 g');
    expect(amountText(250, 'ml')).toBe('250 ml');
    expect(amountText(60, 'g')).toBe('60 g');
  });

  it('withUnit zet een product om en laat gram weg', () => {
    const inMl = withUnit(melk, 'ml');
    expect(inMl).toEqual({ ...melk, unit: 'ml' });
    expect(withUnit(inMl, 'g')).toEqual(melk);
    expect(withUnit(melk, 'g')).toBe(melk);
    expect(melk.unit).toBeUndefined();
  });

  it('een portie van een product in milliliter draagt de eenheid, in het logboek en in de planning', () => {
    const inMl = withUnit(melk, 'ml');
    expect(foodEntry(inMl, 250, NOW)).toMatchObject({ grams: 250, unit: 'ml', kcal: 118 });
    expect(plannedFood(inMl, 250, '2026-12-05')).toMatchObject({ grams: 250, unit: 'ml' });
    expect('unit' in foodEntry(melk, 250, NOW)).toBe(false);
  });

  it('bij toevoegen kies je milliliter; het product onthoudt dat', async () => {
    useNutrition.setState({ foods: [melk] });
    await open('/voeding/toevoegen');
    expect(screen.getByText('Halfvolle melk, 200 g')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Halfvolle melk toevoegen'));
    await fireEvent.press(screen.getByText('ml'));
    expect(screen.queryByLabelText('Gewicht in gram')).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Hoeveelheid in milliliter'), '250');
    expect(screen.getByLabelText('50 milliliter meer')).toBeTruthy();
    await fireEvent.press(screen.getByText('Toevoegen aan vandaag'));
    const { entries, foods } = useNutrition.getState();
    expect(entries[0]).toMatchObject({ name: 'Halfvolle melk', grams: 250, unit: 'ml', kcal: 118 });
    expect(foods).toHaveLength(1);
    expect(foods[0].unit).toBe('ml');
  });

  it('een product in milliliter staat de volgende keer weer in milliliter', async () => {
    useNutrition.setState({ foods: [withUnit(melk, 'ml')] });
    await open('/voeding/toevoegen');
    expect(screen.getByText('Halfvolle melk, 200 ml')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Halfvolle melk toevoegen'));
    expect(screen.getByLabelText('Hoeveelheid in milliliter').props.value).toBe('200');
    await fireEvent.press(screen.getByText('gram'));
    await fireEvent.press(screen.getByText('Toevoegen aan vandaag'));
    const { entries, foods } = useNutrition.getState();
    expect('unit' in entries[0]).toBe(false);
    expect(foods[0].unit).toBeUndefined();
  });

  it('wegen met de keukenweegschaal zet de eenheid terug op gram', async () => {
    setKitchenScale({
      scan: (onDevice) => {
        onDevice({ id: 'k1', name: 'KN2432LB' });
        return () => undefined;
      },
      watch: (_id, onWeight) => {
        onWeight(180, true);
        return () => undefined;
      },
    });
    useNutrition.setState({ foods: [withUnit(melk, 'ml')] });
    await open('/voeding/toevoegen');
    await fireEvent.press(screen.getByLabelText('Halfvolle melk toevoegen'));
    await fireEvent.press(screen.getByText('Weeg met keukenweegschaal'));
    await fireEvent.press(screen.getByText('Gebruik dit gewicht'));
    expect(screen.getByLabelText('Gewicht in gram').props.value).toBe('180');
    await fireEvent.press(screen.getByText('Toevoegen aan vandaag'));
    expect('unit' in useNutrition.getState().entries[0]).toBe(false);
  });

  it('handmatig invoeren kan per 100 ml', async () => {
    await open('/voeding/toevoegen');
    await fireEvent.press(screen.getByText('Handmatig invoeren'));
    await fireEvent.changeText(screen.getByLabelText('Naam'), 'Sinaasappelsap');
    await fireEvent.press(screen.getByText('ml'));
    expect(screen.queryByLabelText('Kcal per 100 g')).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Kcal per 100 ml'), '45');
    await fireEvent.changeText(screen.getByLabelText('Koolhydraten per 100 ml'), '10');
    await fireEvent.changeText(screen.getByLabelText('Hoeveelheid in milliliter'), '330');
    await fireEvent.press(screen.getByText('Toevoegen aan vandaag'));
    const { entries, foods } = useNutrition.getState();
    expect(foods[0]).toMatchObject({ name: 'Sinaasappelsap', unit: 'ml', kcal100: 45, portionG: 330 });
    expect(entries[0]).toMatchObject({ grams: 330, unit: 'ml', kcal: 149 });
  });

  it('handmatig invoeren zonder kcal noemt de gekozen eenheid in de melding', async () => {
    await open('/voeding/toevoegen');
    await fireEvent.press(screen.getByText('Handmatig invoeren'));
    await fireEvent.changeText(screen.getByLabelText('Naam'), 'Sap');
    await fireEvent.press(screen.getByText('ml'));
    await fireEvent.press(screen.getByText('Toevoegen aan vandaag'));
    expect(screen.getByText('Vul de kcal per 100 ml in')).toBeTruthy();
  });

  it('een drank uit Open Food Facts komt binnen in milliliter', () => {
    const product = {
      code: '1', product_name: 'Cola', serving_quantity: 330, nutriments: { 'energy-kcal_100g': 42 },
    };
    expect(parseOffProduct({ status: 1, product: { ...product, serving_quantity_unit: 'ml' } })).toMatchObject({ unit: 'ml', portionG: 330 });
    expect(parseOffProduct({ status: 1, product: { ...product, product_quantity_unit: 'ML' } })?.unit).toBe('ml');
    expect(parseOffProduct({ status: 1, product: { ...product, product_quantity_unit: 'g' } })?.unit).toBeUndefined();
    expect(parseOffProduct({ status: 1, product })?.unit).toBeUndefined();
  });
});
