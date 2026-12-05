import {
  createBodyStore,
  createNutritionStore,
  createSettingsStore,
  createSleepStore,
  createTrainingStore,
  defaultSettings,
  memoryStorage,
  onStorageError,
  setStorage,
  unlockFailedStores,
  whenHydrated,
  type KeyValueStorage,
  type StorageError,
} from '..';

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Opslag waarvan lezen pas na `ms` antwoordt. */
function slowStorage(inner: KeyValueStorage, ms: number): KeyValueStorage {
  return {
    getItem: async (k) => {
      await delay(ms);
      return inner.getItem(k);
    },
    setItem: (k, v) => inner.setItem(k, v),
    removeItem: (k) => inner.removeItem(k),
    getAllKeys: () => inner.getAllKeys(),
  };
}

function seedActiveWorkout(inner: KeyValueStorage) {
  setStorage(inner);
  const s = createTrainingStore();
  s.getState().startWorkout('push-a');
  s.getState().logSet({ exerciseId: 'bankdrukken', weightKg: 70, reps: 8 });
}

describe('hydratiepoort', () => {
  it('herstelt een actieve training uit trage asynchrone opslag', async () => {
    const inner = memoryStorage();
    seedActiveWorkout(inner);
    setStorage(slowStorage(inner, 30));
    const store = createTrainingStore();
    expect(store.getState().active).toBeNull();
    await whenHydrated([store]);
    expect(store.getState().active?.sets.length).toBe(1);
  });

  it('een te vroege schrijfactie overschrijft de bewaarde training niet', async () => {
    const inner = memoryStorage();
    seedActiveWorkout(inner);
    const before = inner.getItem('hs.training');
    expect(before).not.toBeNull();
    setStorage(slowStorage(inner, 30));
    const store = createTrainingStore();
    store.getState().cancelWorkout(); // vóór de hydratie: wordt niet weggeschreven
    expect(inner.getItem('hs.training')).toBe(before);
    await whenHydrated([store]);
    expect(inner.getItem('hs.training')).toBe(before);
    expect(store.getState().active?.sets.length).toBe(1);
  });

  it('na de hydratie wordt weer geschreven', async () => {
    const inner = memoryStorage();
    setStorage(slowStorage(inner, 10));
    const store = createSettingsStore();
    await whenHydrated([store]);
    store.getState().update({ goalKcal: 2100 });
    expect(JSON.parse(inner.getItem('hs.settings') as string).state.settings.goalKcal).toBe(2100);
  });
});

describe('opslagfouten', () => {
  const failing = (fail: { read?: boolean; write?: boolean }, inner = memoryStorage()): KeyValueStorage => ({
    getItem: async (k) => {
      if (fail.read) throw new Error('lezen mislukt');
      return inner.getItem(k);
    },
    setItem: async (k, v) => {
      if (fail.write) throw new Error('schrijven mislukt');
      return inner.setItem(k, v);
    },
    removeItem: (k) => inner.removeItem(k),
    getAllKeys: () => inner.getAllKeys(),
  });

  it('meldt een schrijffout via onStorageError', async () => {
    const errors: StorageError[] = [];
    const off = onStorageError((e) => errors.push(e));
    setStorage(failing({ write: true }));
    const store = createSettingsStore();
    await whenHydrated([store]);
    store.getState().update({ goalKcal: 2100 });
    await delay(10);
    off();
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatchObject({ op: 'write', key: 'hs.settings' });
    expect(store.getState().settings.goalKcal).toBe(2100);
  });

  it('meldt een leesfout, houdt de geheugenstand en schrijft geen standaardwaarden terug', async () => {
    const inner = memoryStorage();
    seedActiveWorkout(inner);
    const before = inner.getItem('hs.training');
    const errors: StorageError[] = [];
    const off = onStorageError((e) => errors.push(e));
    setStorage(failing({ read: true }, inner));
    const store = createTrainingStore();
    await whenHydrated([store]);
    store.getState().startWorkout('push-b');
    await delay(10);
    off();
    expect(errors[0]).toMatchObject({ op: 'read', key: 'hs.training' });
    expect(store.getState().active?.name).toBe('Push B');
    expect(inner.getItem('hs.training')).toBe(before);
  });
});

describe('beschadigde opslag', () => {
  it('meldt tekst die geen JSON is via onStorageError, houdt de geheugenstand en schrijft niets terug', async () => {
    const inner = memoryStorage();
    inner.setItem('hs.settings', '{"state":{"settings":');
    const errors: StorageError[] = [];
    const off = onStorageError((e) => errors.push(e));
    setStorage(inner);
    const store = createSettingsStore();
    await whenHydrated([store]);
    store.getState().update({ goalKcal: 2100 });
    await delay(10);
    off();
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatchObject({ op: 'read', key: 'hs.settings' });
    expect(errors[0].error).toBeInstanceOf(SyntaxError);
    expect(store.getState().settings.goalKcal).toBe(2100);
    expect(inner.getItem('hs.settings')).toBe('{"state":{"settings":');
  });

  it('een gewone leesfout wordt maar één keer gemeld', async () => {
    const errors: StorageError[] = [];
    const off = onStorageError((e) => errors.push(e));
    setStorage({ getItem: () => Promise.reject(new Error('lezen mislukt')), setItem: () => undefined, removeItem: () => undefined, getAllKeys: () => [] });
    const store = createSettingsStore();
    await whenHydrated([store]);
    off();
    expect(errors).toHaveLength(1);
  });
});

describe('opslagversie', () => {
  const stored = (name: string, state: object, version: number) => {
    const inner = memoryStorage();
    inner.setItem(name, JSON.stringify({ state, version }));
    setStorage(inner);
    return inner;
  };

  it('gegevens zonder versie (versie 0) blijven in alle stores bewaard', async () => {
    stored('hs.settings', { settings: { ...defaultSettings, goalKcal: 2100 } }, 0);
    const settings = createSettingsStore();
    await whenHydrated([settings]);
    expect(settings.getState().settings.goalKcal).toBe(2100);

    const workout = { id: 'w1', routineId: null, name: 'Training', startedAt: '2026-12-01T10:00:00.000Z', finishedAt: null, sets: [] };
    stored('hs.training', { exercises: [], routines: [], workouts: [], active: workout }, 0);
    const training = createTrainingStore();
    await whenHydrated([training]);
    expect(training.getState().active).toEqual(workout);

    const entry = { id: 'm1', date: '2026-12-01', time: '12:00', name: 'Kwark', grams: 100, kcal: 59, protein: 10, carbs: 4, fat: 0 };
    stored('hs.nutrition', { entries: [entry], foods: [], dishes: [] }, 0);
    const nutrition = createNutritionStore();
    await whenHydrated([nutrition]);
    expect(nutrition.getState().entries).toEqual([entry]);

    const weight = { id: 'g1', at: '2026-12-01T07:00:00.000Z', weightKg: 82.4, source: 'handmatig' as const };
    stored('hs.body', { weights: [weight] }, 0);
    const body = createBodyStore();
    await whenHydrated([body]);
    expect(body.getState().weights).toEqual([weight]);

    const night = { date: '2026-12-01', bedAt: '2026-11-30T22:00:00.000Z', wakeAt: '2026-12-01T06:00:00.000Z', minutes: 480, source: 'handmatig' as const };
    stored('hs.sleep', { nights: [night] }, 0);
    const sleep = createSleepStore();
    await whenHydrated([sleep]);
    expect(sleep.getState().nights).toEqual([night]);
  });

  it('een store schrijft versie 1', async () => {
    const inner = memoryStorage();
    setStorage(inner);
    const store = createSettingsStore();
    await whenHydrated([store]);
    store.getState().update({ goalKcal: 2200 });
    expect(JSON.parse(inner.getItem('hs.settings') as string).version).toBe(1);
  });

  it('een instelling die in de bewaarde gegevens ontbreekt krijgt de standaardwaarde', async () => {
    const { bedtimeGoal: _bedtimeGoal, restSec: _restSec, ...old } = defaultSettings;
    stored('hs.settings', { settings: { ...old, goalKcal: 2100 } }, 1);
    const store = createSettingsStore();
    await whenHydrated([store]);
    expect(store.getState().settings).toEqual({ ...defaultSettings, goalKcal: 2100 });
    expect(store.getState().settings.bedtimeGoal).toBe(defaultSettings.bedtimeGoal);
  });

  it('een lege opslag geeft de standaardinstellingen', async () => {
    setStorage(memoryStorage());
    const store = createSettingsStore();
    await whenHydrated([store]);
    expect(store.getState().settings).toEqual(defaultSettings);
  });
});

describe('gevonden bugs', () => {
  it('een bewaard gewicht dat niet kan kloppen verdwijnt bij het laden en de rest blijft', async () => {
    const good = { id: 'g1', at: '2026-12-01T07:00:00.000Z', weightKg: 82.4, source: 'handmatig' as const };
    const wrong = { id: 'g2', at: '2026-12-03T07:00:00.000Z', weightKg: 6380.8, source: 'weegschaal' as const };
    const inner = memoryStorage();
    inner.setItem('hs.body', JSON.stringify({ state: { weights: [good, wrong, { id: 'g3', at: 'x', weightKg: 'veel' }] }, version: 1 }));
    setStorage(inner);
    const body = createBodyStore();
    await whenHydrated([body]);
    expect(body.getState().weights).toEqual([good]);
    // De acties van de store blijven werken na het laden.
    body.getState().addWeight({ at: '2026-12-04T07:00:00.000Z', weightKg: 82.1, source: 'handmatig' });
    expect(body.getState().weights).toHaveLength(2);
  });

  it('bewaarde gewichten die geen lijst zijn geven een lege lijst', async () => {
    const inner = memoryStorage();
    inner.setItem('hs.body', JSON.stringify({ state: { weights: 'kapot' }, version: 1 }));
    setStorage(inner);
    const body = createBodyStore();
    await whenHydrated([body]);
    expect(body.getState().weights).toEqual([]);
  });

  it('na een beschadigde opslag maakt een bewuste nieuwe start de store weer schrijfbaar', async () => {
    const inner = memoryStorage();
    inner.setItem('hs.settings', '{"state":{"settings":');
    const off = onStorageError(() => undefined);
    setStorage(inner);
    const store = createSettingsStore();
    await whenHydrated([store]);
    unlockFailedStores([store]);
    store.getState().update({ goalKcal: 2100 });
    await delay(10);
    off();
    expect(String(inner.getItem('hs.settings'))).toContain('"goalKcal":2100');
  });
});
