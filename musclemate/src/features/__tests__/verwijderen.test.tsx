import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { clearAllData, memoryStorage, setStorage, useNutrition, useSettings, useSleep, useTraining } from '@/data';
import type { Dish, Food, Workout } from '@/domain/types';

import { nightFromTimes } from '../slaap/clock';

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
const at = (hour: number, minute: number) => new Date(2026, 11, 2, hour, minute).toISOString();

const workout: Workout = {
  id: 'w1',
  routineId: null,
  name: 'Push',
  startedAt: at(18, 0),
  finishedAt: at(19, 0),
  sets: [
    { exerciseId: 'bankdrukken', weightKg: 70, reps: 8, doneAt: at(18, 5) },
    { exerciseId: 'bankdrukken', weightKg: 70, reps: 7, doneAt: at(18, 9) },
  ],
};

const rice: Food = { id: 'f1', name: 'Rijst', kcal100: 130, protein100: 3, carbs100: 28, fat100: 0, portionG: 150, source: 'eigen' };
const dish: Dish = { id: 'd1', name: 'Kip met rijst', favorite: false, ingredients: [{ food: rice, grams: 150 }] };

describe('training verwijderen', () => {
  it('de store haalt een set, de laatste set van de lopende training en een hele training weg', () => {
    useTraining.setState({ workouts: [workout] });
    useTraining.getState().removeSet('w1', 0);
    expect(useTraining.getState().workouts[0].sets.map((s) => s.reps)).toEqual([7]);
    useTraining.getState().removeWorkout('w1');
    expect(useTraining.getState().workouts).toEqual([]);

    useTraining.getState().startWorkout(null);
    useTraining.getState().undoSet(); // zonder sets gebeurt er niets
    useTraining.getState().logSet({ exerciseId: 'bankdrukken', weightKg: 70, reps: 8 });
    useTraining.getState().logSet({ exerciseId: 'bankdrukken', weightKg: 70, reps: 6 });
    useTraining.getState().undoSet();
    expect(useTraining.getState().active?.sets.map((s) => s.reps)).toEqual([8]);
  });

  it('Geschiedenis: een set en daarna de training verwijderen, de training pas na bevestigen', async () => {
    useTraining.setState({ workouts: [workout] });
    await open('/training/historie');
    await fireEvent.press(screen.getByText('Push'));
    expect(screen.getByText('70 kg × 8')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Bankdrukken, 70 kg × 8 verwijderen'));
    expect(useTraining.getState().workouts[0].sets).toHaveLength(1);

    await fireEvent.press(screen.getByText('Training verwijderen'));
    expect(useTraining.getState().workouts).toHaveLength(1);
    await fireEvent.press(screen.getByText('Ja, verwijder training'));
    expect(useTraining.getState().workouts).toEqual([]);
    expect(screen.getByText('Nog geen trainingen')).toBeTruthy();
  });

  it('Sessie: de laatste set ongedaan maken', async () => {
    useTraining.getState().startWorkout(null);
    useTraining.getState().logSet({ exerciseId: 'bankdrukken', weightKg: 70, reps: 8 });
    await open('/training/sessie');
    await fireEvent.press(screen.getByText('Laatste set ongedaan maken'));
    expect(useTraining.getState().active?.sets).toEqual([]);
    expect(screen.queryByText('Laatste set ongedaan maken')).toBeNull();
  });
});

describe('gerecht verwijderen', () => {
  it('verwijdert pas na bevestigen en laat het logboek staan', async () => {
    useNutrition.setState({ dishes: [dish], foods: [rice] });
    useNutrition.getState().addEntry({ date: '2026-12-03', time: '12:00', name: dish.name, grams: 150, dishId: 'd1', kcal: 195, protein: 4.5, carbs: 42, fat: 0 });
    await open('/voeding/gerecht/d1');
    await fireEvent.press(screen.getByText('Gerecht verwijderen'));
    expect(useNutrition.getState().dishes).toHaveLength(1);
    await fireEvent.press(screen.getByText('Ja, verwijder gerecht'));
    expect(useNutrition.getState().dishes).toEqual([]);
    expect(useNutrition.getState().entries).toHaveLength(1);
  });

  it('een nieuw gerecht heeft geen knop om te verwijderen', async () => {
    await open('/voeding/gerecht/nieuw');
    expect(screen.queryByText('Gerecht verwijderen')).toBeNull();
  });
});

describe('slaap voor een eerdere dag', () => {
  it('nightFromTimes rekent vanaf de dag van opstaan', () => {
    const r = nightFromTimes('23:30', '07:00', new Date(2026, 10, 30));
    expect(r.ok && r.night.date).toBe('2026-11-30');
    expect(r.ok && r.night.minutes).toBe(450);
    expect(r.ok && new Date(r.night.bedAt).getDate()).toBe(29);
  });

  it('het formulier staat op vandaag en bewaart een nacht op de ingevulde datum', async () => {
    await open('/slaap');
    await fireEvent.press(screen.getByText('Handmatig invoeren'));
    expect(screen.getByLabelText('Opgestaan op').props.value).toBe('3-12-2026');
    await fireEvent.changeText(screen.getByLabelText('Opgestaan op'), '1-12-2026');
    await fireEvent.changeText(screen.getByLabelText('Naar bed'), '2330');
    await fireEvent.changeText(screen.getByLabelText('Opgestaan'), '0700');
    await fireEvent.press(screen.getByText('Opslaan'));
    expect(useSleep.getState().nights.map((n) => [n.date, n.minutes])).toEqual([['2026-12-01', 450]]);
  });

  it('weigert een datum of een tijdstip in de toekomst', async () => {
    await open('/slaap');
    await fireEvent.press(screen.getByText('Handmatig invoeren'));
    await fireEvent.changeText(screen.getByLabelText('Naar bed'), '2330');
    await fireEvent.changeText(screen.getByLabelText('Opgestaan'), '0700');
    await fireEvent.changeText(screen.getByLabelText('Opgestaan op'), '4-12-2026');
    await fireEvent.press(screen.getByText('Opslaan'));
    expect(screen.getByText('Die datum ligt in de toekomst')).toBeTruthy();
    // Vandaag om 17:00 is opstaan om 18:00 nog niet gebeurd.
    await fireEvent.changeText(screen.getByLabelText('Opgestaan op'), '3-12-2026');
    await fireEvent.changeText(screen.getByLabelText('Naar bed'), '0900');
    await fireEvent.changeText(screen.getByLabelText('Opgestaan'), '1800');
    await fireEvent.press(screen.getByText('Opslaan'));
    expect(screen.getByText('Dat tijdstip van opstaan ligt in de toekomst')).toBeTruthy();
    expect(useSleep.getState().nights).toEqual([]);
  });
});
