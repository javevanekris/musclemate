import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type {
  Dish, Exercise, Food, ISODate, LoggedSet, MealEntry, Routine, Settings, SleepNight, WeightEntry, Workout,
} from '../domain/types';
import { newId, storageProxy } from './storage';
import { defaultSettings, seedExercises, seedRoutines } from './seed';

const storage = () => createJSONStorage(() => storageProxy);

function upsertBy<T, K>(list: T[], item: T, key: (t: T) => K): T[] {
  const k = key(item);
  return list.some((x) => key(x) === k) ? list.map((x) => (key(x) === k ? item : x)) : [...list, item];
}

// Settings

export interface SettingsState {
  settings: Settings;
  update: (patch: Partial<Settings>) => void;
}

export const createSettingsStore = () =>
  create<SettingsState>()(
    persist(
      (set) => ({
        settings: defaultSettings,
        update: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
      }),
      { name: 'hs.settings', storage: storage(), partialize: (s) => ({ settings: s.settings }) as SettingsState },
    ),
  );

// Training

export interface TrainingState {
  exercises: Exercise[];
  routines: Routine[];
  /** Afgeronde trainingen, oudste eerst. */
  workouts: Workout[];
  active: Workout | null;
  /** Start een training; zonder routine (null) wordt het een vrije training. */
  startWorkout: (routineId: string | null) => void;
  /** Voegt een set toe aan de actieve training; doneAt is nu als het ontbreekt. */
  logSet: (set: Omit<LoggedSet, 'doneAt'> & { doneAt?: string }) => void;
  /** Sluit de actieve training af en geeft die terug (null als er geen was). */
  finishWorkout: (note?: string) => Workout | null;
  cancelWorkout: () => void;
  saveRoutine: (r: Routine) => void;
  deleteRoutine: (id: string) => void;
  addExercise: (e: Exercise) => void;
}

export const createTrainingStore = () =>
  create<TrainingState>()(
    persist(
      (set, get) => ({
        exercises: seedExercises,
        routines: seedRoutines,
        workouts: [],
        active: null,
        startWorkout: (routineId) => {
          const routine = routineId ? get().routines.find((r) => r.id === routineId) : undefined;
          set({
            active: {
              id: newId(),
              routineId: routine ? routine.id : null,
              name: routine ? routine.name : 'Training',
              startedAt: new Date().toISOString(),
              finishedAt: null,
              sets: [],
            },
          });
        },
        logSet: (s) =>
          set((st) =>
            st.active
              ? { active: { ...st.active, sets: [...st.active.sets, { ...s, doneAt: s.doneAt ?? new Date().toISOString() }] } }
              : st,
          ),
        finishWorkout: (note) => {
          const active = get().active;
          if (!active) return null;
          const done: Workout = {
            ...active,
            finishedAt: new Date().toISOString(),
            ...(note ? { note } : {}),
          };
          set((st) => ({ workouts: [...st.workouts, done], active: null }));
          return done;
        },
        cancelWorkout: () => set({ active: null }),
        saveRoutine: (r) => set((st) => ({ routines: upsertBy(st.routines, r, (x) => x.id) })),
        deleteRoutine: (id) => set((st) => ({ routines: st.routines.filter((r) => r.id !== id) })),
        addExercise: (e) => set((st) => ({ exercises: upsertBy(st.exercises, e, (x) => x.id) })),
      }),
      {
        name: 'hs.training',
        storage: storage(),
        partialize: (s) => ({ exercises: s.exercises, routines: s.routines, workouts: s.workouts, active: s.active }) as TrainingState,
      },
    ),
  );

// Voeding

export interface NutritionState {
  entries: MealEntry[];
  foods: Food[];
  dishes: Dish[];
  addEntry: (e: Omit<MealEntry, 'id'> & { id?: string }) => void;
  removeEntry: (id: string) => void;
  saveFood: (f: Food) => void;
  saveDish: (d: Dish) => void;
}

export const createNutritionStore = () =>
  create<NutritionState>()(
    persist(
      (set) => ({
        entries: [],
        foods: [],
        dishes: [],
        addEntry: (e) => set((st) => ({ entries: [...st.entries, { ...e, id: e.id ?? newId() }] })),
        removeEntry: (id) => set((st) => ({ entries: st.entries.filter((e) => e.id !== id) })),
        saveFood: (f) => set((st) => ({ foods: upsertBy(st.foods, f, (x) => x.id) })),
        saveDish: (d) => set((st) => ({ dishes: upsertBy(st.dishes, d, (x) => x.id) })),
      }),
      {
        name: 'hs.nutrition',
        storage: storage(),
        partialize: (s) => ({ entries: s.entries, foods: s.foods, dishes: s.dishes }) as NutritionState,
      },
    ),
  );

// Lichaam

export interface BodyState {
  /** Gesorteerd op tijdstip, oudste eerst. */
  weights: WeightEntry[];
  addWeight: (e: Omit<WeightEntry, 'id'> & { id?: string }) => void;
  removeWeight: (id: string) => void;
}

export const createBodyStore = () =>
  create<BodyState>()(
    persist(
      (set) => ({
        weights: [],
        addWeight: (e) =>
          set((st) => ({
            weights: [...st.weights, { ...e, id: e.id ?? newId() }].sort((a, b) => a.at.localeCompare(b.at)),
          })),
        removeWeight: (id) => set((st) => ({ weights: st.weights.filter((w) => w.id !== id) })),
      }),
      { name: 'hs.body', storage: storage(), partialize: (s) => ({ weights: s.weights }) as BodyState },
    ),
  );

// Slaap

export interface SleepState {
  /** Gesorteerd op datum (dag van opstaan), oudste eerst; één nacht per datum. */
  nights: SleepNight[];
  upsertNight: (n: SleepNight) => void;
}

export const createSleepStore = () =>
  create<SleepState>()(
    persist(
      (set) => ({
        nights: [],
        upsertNight: (n) =>
          set((st) => ({
            nights: upsertBy(st.nights, n, (x: SleepNight) => x.date as ISODate).sort((a, b) => a.date.localeCompare(b.date)),
          })),
      }),
      { name: 'hs.sleep', storage: storage(), partialize: (s) => ({ nights: s.nights }) as SleepState },
    ),
  );

export const useSettings = createSettingsStore();
export const useTraining = createTrainingStore();
export const useNutrition = createNutritionStore();
export const useBody = createBodyStore();
export const useSleep = createSleepStore();

/** Leest alle stores opnieuw uit de huidige opslag; wacht tot dat klaar is (bij het opstarten en in tests). */
export async function rehydrateAll(): Promise<void> {
  await Promise.all(
    [useSettings, useTraining, useNutrition, useBody, useSleep].map((s) => s.persist.rehydrate()),
  );
}
