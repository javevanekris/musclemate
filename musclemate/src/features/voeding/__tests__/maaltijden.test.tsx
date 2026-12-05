import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { clearAllData, memoryStorage, setStorage, useNutrition, useSettings } from '@/data';
import type { Dish, MealEntry } from '@/domain/types';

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

const kies = async () => {
  await fireEvent.press(screen.getByText('Selecteren'));
  await fireEvent.press(screen.getByLabelText('Brood, 175 kcal'));
  await fireEvent.press(screen.getByLabelText('Kaas, 110 kcal'));
};

const noem = async (name: string) => {
  await fireEvent.changeText(screen.getByPlaceholderText('Bijvoorbeeld Tosti'), name);
};

describe('kiezen en maken', () => {
  it('Maaltijd maken groepeert de gekozen regels', async () => {
    await open(false);
    await kies();
    expect(screen.getByText('2 gekozen')).toBeTruthy();
    expect(screen.getByLabelText('Brood, 175 kcal').props.accessibilityRole).toBe('checkbox');
    await fireEvent.press(screen.getByText('Maaltijd maken'));
    await noem('Tosti');
    await fireEvent.press(screen.getByText('Opslaan'));
    expect(screen.getByText('Tosti')).toBeTruthy();
    expect(screen.getByText('285')).toBeTruthy();
    expect(screen.queryByText('2 gekozen')).toBeNull();
    expect(screen.queryByText('Selecteren')).toBeNull();
    expect(screen.getByText('Eten toevoegen')).toBeTruthy();
    expect(useNutrition.getState().groups).toHaveLength(1);
  });

  it('Gerecht maken vervangt de regels door één gerecht', async () => {
    await open(false);
    await kies();
    await fireEvent.press(screen.getByText('Gerecht maken'));
    await noem('Tosti');
    await fireEvent.press(screen.getByText('Opslaan'));
    expect(screen.getByText('Tosti')).toBeTruthy();
    expect(screen.getByText('285')).toBeTruthy();
    expect(screen.queryByText('Kaas')).toBeNull();
    const st = useNutrition.getState();
    expect(st.entries).toHaveLength(1);
    expect(st.entries[0].name).toBe('Tosti');
    expect(st.entries[0].time).toBe('12:00');
    expect(st.dishes.find((d) => d.name === 'Tosti')?.ingredients).toHaveLength(2);
  });

  it('naam van spaties kan niet, een lange naam wordt 60 tekens', async () => {
    await open(false);
    await kies();
    await fireEvent.press(screen.getByText('Maaltijd maken'));
    await noem('   ');
    await fireEvent.press(screen.getByText('Opslaan'));
    expect(useNutrition.getState().groups).toHaveLength(0);
    await noem('x'.repeat(70));
    await fireEvent.press(screen.getByText('Opslaan'));
    expect(useNutrition.getState().groups[0].name).toBe('x'.repeat(60));
  });

  it('bestaande naam vervangen', async () => {
    await open(false);
    const t1: Dish = { id: 't1', name: 'Tosti', favorite: true, ingredients: [] };
    await act(async () => useNutrition.setState({ dishes: [t1] }));
    await kies();
    await fireEvent.press(screen.getByText('Gerecht maken'));
    await noem('tosti');
    await fireEvent.press(screen.getByText('Opslaan'));
    expect(screen.getByText('Er is al een gerecht Tosti. Vervangen?')).toBeTruthy();
    await fireEvent.press(screen.getByText('Ja, vervang'));
    const dishes = useNutrition.getState().dishes.filter((d) => d.name.toLowerCase() === 'tosti');
    expect(dishes).toHaveLength(1);
    expect(dishes[0].id).toBe('t1');
    expect(dishes[0].favorite).toBe(true);
    expect(dishes[0].ingredients).toHaveLength(2);
  });

  it('Andere naam gaat terug naar het veld', async () => {
    await open(false);
    await act(async () => useNutrition.setState({ dishes: [{ id: 't1', name: 'Tosti', favorite: false, ingredients: [] }] }));
    await kies();
    await fireEvent.press(screen.getByText('Gerecht maken'));
    await noem('Tosti');
    await fireEvent.press(screen.getByText('Opslaan'));
    await fireEvent.press(screen.getByText('Andere naam'));
    expect(screen.getByPlaceholderText('Bijvoorbeeld Tosti')).toBeTruthy();
    expect(useNutrition.getState().entries).toHaveLength(2);
  });

  it('Bewaar als gerecht laat de dag zoals hij is', async () => {
    await open();
    await fireEvent.press(screen.getByLabelText('Tosti, 2 ingrediënten, 285 kcal'));
    await fireEvent.press(screen.getByText('Bewaar als gerecht'));
    expect(screen.getByPlaceholderText('Bijvoorbeeld Tosti').props.value).toBe('Tosti');
    await fireEvent.press(screen.getByText('Opslaan'));
    expect(screen.getByText('Bewaard bij Eigen gerechten')).toBeTruthy();
    const st = useNutrition.getState();
    expect(st.dishes.find((d) => d.name === 'Tosti')?.ingredients).toHaveLength(2);
    expect(st.entries).toHaveLength(2);
    expect(st.groups).toHaveLength(1);
    expect(screen.getByLabelText('Tosti, 2 ingrediënten, 285 kcal')).toBeTruthy();
  });

  it('Selecteren ontbreekt bij minder dan twee losse regels', async () => {
    await open(true);
    expect(screen.queryByText('Selecteren')).toBeNull();
  });

  it('Annuleren sluit de kiesmodus', async () => {
    await open(false);
    await kies();
    await fireEvent.press(screen.getByText('Annuleren'));
    expect(screen.queryByText('2 gekozen')).toBeNull();
    expect(screen.getByText('Selecteren')).toBeTruthy();
  });

  it('de vinkvakken zijn dicht zolang de naamvraag open staat', async () => {
    await open(false);
    await kies();
    await fireEvent.press(screen.getByText('Gerecht maken'));
    await fireEvent.press(screen.getByLabelText('Brood, 175 kcal'));
    await fireEvent.press(screen.getByLabelText('Kaas, 110 kcal'));
    expect(screen.getByLabelText('Brood, 175 kcal').props.accessibilityState.checked).toBe(true);
    await noem('Tosti');
    await fireEvent.press(screen.getByText('Opslaan'));
    expect(useNutrition.getState().dishes.find((d) => d.name === 'Tosti')?.ingredients).toHaveLength(2);
    expect(useNutrition.getState().entries).toHaveLength(1);
  });

  it('Gerecht maken laat de kcal en de macros van de dag gelijk', async () => {
    await open(false);
    await kies();
    await fireEvent.press(screen.getByText('Gerecht maken'));
    await noem('Tosti');
    await fireEvent.press(screen.getByText('Opslaan'));
    expect(screen.getByText('2.115')).toBeTruthy();
    expect(screen.getByText('285 gegeten van 2.400')).toBeTruthy();
    const e = useNutrition.getState().entries[0];
    expect([e.protein, e.carbs, e.fat]).toEqual([10, 20, 4]);
  });

  it('de gerechtregel krijgt de vroegste tijd, ook als je de latere regel eerst kiest', async () => {
    await open(false);
    await fireEvent.press(screen.getByText('Selecteren'));
    await fireEvent.press(screen.getByLabelText('Kaas, 110 kcal'));
    await fireEvent.press(screen.getByLabelText('Brood, 175 kcal'));
    await fireEvent.press(screen.getByText('Gerecht maken'));
    await noem('Tosti');
    await fireEvent.press(screen.getByText('Opslaan'));
    expect(useNutrition.getState().entries[0].time).toBe('12:00');
  });

  it('een gerechtnaam van 70 tekens wordt 60 bij Gerecht maken', async () => {
    await open(false);
    await kies();
    await fireEvent.press(screen.getByText('Gerecht maken'));
    await noem('y'.repeat(70));
    await fireEvent.press(screen.getByText('Opslaan'));
    expect(useNutrition.getState().dishes[0].name).toBe('y'.repeat(60));
  });
});
