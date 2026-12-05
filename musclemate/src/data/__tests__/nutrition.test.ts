import { addDays, toISODate } from '../../domain/dates';
import type { Dish, MealEntry, PlannedMeal, Supplement } from '../../domain/types';
import { clearAllData, createNutritionStore, loadDemoData, memoryStorage, setStorage, useNutrition, whenHydrated } from '..';

beforeEach(() => {
  setStorage(memoryStorage());
});

const creatine: Supplement = { id: 'creatine', name: 'Creatine', dose: '5 g', moment: 'ochtend' };
const magnesium: Supplement = { id: 'magnesium', name: 'Magnesium', dose: '2 capsules', moment: 'avond' };
const rijst: Omit<PlannedMeal, 'id'> = {
  date: '2026-12-07', name: 'Kip met rijst', grams: 450, kcal: 650, protein: 52, carbs: 80, fat: 12, dishId: 'kip-rijst',
};

describe('supplementen', () => {
  it('saveSupplement voegt toe en past een bestaand supplement aan', () => {
    const store = createNutritionStore();
    store.getState().saveSupplement(creatine);
    store.getState().saveSupplement(magnesium);
    store.getState().saveSupplement({ ...creatine, dose: '3 g' });
    expect(store.getState().supplements).toEqual([{ ...creatine, dose: '3 g' }, magnesium]);
  });

  it('toggleSupplement vinkt per dag aan en weer uit', () => {
    const store = createNutritionStore();
    store.getState().saveSupplement(creatine);
    store.getState().saveSupplement(magnesium);
    store.getState().toggleSupplement('2026-12-03', 'creatine');
    store.getState().toggleSupplement('2026-12-03', 'magnesium');
    store.getState().toggleSupplement('2026-12-04', 'creatine');
    expect(store.getState().supplementLog).toEqual({ '2026-12-03': ['creatine', 'magnesium'], '2026-12-04': ['creatine'] });
    store.getState().toggleSupplement('2026-12-03', 'creatine');
    expect(store.getState().supplementLog['2026-12-03']).toEqual(['magnesium']);
    store.getState().toggleSupplement('2026-12-04', 'creatine');
    expect(store.getState().supplementLog['2026-12-04']).toBeUndefined();
  });

  it('deleteSupplement haalt het supplement ook uit elke dag van het logboek', () => {
    const store = createNutritionStore();
    store.getState().saveSupplement(creatine);
    store.getState().saveSupplement(magnesium);
    store.getState().toggleSupplement('2026-12-03', 'creatine');
    store.getState().toggleSupplement('2026-12-03', 'magnesium');
    store.getState().toggleSupplement('2026-12-04', 'creatine');
    store.getState().deleteSupplement('creatine');
    expect(store.getState().supplements).toEqual([magnesium]);
    expect(store.getState().supplementLog).toEqual({ '2026-12-03': ['magnesium'] });
  });

  it('supplementen tellen niet mee in de maaltijden', () => {
    const store = createNutritionStore();
    store.getState().saveSupplement(creatine);
    store.getState().toggleSupplement('2026-12-03', 'creatine');
    expect(store.getState().entries).toEqual([]);
  });
});

describe('weekplanning', () => {
  it('planMeal geeft een id; removePlanned haalt het weg', () => {
    const store = createNutritionStore();
    store.getState().planMeal(rijst);
    const [planned] = store.getState().planned;
    expect(planned).toMatchObject(rijst);
    expect(planned.id).toEqual(expect.any(String));
    store.getState().removePlanned(planned.id);
    expect(store.getState().planned).toEqual([]);
  });

  it('eatPlanned zet het gerecht met de datum en tijd van nu in het logboek en haalt het uit de planning', () => {
    const store = createNutritionStore();
    store.getState().planMeal(rijst);
    const id = store.getState().planned[0].id;
    store.getState().eatPlanned(id, new Date(2026, 11, 3, 18, 5));
    expect(store.getState().planned).toEqual([]);
    const [entry] = store.getState().entries;
    expect(entry).toMatchObject({ ...rijst, date: '2026-12-03', time: '18:05' });
    expect(entry.id).toEqual(expect.any(String));
  });

  it('eatPlanned met een onbekend id doet niets', () => {
    const store = createNutritionStore();
    store.getState().planMeal(rijst);
    store.getState().eatPlanned('bestaat-niet', new Date(2026, 11, 3, 18));
    expect(store.getState().entries).toEqual([]);
    expect(store.getState().planned).toHaveLength(1);
  });

  it('copyPlannedDay voegt kopieën met nieuwe ids toe aan de andere dag', () => {
    const store = createNutritionStore();
    store.getState().planMeal(rijst);
    store.getState().planMeal({ ...rijst, name: 'Kwark', dishId: undefined, grams: 250, kcal: 148 });
    store.getState().planMeal({ ...rijst, date: '2026-12-09', name: 'Soep' });
    store.getState().copyPlannedDay('2026-12-07', '2026-12-09');
    const { planned } = store.getState();
    const target = planned.filter((p) => p.date === '2026-12-09');
    expect(target.map((p) => p.name)).toEqual(['Soep', 'Kip met rijst', 'Kwark']);
    expect(planned.filter((p) => p.date === '2026-12-07')).toHaveLength(2);
    expect(new Set(planned.map((p) => p.id)).size).toBe(5);
  });
});

describe('bewaren', () => {
  it('supplementen, het logboek en de planning worden bewaard en hersteld', async () => {
    const inner = memoryStorage();
    setStorage(inner);
    const first = createNutritionStore();
    first.getState().saveSupplement(creatine);
    first.getState().toggleSupplement('2026-12-03', 'creatine');
    first.getState().planMeal(rijst);

    const second = createNutritionStore();
    await whenHydrated([second]);
    expect(second.getState().supplements).toEqual([creatine]);
    expect(second.getState().supplementLog).toEqual({ '2026-12-03': ['creatine'] });
    expect(second.getState().planned).toEqual(first.getState().planned);
  });

  it('oude gegevens zonder de nieuwe velden krijgen lege lijsten', async () => {
    const inner = memoryStorage();
    const entry = { id: 'm1', date: '2026-12-01', time: '12:00', name: 'Kwark', grams: 100, kcal: 59, protein: 10, carbs: 4, fat: 0 };
    inner.setItem('hs.nutrition', JSON.stringify({ state: { entries: [entry], foods: [], dishes: [] }, version: 1 }));
    setStorage(inner);
    const store = createNutritionStore();
    await whenHydrated([store]);
    expect(store.getState().entries).toEqual([entry]);
    expect(store.getState().supplements).toEqual([]);
    expect(store.getState().supplementLog).toEqual({});
    expect(store.getState().planned).toEqual([]);
  });
});

describe('demodata', () => {
  const now = new Date(2026, 11, 3, 17);

  it('loadDemoData zet drie supplementen en een planning voor vandaag en de twee dagen erna klaar', () => {
    loadDemoData(now);
    const { supplements, supplementLog, planned } = useNutrition.getState();
    expect(supplements).toHaveLength(3);
    expect(supplementLog[toISODate(now)]?.length).toBeGreaterThan(0);
    const days = [0, 1, 2].map((i) => toISODate(addDays(now, i)));
    for (const day of days) expect(planned.some((p) => p.date === day)).toBe(true);
    expect(planned.every((p) => days.includes(p.date))).toBe(true);
    // Vandaag staat er al een Havermout met banaan in het logboek: de planning van vandaag herhaalt dat niet.
    const logged = new Set(useNutrition.getState().entries.filter((e) => e.date === days[0]).map((e) => e.name));
    expect(planned.filter((p) => p.date === days[0]).some((p) => logged.has(p.name))).toBe(false);
    expect(new Set(planned.map((p) => p.id)).size).toBe(planned.length);
  });

  it('clearAllData maakt supplementen, het logboek en de planning leeg', () => {
    loadDemoData(now);
    clearAllData();
    expect(useNutrition.getState().supplements).toEqual([]);
    expect(useNutrition.getState().supplementLog).toEqual({});
    expect(useNutrition.getState().planned).toEqual([]);
    expect(useNutrition.getState().groups).toEqual([]);
  });
});

describe('maaltijden', () => {
  const line = (id: string, date = '2026-12-05'): MealEntry => ({
    id, date, time: '12:00', name: id, grams: 100, kcal: 100, protein: 10, carbs: 10, fat: 1,
  });
  const setup = () => {
    const store = createNutritionStore();
    for (const e of [line('a'), line('b'), line('c'), line('d', '2026-12-06')]) store.getState().addEntry(e);
    return store;
  };
  const gid = (store: ReturnType<typeof createNutritionStore>, id: string) => store.getState().entries.find((e) => e.id === id)?.groupId;

  it('groupEntries maakt een groep met de getrimde naam', () => {
    const store = setup();
    const id = store.getState().groupEntries(['a', 'b'], '  Tosti ');
    expect(id).toEqual(expect.any(String));
    expect(store.getState().groups).toEqual([{ id, date: '2026-12-05', name: 'Tosti' }]);
    expect(gid(store, 'a')).toBe(id);
    expect(gid(store, 'b')).toBe(id);
    expect(gid(store, 'c')).toBeUndefined();
  });

  it('groupEntries kapt de naam af op 60 tekens', () => {
    const store = setup();
    store.getState().groupEntries(['a', 'b'], 'x'.repeat(80));
    expect(store.getState().groups[0].name).toBe('x'.repeat(60));
  });

  it('groupEntries weigert minder dan twee, andere dagen, al gegroepeerd en lege naam', () => {
    const store = setup();
    expect(store.getState().groupEntries(['a'], 'Tosti')).toBeNull();
    expect(store.getState().groupEntries(['a', 'd'], 'Tosti')).toBeNull();
    expect(store.getState().groupEntries(['a', 'zzz'], 'Tosti')).toBeNull();
    expect(store.getState().groupEntries(['a', 'b'], '   ')).toBeNull();
    expect(store.getState().groups).toEqual([]);
    store.getState().groupEntries(['a', 'b'], 'Tosti');
    expect(store.getState().groupEntries(['b', 'c'], 'Nog een')).toBeNull();
    expect(store.getState().groups).toHaveLength(1);
  });

  it('groupEntries behandelt een groupId zonder bestaande groep als los', () => {
    const store = setup();
    store.setState({ entries: store.getState().entries.map((e) => (e.id === 'a' ? { ...e, groupId: 'weg' } : e)) });
    const id = store.getState().groupEntries(['a', 'b'], 'Tosti');
    expect(id).toEqual(expect.any(String));
    expect(gid(store, 'a')).toBe(id);
    expect(gid(store, 'b')).toBe(id);
  });

  it('een groep van één valt weg', () => {
    const store = setup();
    store.getState().groupEntries(['a', 'b'], 'Tosti');
    store.getState().removeEntry('a');
    expect(store.getState().groups).toEqual([]);
    expect(gid(store, 'b')).toBeUndefined();
  });

  it('een groep van drie blijft staan als er één regel wegvalt', () => {
    const store = setup();
    const id = store.getState().groupEntries(['a', 'b', 'c'], 'Lunch');
    store.getState().removeEntry('a');
    expect(store.getState().groups).toHaveLength(1);
    expect(gid(store, 'b')).toBe(id);
  });

  it('ungroup maakt de regels los', () => {
    const store = setup();
    const id = store.getState().groupEntries(['a', 'b'], 'Tosti')!;
    store.getState().ungroup(id);
    expect(store.getState().groups).toEqual([]);
    expect(gid(store, 'a')).toBeUndefined();
    expect(store.getState().entries).toHaveLength(4);
  });

  it('renameGroup wijzigt de naam', () => {
    const store = setup();
    const id = store.getState().groupEntries(['a', 'b'], 'Tosti')!;
    store.getState().renameGroup(id, ' Lunch ');
    expect(store.getState().groups[0].name).toBe('Lunch');
    store.getState().renameGroup(id, '   ');
    expect(store.getState().groups[0].name).toBe('Lunch');
    store.getState().renameGroup(id, 'y'.repeat(70));
    expect(store.getState().groups[0].name).toBe('y'.repeat(60));
  });

  it('removeGroup haalt groep en regels weg', () => {
    const store = setup();
    const id = store.getState().groupEntries(['a', 'b'], 'Tosti')!;
    store.getState().removeGroup(id);
    expect(store.getState().groups).toEqual([]);
    expect(store.getState().entries.map((e) => e.id)).toEqual(['c', 'd']);
  });

  it('convertToDish vervangt de regels door één gerechtregel', () => {
    const store = setup();
    const dish: Dish = { id: 'tosti', name: 'Tosti', favorite: false, ingredients: [] };
    store.getState().groupEntries(['a', 'b'], 'Tosti');
    const { id: _id, ...entry } = { ...line('x'), name: 'Tosti', dishId: 'tosti' };
    store.getState().convertToDish(['a', 'b'], dish, entry);
    const st = store.getState();
    expect(st.dishes).toEqual([dish]);
    expect(st.entries.map((e) => e.id)).not.toContain('a');
    expect(st.entries.map((e) => e.id)).not.toContain('b');
    expect(st.entries.filter((e) => e.dishId === 'tosti')).toHaveLength(1);
    expect(st.entries).toHaveLength(3);
    expect(st.groups).toEqual([]);
  });

  it('groepen worden bewaard en oude data zonder groups laadt met een lege lijst', async () => {
    const inner = memoryStorage();
    setStorage(inner);
    const first = setup();
    first.getState().groupEntries(['a', 'b'], 'Tosti');
    const second = createNutritionStore();
    await whenHydrated([second]);
    expect(second.getState().groups).toEqual(first.getState().groups);

    const old = memoryStorage();
    const entry = line('o');
    old.setItem('hs.nutrition', JSON.stringify({ state: { entries: [entry], foods: [], dishes: [] }, version: 1 }));
    setStorage(old);
    const third = createNutritionStore();
    await whenHydrated([third]);
    expect(third.getState().groups).toEqual([]);
    expect(third.getState().entries).toEqual([entry]);
  });
});
