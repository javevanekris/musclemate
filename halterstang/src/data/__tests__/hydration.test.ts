import {
  createSettingsStore,
  createTrainingStore,
  memoryStorage,
  onStorageError,
  setStorage,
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
