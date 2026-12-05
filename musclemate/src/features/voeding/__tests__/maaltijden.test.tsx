import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { clearAllData, memoryStorage, setStorage, useNutrition, useSettings } from '@/data';
import type { MealEntry } from '@/domain/types';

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

// De stores starten bij het openen van de app: de regels komen er pas daarna in.
const open = async (grouped = true) => {
  await renderRouter('./app', { initialUrl: '/voeding' });
  await act(async () => {});
  await act(async () => seed(grouped));
};

const entry = (id: string, name: string, kcal: number, time: string, groupId?: string): MealEntry => ({
  id, date: '2026-12-03', time, name, grams: 50, kcal, protein: 5, carbs: 10, fat: 2, ...(groupId ? { groupId } : {}),
});

function seed(grouped: boolean) {
  const g = grouped ? 'g1' : undefined;
  useNutrition.setState({
    entries: [entry('e1', 'Brood', 175, '12:00', g), entry('e2', 'Kaas', 110, '12:05', g)],
    groups: grouped ? [{ id: 'g1', date: '2026-12-03', name: 'Tosti' }] : [],
  });
}

describe('maaltijden op Dag', () => {
  it('een maaltijd staat als één rij met de totale kcal', async () => {
    await open(false);
    const zonder = screen.getByText('2.115');
    expect(zonder).toBeTruthy();
    expect(screen.getByText('285 gegeten van 2.400')).toBeTruthy();
    await act(async () => seed(true));
    expect(screen.getByText('Tosti')).toBeTruthy();
    expect(screen.getByText('285')).toBeTruthy();
    expect(screen.queryByText('Kaas')).toBeNull();
    expect(screen.getByText('2.115')).toBeTruthy();
    expect(screen.getByText('285 gegeten van 2.400')).toBeTruthy();
    expect(screen.getByLabelText('Tosti, 2 ingrediënten, 285 kcal')).toBeTruthy();
    expect(screen.getByLabelText('Eén eetmoment vult 12 procent van het dagdoel')).toBeTruthy();
  });

  it('uitklappen toont de ingrediënten en de knoppen', async () => {
    await open();
    await fireEvent.press(screen.getByLabelText('Tosti, 2 ingrediënten, 285 kcal'));
    expect(screen.getByText('Brood')).toBeTruthy();
    expect(screen.getByText('Kaas')).toBeTruthy();
    expect(screen.getByText('Naam wijzigen')).toBeTruthy();
    expect(screen.getByText('Groep opheffen')).toBeTruthy();
    expect(screen.getByText('Verwijderen')).toBeTruthy();
  });

  it('Groep opheffen zet de regels los', async () => {
    await open();
    await fireEvent.press(screen.getByLabelText('Tosti, 2 ingrediënten, 285 kcal'));
    await fireEvent.press(screen.getByText('Groep opheffen'));
    expect(screen.queryByText('Tosti')).toBeNull();
    expect(screen.getByText('Brood')).toBeTruthy();
    expect(screen.getByText('Kaas')).toBeTruthy();
    expect(useNutrition.getState().groups).toHaveLength(0);
    expect(useNutrition.getState().entries).toHaveLength(2);
  });

  it('Verwijderen vraagt eerst en haalt dan alles weg', async () => {
    await open();
    await fireEvent.press(screen.getByLabelText('Tosti, 2 ingrediënten, 285 kcal'));
    await fireEvent.press(screen.getByText('Verwijderen'));
    expect(screen.getByText('Tosti en 2 ingrediënten verwijderen?')).toBeTruthy();
    expect(useNutrition.getState().entries).toHaveLength(2);
    await fireEvent.press(screen.getByText('Ja, verwijder'));
    expect(useNutrition.getState().entries).toHaveLength(0);
    expect(useNutrition.getState().groups).toHaveLength(0);
    expect(screen.getByText('Nog niets gegeten vandaag')).toBeTruthy();
  });

  it('laatste twee ingrediënten: een ingrediënt verwijderen laat de andere regel los staan', async () => {
    await open();
    await fireEvent.press(screen.getByLabelText('Tosti, 2 ingrediënten, 285 kcal'));
    await fireEvent.press(screen.getByLabelText('Kaas, 110 kcal'));
    await fireEvent.press(screen.getAllByText('Verwijderen')[0]);
    expect(useNutrition.getState().entries.map((e) => e.name)).toEqual(['Brood']);
    expect(screen.queryByText('Tosti')).toBeNull();
    expect(screen.getByText('Brood')).toBeTruthy();
  });

  it('Naam wijzigen bewaart de nieuwe naam', async () => {
    await open();
    await fireEvent.press(screen.getByLabelText('Tosti, 2 ingrediënten, 285 kcal'));
    await fireEvent.press(screen.getByText('Naam wijzigen'));
    const field = screen.getByLabelText('Naam van de maaltijd');
    expect(field.props.value).toBe('Tosti');
    await fireEvent.changeText(field, 'Lunch');
    await fireEvent.press(screen.getByText('Opslaan'));
    expect(useNutrition.getState().groups[0].name).toBe('Lunch');
    expect(screen.getByText('Lunch')).toBeTruthy();
  });
});
