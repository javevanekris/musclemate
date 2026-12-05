import { minuteKey } from '../../services/health/sync';
import { toISODate } from '../../domain/dates';
import { macrosFor, sumMacros } from '../../domain/nutrition';
import { sleepMinutes } from '../../domain/sleep';
import {
  clearAllData,
  createTrainingStore,
  defaultSettings,
  loadDemoData,
  loadRoute,
  memoryStorage,
  seedRoutines,
  setStorage,
  useBody,
  useNutrition,
  useSettings,
  useSleep,
  useTraining,
} from '..';

beforeEach(() => {
  setStorage(memoryStorage());
});

describe('training store', () => {
  it('startWorkout zet een actieve training op zonder sets', () => {
    const store = createTrainingStore();
    store.getState().startWorkout('push-a');
    const active = store.getState().active;
    expect(active?.name).toBe('Push A');
    expect(active?.sets).toEqual([]);
  });

  it('startWorkout tijdens een actieve training geeft die terug en gooit geen sets weg', () => {
    const store = createTrainingStore();
    const first = store.getState().startWorkout('push-a');
    store.getState().logSet({ exerciseId: 'bankdrukken', weightKg: 70, reps: 8 });
    const again = store.getState().startWorkout('pull-a');
    const active = store.getState().active!;
    expect(active.id).toBe(first.id);
    expect(active.name).toBe('Push A');
    expect(active.sets).toHaveLength(1);
    expect(again).toBe(active);
  });

  it('logSet voegt een set met doneAt toe', () => {
    const store = createTrainingStore();
    store.getState().startWorkout('push-a');
    store.getState().logSet({ exerciseId: 'bankdrukken', weightKg: 70, reps: 8 });
    const sets = store.getState().active!.sets;
    expect(sets).toHaveLength(1);
    expect(sets[0]).toMatchObject({ exerciseId: 'bankdrukken', weightKg: 70, reps: 8 });
    expect(typeof sets[0].doneAt).toBe('string');
  });

  it('een nieuwe store op dezelfde opslag herstelt de actieve training', () => {
    const first = createTrainingStore();
    first.getState().startWorkout('push-a');
    first.getState().logSet({ exerciseId: 'bankdrukken', weightKg: 70, reps: 8 });
    const second = createTrainingStore();
    expect(second.getState().active?.sets.length).toBe(1);
  });

  it('finishWorkout verplaatst active naar workouts', () => {
    const store = createTrainingStore();
    store.getState().startWorkout('push-a');
    store.getState().logSet({ exerciseId: 'bankdrukken', weightKg: 70, reps: 8 });
    store.getState().finishWorkout('goed');
    const s = store.getState();
    expect(s.active).toBeNull();
    expect(s.workouts).toHaveLength(1);
    expect(s.workouts[0].finishedAt).not.toBeNull();
    expect(s.workouts[0].note).toBe('goed');
  });
});

describe('training store na een update', () => {
  it('een oefening die een latere versie toevoegt komt bij de bewaarde lijst', () => {
    const storage = memoryStorage();
    const own = { id: 'eigen-1', name: 'Eigen oefening', muscle: 'borst', equipment: 'machine', incrementKg: 2.5, custom: true };
    storage.setItem('hs.training', JSON.stringify({ state: { exercises: [own], routines: [], workouts: [], active: null }, version: 1 }));
    setStorage(storage);
    const state = createTrainingStore().getState();
    const ids = state.exercises.map((e) => e.id);
    expect(ids[0]).toBe('eigen-1');
    expect(ids).toContain('cardio-loopband');
    expect(ids).toContain('bankdrukken');
    expect(ids.filter((id) => id === 'eigen-1')).toHaveLength(1);
    // Wat de oude versie niet bewaarde begint leeg.
    expect(state.routines).toEqual([]);
    expect(state.cardio).toEqual([]);
    expect(state.rides).toEqual([]);
  });

  it('bewaart vaste ritten en verwijdert ze weer', () => {
    const store = createTrainingStore();
    store.getState().saveRide({ id: 'r1', name: 'Naar pa', kind: 'fietsen', intensity: 'gemiddeld', minutes: 60, counts: true });
    store.getState().saveRide({ id: 'r1', name: 'Naar pa', kind: 'fietsen', intensity: 'gemiddeld', minutes: 50, counts: true });
    expect(createTrainingStore().getState().rides).toEqual([
      { id: 'r1', name: 'Naar pa', kind: 'fietsen', intensity: 'gemiddeld', minutes: 50, counts: true },
    ]);
    store.getState().deleteRide('r1');
    expect(store.getState().rides).toEqual([]);
  });
});

describe('seed', () => {
  it('Push A heeft de verwachte oefeningen', () => {
    const push = seedRoutines.find((r) => r.id === 'push-a')!;
    expect(push.name).toBe('Push A');
    expect(push.weekday).toBe(4);
    expect(push.items).toEqual([
      { exerciseId: 'bankdrukken', sets: 4, reps: 8, weightKg: 70 },
      { exerciseId: 'schouderdrukken', sets: 3, reps: 10, weightKg: 40 },
      { exerciseId: 'incline-dumbbell-press', sets: 3, reps: 10, weightKg: 24 },
      { exerciseId: 'triceps-pushdown', sets: 3, reps: 12, weightKg: 25 },
    ]);
  });

  it('defaultSettings klopt', () => {
    expect(defaultSettings).toMatchObject({
      goalKcal: 2400, goalProteinG: 160, goalCarbsG: 260, goalFatG: 75,
      goalSleepMin: 480, bedtimeGoal: '23:00', workoutsPerWeek: 4, barKg: 20,
      platesKg: [25, 20, 15, 10, 5, 2.5, 1.25], restSec: 120, onboarded: false,
    });
  });

  it('heeft minstens 30 oefeningen met unieke ids', () => {
    const { seedExercises } = require('..');
    expect(seedExercises.length).toBeGreaterThanOrEqual(30);
    expect(new Set(seedExercises.map((e: { id: string }) => e.id)).size).toBe(seedExercises.length);
    for (const id of ['squat', 'deadlift', 'barbell-row', 'pull-up']) {
      expect(seedExercises.some((e: { id: string }) => e.id === id)).toBe(true);
    }
  });
});

describe('demo data', () => {
  const now = new Date(2026, 11, 3, 17);

  it('loadDemoData vult de voorbeelddata van vandaag', () => {
    loadDemoData(now);
    const today = toISODate(now);
    const todays = useNutrition.getState().entries.filter((e) => e.date === today);
    const total = sumMacros(todays);
    expect(total.kcal).toBe(1640);
    expect(Math.round(total.protein)).toBe(112);
    expect(Math.round(total.carbs)).toBe(168);
    expect(Math.round(total.fat)).toBe(54);

    const weights = [...useBody.getState().weights].sort((a, b) => a.at.localeCompare(b.at));
    const latest = weights[weights.length - 1];
    expect(latest.weightKg).toBe(82.4);
    expect(latest.fatPct).toBe(18.6);
    expect(latest.segments?.legRightKg).toBe(10.3);

    const nights = [...useSleep.getState().nights].sort((a, b) => a.date.localeCompare(b.date));
    expect(nights).toHaveLength(28);
    expect(nights[nights.length - 1].minutes).toBe(432);
    expect(sleepMinutes(nights[27].bedAt, nights[27].wakeAt)).toBe(432);

    expect(useSettings.getState().settings).toMatchObject({ onboarded: true, goalWeightKg: 80 });
    expect(useTraining.getState().workouts.length).toBeGreaterThanOrEqual(30);
  });

  it('de wekelijkse voorbeeldgewichten hebben een vetpercentage, zodat de verandering een getal wordt', () => {
    loadDemoData(now);
    const weekly = useBody.getState().weights.filter((w) => w.at < new Date(2026, 10, 30).toISOString());
    expect(weekly.length).toBeGreaterThanOrEqual(10);
    for (const w of weekly) expect(w.fatPct).toBeGreaterThan(15);
    const fats = useBody.getState().weights.filter((w) => w.fatPct !== undefined).sort((a, b) => a.at.localeCompare(b.at));
    expect(fats[0].fatPct!).toBeGreaterThan(fats[fats.length - 1].fatPct!);
  });

  it('clearAllData maakt alles leeg en zet de standaardinstellingen terug', () => {
    loadDemoData(now);
    clearAllData();
    expect(useNutrition.getState().entries).toEqual([]);
    expect(useBody.getState().weights).toEqual([]);
    expect(useSleep.getState().nights).toEqual([]);
    expect(useTraining.getState().workouts).toEqual([]);
    expect(useTraining.getState().active).toBeNull();
    expect(useSettings.getState().settings).toEqual(defaultSettings);
  });

  it('macrosFor blijft bruikbaar naast de store', () => {
    expect(macrosFor({ id: 'x', name: 'x', kcal100: 100, protein100: 10, carbs100: 10, fat100: 1, portionG: 100, source: 'eigen' }, 50).kcal).toBe(50);
  });

  it('de voorbeelddata heeft een fietsrit met route', async () => {
    loadDemoData(now);
    const ride = useTraining.getState().cardio.find((c) => c.routeId);
    expect(ride).toMatchObject({ kind: 'fietsen' });
    expect(ride!.distanceKm!).toBeGreaterThan(5);
    expect(ride!.stoppedSec!).toBeGreaterThan(20);
    await Promise.resolve();
    expect((await loadRoute(ride!.routeId!))!.length).toBeGreaterThan(1000);
  });
});

describe('gevonden bugs', () => {
  it('addWeight weigert een gewicht dat niet kan kloppen, ook als het uit Apple Health komt', () => {
    clearAllData();
    const at = new Date(2026, 11, 3, 7).toISOString();
    useBody.getState().addWeight({ at, weightKg: 6380.8, source: 'health' });
    useBody.getState().addWeight({ at, weightKg: 5, source: 'weegschaal' });
    expect(useBody.getState().weights).toEqual([]);
    useBody.getState().addWeight({ at, weightKg: 82.4, source: 'health' });
    expect(useBody.getState().weights).toHaveLength(1);
  });

  it('removeWeight onthoudt de verwijderde meting; clearAllData vergeet dat weer', () => {
    clearAllData();
    const at = new Date(2026, 11, 3, 7).toISOString();
    useBody.getState().addWeight({ id: 'h1', at, weightKg: 82.4, source: 'health' });
    useBody.getState().removeWeight('h1');
    expect(useBody.getState().weights).toEqual([]);
    expect(useBody.getState().removedWeights).toContain('h1');
    expect(useBody.getState().removedWeights).toContain(minuteKey(at));
    clearAllData();
    expect(useBody.getState().removedWeights).toEqual([]);
  });

  it('de lijst met verwijderde metingen blijft begrensd', () => {
    clearAllData();
    for (let i = 0; i < 150; i++) {
      const at = new Date(2026, 0, 1, 0, i).toISOString();
      useBody.getState().addWeight({ id: `w${i}`, at, weightKg: 80, source: 'handmatig' });
      useBody.getState().removeWeight(`w${i}`);
    }
    expect(useBody.getState().removedWeights.length).toBeLessThanOrEqual(200);
    expect(useBody.getState().removedWeights).toContain('w149');
  });

  it('loadDemoData laat de gekoppelde weegschaal, de ijking, Apple Health en je eigen profiel staan', () => {
    const scale = { id: 'AA:BB', name: 'Weegschaal' };
    const profile = { heightCm: 190, birthYear: 1990, sex: 'm' as const };
    useSettings.getState().update({ scale, healthEnabled: true, profile });
    loadDemoData(new Date(2026, 11, 3, 17));
    const { settings } = useSettings.getState();
    expect(settings.scale).toEqual(scale);
    expect(settings.healthEnabled).toBe(true);
    expect(settings.profile).toEqual(profile);
    expect(settings.goalWeightKg).toBe(80);
  });

  it('loadDemoData vult een onvolledig profiel met het voorbeeldprofiel', () => {
    useSettings.getState().update({ profile: { heightCm: 190, birthYear: null, sex: null } });
    loadDemoData(new Date(2026, 11, 3, 17));
    expect(useSettings.getState().settings.profile).toEqual({ heightCm: 183, birthYear: 1996, sex: 'm' });
  });
});
