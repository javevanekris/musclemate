import { useSyncExternalStore } from 'react';
import { create, type StateCreator } from 'zustand';
import { createJSONStorage, persist, type PersistStorage, type StorageValue } from 'zustand/middleware';
import { timeHM, toISODate } from '../domain/dates';
import { workoutEnd } from '../domain/strength';
import { minuteKey, plausibleWeight } from '../domain/weight';
import { addFix, type RidePoint } from '../domain/ride';
import type {
  CardioSession, Fix, ISODateTime, RideKind, Compound, Dish, Exercise, Food, ID, ISODate, Intake, LabDraw, LoggedSet, MealEntry, MealGroup, PlannedDraw, PlannedMeal, Pressure, Ride,
  Routine, Settings, SleepNight, Supplement, WeightEntry, Workout,
} from '../domain/types';
import { newId, reportStorageError, storageProxy } from './storage';
import { removeRoute } from './routes';
import { defaultSettings, seedExercises, seedRoutines } from './seed';

/*
 * Hydratie. Met asynchrone opslag (deviceStorage) starten de stores met standaardwaarden tot het lezen klaar is.
 * Contract: de UI wacht met lezen en schrijven tot `useHydrated()` true is (of `await whenHydrated()`).
 * Vangnet: zolang een store niet klaar is met herstellen (of het lezen mislukte) schrijft hij niets weg,
 * dus een te vroege actie kan de bewaarde gegevens nooit met standaardwaarden overschrijven. Een actie vóór
 * het einde van de hydratie blijft wel niet bewaard; daarom is de poort het contract. Na een leesfout
 * blijft de store op zijn geheugenstand en schrijft hij niets tot een geslaagde `rehydrateAll()`.
 */
type Track = { state: 'pending' | 'ready' | 'failed'; waiters: Set<() => void> };
const tracks = new WeakMap<object, Track>();
const flushers = new WeakMap<object, () => void>();
const globalListeners = new Set<() => void>();

function setTrack(t: Track, state: Track['state']) {
  t.state = state;
  if (state !== 'pending') t.waiters.forEach((w) => w());
  globalListeners.forEach((l) => l());
}

/**
 * Versie van wat er bewaard wordt. Versie 0 is de eerste opzet zonder versienummer en had dezelfde vorm; zustand gooit
 * bewaarde gegevens weg als de versie afwijkt en er geen `migrate` is, dus die laat versie 0 ongemoeid. Wijzigt de
 * vorm ooit, verhoog dan het nummer en zet in `migrate` de stap voor de oude versie.
 */
const STORAGE_VERSION = 1;
const keepAsIs = (persisted: unknown) => persisted as object;

function makeStore<S extends object>(
  name: string,
  init: StateCreator<S, [], []>,
  pick: (s: S) => Partial<S>,
  merge?: (persisted: unknown, current: S) => S,
  opts?: { writeMs?: number },
) {
  const track: Track = { state: 'pending', waiters: new Set() };
  const write = (k: string, v: string) => (track.state === 'ready' ? storageProxy.setItem(k, v) : undefined);
  // Met writeMs schrijft de eerste wijziging meteen en daarna hooguit eens per writeMs de laatste stand (trailing).
  let lastWrite = -Infinity;
  let pending: { k: string; value: StorageValue<unknown> } | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const flush = () => {
    clearTimeout(timer);
    timer = undefined;
    if (!pending) return;
    const { k, value } = pending;
    pending = null;
    lastWrite = Date.now();
    write(k, JSON.stringify(value)); // pas hier serialiseren: tussentijdse standen kosten niets
  };
  const deferred: PersistStorage<unknown> = {
    getItem: (k) => {
      const parse = (raw: string | null) => (raw == null ? null : (JSON.parse(raw) as StorageValue<unknown>));
      const raw = storageProxy.getItem(k);
      return raw instanceof Promise ? raw.then(parse) : parse(raw);
    },
    setItem: (k, value) => {
      if (!opts?.writeMs) return;
      pending = { k, value };
      const wait = lastWrite + opts.writeMs - Date.now();
      if (wait <= 0) return flush();
      clearTimeout(timer); // een oude handle (andere klok) mag het plannen niet blokkeren
      timer = setTimeout(flush, Math.min(wait, opts.writeMs)); // een klok die terugsprong geeft geen uren wachten
    },
    removeItem: (k) => void storageProxy.removeItem(k),
  };
  const gated = {
    getItem: storageProxy.getItem,
    setItem: write,
    removeItem: storageProxy.removeItem,
  };
  const store = create<S>()(
    persist(init, {
      name,
      storage: opts?.writeMs ? deferred : createJSONStorage(() => gated),
      version: STORAGE_VERSION,
      migrate: keepAsIs,
      ...(merge ? { merge: (persisted: unknown, current: S) => merge(persisted, current) } : {}),
      partialize: (s) => pick(s) as S,
      onRehydrateStorage: () => {
        setTrack(track, 'pending');
        return (_state, error) => {
          // Een leesfout van de opslag is al gemeld; bewaarde tekst die geen JSON is komt hier pas boven.
          if (error) reportStorageError('read', name, error);
          setTrack(track, error ? 'failed' : 'ready');
        };
      },
    }),
  );
  tracks.set(store, track);
  flushers.set(store, flush);
  return store;
}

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
  makeStore<SettingsState>(
    'hs.settings',
    (set) => ({
      settings: defaultSettings,
      update: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
    }),
    (s) => ({ settings: s.settings }),
    // Een instelling die een latere versie toevoegt staat nog niet in oude gegevens: de standaardwaarde ligt eronder.
    (persisted, current) => {
      const saved = (persisted as Partial<SettingsState> | undefined)?.settings;
      if (!saved) return current;
      return {
        ...current,
        settings: { ...defaultSettings, ...saved, profile: { ...defaultSettings.profile, ...saved.profile } },
      };
    },
  );

// Training

export interface TrainingState {
  exercises: Exercise[];
  routines: Routine[];
  /** Afgeronde trainingen, oudste eerst. */
  workouts: Workout[];
  active: Workout | null;
  /** Cardio buiten een training (ritten), oudste eerst. Cardio binnen een training staat als set in de training. */
  cardio: CardioSession[];
  /** Vaste ritten die met één tik te loggen zijn. */
  rides: Ride[];
  /**
   * Start een training; zonder routine (null) wordt het een vrije training. Loopt er al een, dan blijft die
   * staan en komt die terug: gelogde sets gaan nooit verloren.
   */
  startWorkout: (routineId: string | null) => Workout;
  /** Voegt een set toe aan de actieve training; doneAt is nu als het ontbreekt. */
  logSet: (set: Omit<LoggedSet, 'doneAt'> & { doneAt?: string }) => void;
  /** Sluit de actieve training af en geeft die terug (null als er geen was). */
  finishWorkout: (note?: string) => Workout | null;
  cancelWorkout: () => void;
  /** Haalt de laatst gelogde set uit de lopende training. */
  undoSet: () => void;
  /** Verwijdert een afgeronde training met al haar sets. */
  removeWorkout: (id: string) => void;
  /** Verwijdert één set (op plek `index`) uit een afgeronde training. */
  removeSet: (workoutId: string, index: number) => void;
  saveRoutine: (r: Routine) => void;
  deleteRoutine: (id: string) => void;
  addExercise: (e: Exercise) => void;
  addCardio: (c: Omit<CardioSession, 'id'> & { id?: string }) => void;
  removeCardio: (id: string) => void;
  saveRide: (r: Ride) => void;
  deleteRide: (id: string) => void;
}

export const createTrainingStore = () =>
  makeStore<TrainingState>(
    'hs.training',
    (set, get) => ({
      exercises: seedExercises,
      routines: seedRoutines,
      workouts: [],
      active: null,
      cardio: [],
      rides: [],
      startWorkout: (routineId) => {
        const running = get().active;
        if (running) return running;
        const routine = routineId ? get().routines.find((r) => r.id === routineId) : undefined;
        const active: Workout = {
          id: newId(),
          routineId: routine ? routine.id : null,
          name: routine ? routine.name : 'Training',
          startedAt: new Date().toISOString(),
          finishedAt: null,
          sets: [],
        };
        set({ active });
        return active;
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
        const done: Workout = { ...active, finishedAt: workoutEnd(active.sets, new Date()).toISOString(), ...(note ? { note } : {}) };
        set((st) => ({ workouts: [...st.workouts, done], active: null }));
        return done;
      },
      cancelWorkout: () => set({ active: null }),
      undoSet: () => set((st) => (st.active && st.active.sets.length ? { active: { ...st.active, sets: st.active.sets.slice(0, -1) } } : st)),
      removeWorkout: (id) => set((st) => ({ workouts: st.workouts.filter((w) => w.id !== id) })),
      removeSet: (workoutId, index) =>
        set((st) => ({
          workouts: st.workouts.map((w) => (w.id === workoutId ? { ...w, sets: w.sets.filter((_, i) => i !== index) } : w)),
        })),
      saveRoutine: (r) => set((st) => ({ routines: upsertBy(st.routines, r, (x) => x.id) })),
      deleteRoutine: (id) => set((st) => ({ routines: st.routines.filter((r) => r.id !== id) })),
      addExercise: (e) => set((st) => ({ exercises: upsertBy(st.exercises, e, (x) => x.id) })),
      addCardio: (c) =>
        set((st) => ({ cardio: [...st.cardio, { ...c, id: c.id ?? newId() }].sort((a, b) => a.at.localeCompare(b.at)) })),
      removeCardio: (id) => {
        const routeId = get().cardio.find((c) => c.id === id)?.routeId;
        set((st) => ({ cardio: st.cardio.filter((c) => c.id !== id) }));
        if (routeId) void removeRoute(routeId);
      },
      saveRide: (r) => set((st) => ({ rides: upsertBy(st.rides, r, (x) => x.id) })),
      deleteRide: (id) => set((st) => ({ rides: st.rides.filter((r) => r.id !== id) })),
    }),
    (s) => ({ exercises: s.exercises, routines: s.routines, workouts: s.workouts, active: s.active, cardio: s.cardio, rides: s.rides }),
    // Oude bewaarde gegevens missen cardio en ritten: daar blijft de lege lijst. De bewaarde oefeningen vervangen de
    // ingebouwde lijst, dus een oefening die een latere versie toevoegt (zoals de groep Cardio) komt er hier bij.
    (persisted, current) => {
      const saved = persisted as Partial<TrainingState> | undefined;
      if (!saved) return current;
      const exercises = saved.exercises ?? current.exercises;
      const known = new Set(exercises.map((e) => e.id));
      return { ...current, ...saved, exercises: [...exercises, ...seedExercises.filter((e) => !known.has(e.id))] };
    },
  );

// Voeding

export interface NutritionState {
  entries: MealEntry[];
  foods: Food[];
  dishes: Dish[];
  supplements: Supplement[];
  /** Per dag de ids van de supplementen die die dag zijn genomen; een dag zonder vinkjes staat er niet in. */
  supplementLog: Record<ISODate, ID[]>;
  planned: PlannedMeal[];
  /** Namen van maaltijden die uit meerdere regels van één dag bestaan. Een groep heeft altijd minstens twee regels. */
  groups: MealGroup[];
  addEntry: (e: Omit<MealEntry, 'id'> & { id?: string }) => void;
  removeEntry: (id: string) => void;
  saveFood: (f: Food) => void;
  saveDish: (d: Dish) => void;
  /** Verwijdert het gerecht. Wat je er al van at of inplande blijft staan: dat is een eigen regel met eigen waarden. */
  deleteDish: (id: string) => void;
  saveSupplement: (s: Supplement) => void;
  /** Verwijdert het supplement en haalt het uit elke dag van het logboek. */
  deleteSupplement: (id: string) => void;
  toggleSupplement: (date: ISODate, id: string) => void;
  planMeal: (e: Omit<PlannedMeal, 'id'> & { id?: string }) => void;
  removePlanned: (id: string) => void;
  /** Zet het ingeplande eten met de datum en tijd van `now` in het logboek en haalt het uit de planning. */
  eatPlanned: (id: string, now: Date) => void;
  /** Voegt kopieën (met nieuwe ids) van de planning van `from` toe aan `to`. */
  copyPlannedDay: (from: ISODate, to: ISODate) => void;
  /** Groepeert minstens twee regels van één dag onder een naam. Geeft de id van de groep, of null als het niet mag. */
  groupEntries: (ids: ID[], name: string) => ID | null;
  renameGroup: (id: ID, name: string) => void;
  /** Maakt de regels los en haalt de groep weg. */
  ungroup: (id: ID) => void;
  /** Haalt de groep en zijn regels weg. */
  removeGroup: (id: ID) => void;
  /** Bewaart het gerecht, haalt de regels weg en zet `entry` in het logboek. */
  convertToDish: (ids: ID[], dish: Dish, entry: Omit<MealEntry, 'id'>) => void;
}

// Een dag zonder vinkjes valt uit het logboek, zodat het niet blijft groeien met lege dagen.
function withDay(log: Record<ISODate, ID[]>, date: ISODate, ids: ID[]): Record<ISODate, ID[]> {
  const next = { ...log };
  if (ids.length) next[date] = ids;
  else delete next[date];
  return next;
}

const GROUP_NAME_MAX = 60;
const groupName = (name: string) => name.trim().slice(0, GROUP_NAME_MAX);

// Haalt regels weg. Een groep met minder dan twee regels valt weg en een overgebleven regel verliest zijn groupId.
function withoutEntries(st: Pick<NutritionState, 'entries' | 'groups'>, drop: (e: MealEntry) => boolean) {
  const entries = st.entries.filter((e) => !drop(e));
  const size = new Map<ID, number>();
  for (const e of entries) if (e.groupId) size.set(e.groupId, (size.get(e.groupId) ?? 0) + 1);
  const alive = (id: ID | undefined) => !!id && (size.get(id) ?? 0) >= 2;
  return {
    entries: entries.map((e) => (e.groupId && !alive(e.groupId) ? { ...e, groupId: undefined } : e)),
    groups: st.groups.filter((g) => alive(g.id)),
  };
}

export const createNutritionStore = () =>
  makeStore<NutritionState>(
    'hs.nutrition',
    // Oude bewaarde gegevens missen supplements, supplementLog, planned en groups: de standaard samenvoeging van zustand
    // houdt dan deze lege beginwaarden.
    (set, get) => ({
      entries: [],
      foods: [],
      dishes: [],
      supplements: [],
      supplementLog: {},
      planned: [],
      groups: [],
      addEntry: (e) => set((st) => ({ entries: [...st.entries, { ...e, id: e.id ?? newId() }] })),
      removeEntry: (id) => set((st) => withoutEntries(st, (e) => e.id === id)),
      saveFood: (f) => set((st) => ({ foods: upsertBy(st.foods, f, (x) => x.id) })),
      saveDish: (d) => set((st) => ({ dishes: upsertBy(st.dishes, d, (x) => x.id) })),
      deleteDish: (id) => set((st) => ({ dishes: st.dishes.filter((d) => d.id !== id) })),
      saveSupplement: (s) => set((st) => ({ supplements: upsertBy(st.supplements, s, (x) => x.id) })),
      deleteSupplement: (id) =>
        set((st) => ({
          supplements: st.supplements.filter((s) => s.id !== id),
          supplementLog: Object.keys(st.supplementLog).reduce(
            (log, date) => withDay(log, date, st.supplementLog[date].filter((x) => x !== id)),
            st.supplementLog,
          ),
        })),
      toggleSupplement: (date, id) =>
        set((st) => {
          const taken = st.supplementLog[date] ?? [];
          return { supplementLog: withDay(st.supplementLog, date, taken.includes(id) ? taken.filter((x) => x !== id) : [...taken, id]) };
        }),
      planMeal: (e) => set((st) => ({ planned: [...st.planned, { ...e, id: e.id ?? newId() }] })),
      removePlanned: (id) => set((st) => ({ planned: st.planned.filter((p) => p.id !== id) })),
      eatPlanned: (id, now) =>
        set((st) => {
          const plan = st.planned.find((p) => p.id === id);
          if (!plan) return st;
          const entry: MealEntry = { ...plan, id: newId(), date: toISODate(now), time: timeHM(now) };
          return { entries: [...st.entries, entry], planned: st.planned.filter((p) => p.id !== id) };
        }),
      copyPlannedDay: (from, to) =>
        set((st) => ({
          planned: [...st.planned, ...st.planned.filter((p) => p.date === from).map((p) => ({ ...p, id: newId(), date: to }))],
        })),
      groupEntries: (ids, name) => {
        const st = get();
        const clean = groupName(name);
        if (!clean || new Set(ids).size < 2) return null;
        const found = ids.map((id) => st.entries.find((e) => e.id === id)).filter((e): e is MealEntry => !!e);
        if (found.length !== ids.length || found.some((e) => (e.groupId && st.groups.some((g) => g.id === e.groupId)) || e.date !== found[0].date)) return null;
        const id = newId();
        set({
          groups: [...st.groups, { id, date: found[0].date, name: clean }],
          entries: st.entries.map((e) => (ids.includes(e.id) ? { ...e, groupId: id } : e)),
        });
        return id;
      },
      renameGroup: (id, name) => {
        const clean = groupName(name);
        if (clean) set((st) => ({ groups: st.groups.map((g) => (g.id === id ? { ...g, name: clean } : g)) }));
      },
      ungroup: (id) =>
        set((st) => ({
          groups: st.groups.filter((g) => g.id !== id),
          entries: st.entries.map((e) => (e.groupId === id ? { ...e, groupId: undefined } : e)),
        })),
      removeGroup: (id) => set((st) => withoutEntries(st, (e) => e.groupId === id)),
      convertToDish: (ids, dish, entry) =>
        set((st) => {
          const rest = withoutEntries(st, (e) => ids.includes(e.id));
          return { dishes: upsertBy(st.dishes, dish, (x) => x.id), groups: rest.groups, entries: [...rest.entries, { ...entry, id: newId() }] };
        }),
    }),
    (s) => ({
      entries: s.entries, foods: s.foods, dishes: s.dishes,
      supplements: s.supplements, supplementLog: s.supplementLog, planned: s.planned, groups: s.groups,
    }),
  );

// Lichaam

export interface BodyState {
  /** Gesorteerd op tijdstip, oudste eerst. */
  weights: WeightEntry[];
  /** Ids en minuutsleutels van verwijderde metingen, zodat een Health-sync ze niet terugzet. Recentste achteraan. */
  removedWeights: string[];
  addWeight: (e: Omit<WeightEntry, 'id'> & { id?: string }) => void;
  removeWeight: (id: string) => void;
}

/** Zoveel verwijderde metingen (ids en minuutsleutels) onthoudt de body-store. */
const MAX_REMOVED_WEIGHTS = 200;

export const createBodyStore = () =>
  makeStore<BodyState>(
    'hs.body',
    (set) => ({
      weights: [],
      removedWeights: [],
      // Een gewicht dat niet kan kloppen komt er niet in, waar het ook vandaan komt (weegschaal, hand of Apple Health).
      addWeight: (e) =>
        set((st) =>
          plausibleWeight(e.weightKg)
            ? { weights: [...st.weights, { ...e, id: e.id ?? newId() }].sort((a, b) => a.at.localeCompare(b.at)) }
            : st,
        ),
      removeWeight: (id) =>
        set((st) => {
          const gone = st.weights.find((w) => w.id === id);
          const keys = gone ? [id, minuteKey(gone.at)] : [id];
          const removedWeights = [...st.removedWeights.filter((k) => !keys.includes(k)), ...keys].slice(-MAX_REMOVED_WEIGHTS);
          return { weights: st.weights.filter((w) => w.id !== id), removedWeights };
        }),
    }),
    (s) => ({ weights: s.weights, removedWeights: s.removedWeights }),
    // Een eerdere build las de weegschaal verkeerd uit en bewaarde duizenden kilo's. Zo'n meting verdwijnt bij het laden.
    (persisted, current) => {
      const state = persisted as Partial<BodyState> | undefined;
      const saved = state?.weights;
      if (saved === undefined) return current;
      const weights = Array.isArray(saved) ? saved.filter((w) => plausibleWeight(w?.weightKg)) : [];
      const removed = state?.removedWeights;
      const removedWeights = Array.isArray(removed) ? removed.filter((k) => typeof k === 'string') : [];
      return { ...current, weights, removedWeights };
    },
  );

// Slaap

export interface SleepState {
  /** Gesorteerd op datum (dag van opstaan), oudste eerst; één nacht per datum. */
  nights: SleepNight[];
  upsertNight: (n: SleepNight) => void;
}

export const createSleepStore = () =>
  makeStore<SleepState>(
    'hs.sleep',
    (set) => ({
      nights: [],
      upsertNight: (n) =>
        set((st) => ({
          nights: upsertBy(st.nights, n, (x: SleepNight) => x.date as ISODate).sort((a, b) => a.date.localeCompare(b.date)),
        })),
    }),
    (s) => ({ nights: s.nights }),
  );

// Gezondheid

export interface MedicalState {
  /** Gesorteerd op datum, oudste eerst. */
  labs: LabDraw[];
  planned: PlannedDraw[];
  /** Gesorteerd op tijd, oudste eerst. */
  pressures: Pressure[];
  compounds: Compound[];
  /** Gesorteerd op tijd, oudste eerst. */
  intakes: Intake[];
  saveLab: (d: LabDraw) => void;
  removeLab: (id: ID) => void;
  savePlanned: (p: PlannedDraw) => void;
  removePlanned: (id: ID) => void;
  addPressure: (p: Omit<Pressure, 'id'> & { id?: ID }) => void;
  removePressure: (id: ID) => void;
  saveCompound: (c: Compound) => void;
  /** Haalt ook de innames van het middel weg. */
  removeCompound: (id: ID) => void;
  addIntake: (i: Omit<Intake, 'id'> & { id?: ID }) => void;
  removeIntake: (id: ID) => void;
}

/**
 * Bloedwaarden, bloeddruk en kuur. Een eigen store met een eigen sleutel: deze gegevens gaan niet naar Apple Health
 * en een back-up kan ze overslaan.
 */
export const createMedicalStore = () =>
  makeStore<MedicalState>(
    'hs.medical',
    (set) => ({
      labs: [],
      planned: [],
      pressures: [],
      compounds: [],
      intakes: [],
      saveLab: (d) => set((st) => ({ labs: upsertBy(st.labs, d, (x) => x.id).sort((a, b) => a.date.localeCompare(b.date)) })),
      removeLab: (id) => set((st) => ({ labs: st.labs.filter((d) => d.id !== id) })),
      savePlanned: (p) =>
        set((st) => ({ planned: upsertBy(st.planned, p, (x) => x.id).sort((a, b) => a.date.localeCompare(b.date)) })),
      removePlanned: (id) => set((st) => ({ planned: st.planned.filter((p) => p.id !== id) })),
      addPressure: (p) =>
        set((st) => ({ pressures: [...st.pressures, { ...p, id: p.id ?? newId() }].sort((a, b) => a.at.localeCompare(b.at)) })),
      removePressure: (id) => set((st) => ({ pressures: st.pressures.filter((p) => p.id !== id) })),
      saveCompound: (c) => set((st) => ({ compounds: upsertBy(st.compounds, c, (x) => x.id) })),
      removeCompound: (id) =>
        set((st) => ({ compounds: st.compounds.filter((c) => c.id !== id), intakes: st.intakes.filter((i) => i.compoundId !== id) })),
      addIntake: (i) =>
        set((st) => ({ intakes: [...st.intakes, { ...i, id: i.id ?? newId() }].sort((a, b) => a.at.localeCompare(b.at)) })),
      removeIntake: (id) => set((st) => ({ intakes: st.intakes.filter((i) => i.id !== id) })),
    }),
    (s) => ({ labs: s.labs, planned: s.planned, pressures: s.pressures, compounds: s.compounds, intakes: s.intakes }),
  );

export const useSettings = createSettingsStore();
export const useTraining = createTrainingStore();
export const useNutrition = createNutritionStore();
export const useBody = createBodyStore();
export const useSleep = createSleepStore();
export const useMedical = createMedicalStore();

// Rit (lopend)

export interface ActiveRide {
  kind: RideKind;
  /** Tik op de knop. */
  startedAt: ISODateTime;
  paused: boolean;
  /** Het volgende meetellende punt krijgt brk 'pauze'. */
  resumePending: boolean;
  points: RidePoint[];
  lastFix: Fix | null;
  /** "De app was gesloten vanaf", ms. */
  closedAt: number | null;
}

export interface RideState {
  ride: ActiveRide | null;
  /** Doet niets als er al een rit loopt. */
  startRide: (kind: RideKind, now?: Date) => void;
  /** lastFix wordt altijd bijgewerkt; punten komen er alleen bij als de rit niet gepauzeerd is. */
  addFixes: (fixes: Fix[]) => void;
  pauseRide: () => void;
  resumeRide: () => void;
  clearRide: () => void;
}

/** Hoe vaak de lopende rit hooguit wordt weggeschreven (de eerste wijziging gaat meteen). */
export const RIDE_WRITE_MS = 30000;

// Staat onderaan: makeStore gebruikt de staat bovenin deze module, een eigen module geeft een kringimport.
export const useRide = makeStore<RideState>(
  'hs.rit',
  (set, get) => ({
    ride: null,
    startRide: (kind, now = new Date()) => {
      if (get().ride) return;
      set({ ride: { kind, startedAt: now.toISOString(), paused: false, resumePending: false, points: [], lastFix: null, closedAt: null } });
      flushRide();
    },
    addFixes: (fixes) => {
      const ride = get().ride;
      if (!ride || !fixes.length) return;
      let points = ride.points;
      let resumePending = ride.resumePending;
      if (!ride.paused) {
        for (const fix of fixes) {
          const next = addFix(ride.kind, points, fix, resumePending);
          // addFix geeft dezelfde lijst terug als het punt niet meetelt: dan blijft de markering wachten.
          if (next !== points) resumePending = false;
          points = next;
        }
      }
      set({ ride: { ...ride, points, resumePending, lastFix: fixes[fixes.length - 1] } });
    },
    pauseRide: () => {
      const ride = get().ride;
      if (!ride) return;
      set({ ride: { ...ride, paused: true } });
      flushRide();
    },
    resumeRide: () => {
      const ride = get().ride;
      if (!ride) return;
      set({ ride: { ...ride, paused: false, resumePending: ride.points.length > 0, closedAt: null } });
    },
    clearRide: () => {
      set({ ride: null });
      flushRide();
    },
  }),
  (s) => ({ ride: s.ride }),
  // Na een herstart weet de rit niet wat er onderweg gebeurde: hij komt gepauzeerd terug met de sluitingstijd.
  (persisted, current) => {
    const saved = (persisted as Partial<RideState> | undefined)?.ride;
    if (!saved) return current;
    if (saved.paused) return { ...current, ride: saved };
    const last = saved.points?.[saved.points.length - 1];
    return { ...current, ride: { ...saved, paused: true, resumePending: true, closedAt: last ? last.t : Date.parse(saved.startedAt) } };
  },
  { writeMs: RIDE_WRITE_MS },
);

/** Schrijft een uitgestelde stand van de lopende rit nu weg. */
export function flushRide(): void {
  flushers.get(useRide)?.();
}

const globalStores: object[] = [useSettings, useTraining, useNutrition, useBody, useSleep, useMedical, useRide];

const trackOf = (store: object): Track => tracks.get(store) as Track;

/**
 * Belofte die klaar is zodra alle gegeven stores (standaard de zes globale) klaar zijn met herstellen.
 * Ook na een leesfout wordt ze opgelost; de fout komt via onStorageError binnen.
 */
export function whenHydrated(stores: object[] = globalStores): Promise<void> {
  return Promise.all(
    stores.map((s) => {
      const t = trackOf(s);
      return t.state !== 'pending' ? Promise.resolve() : new Promise<void>((res) => t.waiters.add(res));
    }),
  ).then(() => undefined);
}

const allDone = () => globalStores.every((s) => trackOf(s).state !== 'pending');
const subscribeHydration = (l: () => void) => {
  globalListeners.add(l);
  return () => {
    globalListeners.delete(l);
  };
};

/** True zodra de zes globale stores klaar zijn met herstellen; wacht hiermee met lezen en schrijven. */
export function useHydrated(): boolean {
  return useSyncExternalStore(subscribeHydration, allDone, allDone);
}

/**
 * Maakt stores die na een leesfout niets meer wegschreven weer schrijfbaar. Alleen voor een bewuste nieuwe start
 * ("Alles wissen"): wat er nog bewaard stond wordt daarna overschreven.
 */
export function unlockFailedStores(stores: object[] = globalStores): void {
  for (const s of stores) {
    const t = trackOf(s);
    if (t.state === 'failed') setTrack(t, 'ready');
  }
}

/** Leest alle globale stores opnieuw uit de huidige opslag en wacht tot dat klaar is. */
export async function rehydrateAll(): Promise<void> {
  await Promise.all([useSettings, useTraining, useNutrition, useBody, useSleep, useMedical, useRide].map((s) => s.persist.rehydrate()));
}
