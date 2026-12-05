import { addDays, startOfWeek, toISODate } from '../domain/dates';
import { addFix, summarize, type RidePoint } from '../domain/ride';
import { sleepMinutes } from '../domain/sleep';
import type { CardioSession, Fix, LoggedSet, MealEntry, PlannedMeal, SleepNight, Supplement, WeightEntry, Workout } from '../domain/types';
import { removeAllRoutes, removeRoute, saveRoute } from './routes';
import { defaultSettings, seedExercises, seedRoutines } from './seed';
import { flushRide, unlockFailedStores, useBody, useMedical, useNutrition, useRide, useSettings, useSleep, useTraining } from './stores';

const at = (d: Date, h: number, m = 0) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m);

function demoMeals(now: Date): MealEntry[] {
  const today = toISODate(now);
  const meal = (time: string, name: string, kcal: number, protein: number, carbs: number, fat: number, grams: number): MealEntry => ({
    id: `demo-${today}-${time}`, date: today, time, name, grams, kcal, protein, carbs, fat,
  });
  const entries = [
    meal('07:30', 'Havermout met banaan', 420, 16, 70, 10, 350),
    meal('10:15', 'Appel', 95, 0, 23, 0, 180),
    meal('12:40', '2 broodjes kip', 610, 38, 40, 28, 320),
    meal('15:30', 'Kwark met muesli', 335, 28, 30, 12, 300),
    meal('16:45', 'Eiwitshake', 180, 30, 5, 4, 300),
  ];
  // De drie dagen ervoor: één dag in drie maaltijden met vaste verdeling.
  [2310, 2480, 2250].forEach((total, i) => {
    const day = addDays(now, i - 3);
    const date = toISODate(day);
    const parts: [string, string, number][] = [
      ['08:00', 'Ontbijt', Math.round(total * 0.25)],
      ['12:30', 'Lunch', Math.round(total * 0.4)],
      ['18:30', 'Avondeten', 0],
    ];
    parts[2][2] = total - parts[0][2] - parts[1][2];
    for (const [time, name, kcal] of parts) {
      entries.push({
        id: `demo-${date}-${time}`, date, time, name, grams: Math.round(kcal / 1.6), kcal,
        protein: Math.round((kcal * 0.2) / 4), carbs: Math.round((kcal * 0.45) / 4), fat: Math.round((kcal * 0.35) / 9),
      });
    }
  });
  return entries;
}

const DEMO_SUPPLEMENTS: Supplement[] = [
  { id: 'demo-s-creatine', name: 'Creatine', dose: '5 g', moment: 'ochtend' },
  { id: 'demo-s-vitamine-d', name: 'Vitamine D', dose: '1 tablet', moment: 'ochtend' },
  { id: 'demo-s-magnesium', name: 'Magnesium', dose: '2 capsules', moment: 'avond' },
];

type DemoDish = Omit<PlannedMeal, 'id' | 'date'>;
const dish = (name: string, kcal: number, protein: number, carbs: number, fat: number, grams: number): DemoDish => ({
  name, grams, kcal, protein, carbs, fat,
});
const HAVERMOUT = dish('Havermout met banaan', 420, 16, 70, 10, 350);
const BROODJES = dish('2 broodjes kip', 610, 38, 40, 28, 320);
const KWARK = dish('Kwark met muesli', 335, 28, 30, 12, 300);
const SHAKE = dish('Eiwitshake', 180, 30, 5, 4, 300);
const AVONDETEN = dish('Avondeten', 650, 45, 70, 18, 420);

/** Planning voor vandaag (alleen het avondeten, de rest is al gegeten) en de twee dagen erna. */
function demoPlanned(now: Date): PlannedMeal[] {
  const days: DemoDish[][] = [[AVONDETEN], [HAVERMOUT, BROODJES, KWARK, AVONDETEN], [HAVERMOUT, BROODJES, SHAKE, AVONDETEN]];
  return days.flatMap((meals, i) => {
    const date = toISODate(addDays(now, i));
    return meals.map((m, j) => ({ ...m, id: `demo-p-${date}-${j}`, date }));
  });
}

function demoWeights(now: Date): WeightEntry[] {
  const monday = startOfWeek(now);
  const weekly = [86.1, 85.8, 85.5, 85.2, 84.9, 84.6, 84.3, 84.0, 83.6, 83.2, 82.9];
  const weeklyFat = [21.4, 21.2, 21.0, 20.7, 20.4, 20.1, 19.9, 19.6, 19.4, 19.2, 19.0];
  const list: WeightEntry[] = weekly.map((kg, i) => {
    const d = addDays(monday, -7 * (weekly.length - i));
    return { id: `demo-w-${toISODate(d)}`, at: at(d, 7, 10).toISOString(), weightKg: kg, fatPct: weeklyFat[i], source: 'weegschaal' };
  });
  const days = (now.getDay() + 6) % 7 + 1; // maandag t/m vandaag
  for (let i = 0; i < days; i++) {
    const d = addDays(monday, i);
    const last = i === days - 1;
    const kg = last ? 82.4 : Math.round((82.8 - (0.4 * i) / Math.max(days - 1, 1)) * 10) / 10;
    list.push({
      id: `demo-w-${toISODate(d)}`, at: at(d, 7, 10).toISOString(), weightKg: kg, source: 'weegschaal',
      ...(last
        ? {
            fatPct: 18.6, muscleKg: 63.8, skeletalKg: 38.6, waterPct: 58.9, boneKg: 3.4, bmrKcal: 1840,
            segments: { armLeftKg: 3.6, armRightKg: 3.7, trunkKg: 28.9, legLeftKg: 10.2, legRightKg: 10.3 },
            fatSegments: { armLeftKg: 0.8, armRightKg: 0.8, trunkKg: 8, legLeftKg: 2.5, legRightKg: 2.5 },
            // Verzonnen weerstanden: romp, linkerarm, rechterarm, linkerbeen, rechterbeen op 20 en op 100 kHz.
            impedancesOhm: [25, 300, 295, 250, 245, 22, 270, 265.5, 225, 220.5],
          }
        : {}),
    });
  }
  return list;
}

const step = (kg: number) => Math.round(kg / 2.5) * 2.5;

function demoWorkouts(now: Date): Workout[] {
  const lifts: { routineId: string; offset: number; recentName: string; main: string; from: number; to: number; reps: number; accessory: string; accKg: number }[] = [
    { routineId: 'push-a', offset: -3, recentName: 'Push B', main: 'bankdrukken', from: 60, to: 70, reps: 8, accessory: 'schouderdrukken', accKg: 40 },
    { routineId: 'pull-a', offset: -2, recentName: 'Pull A', main: 'deadlift', from: 110, to: 130, reps: 5, accessory: 'barbell-row', accKg: 70 },
    { routineId: 'legs-a', offset: -1, recentName: 'Legs A', main: 'squat', from: 85, to: 100, reps: 5, accessory: 'romanian-deadlift', accKg: 80 },
  ];
  const out: Workout[] = [];
  // k = 0 zijn de drie dagen vóór vandaag, k = 1..11 de weken daarvoor.
  for (let k = 11; k >= 0; k--) {
    const progress = (11 - k) / 11;
    for (const l of lifts) {
      const day = addDays(now, l.offset - 7 * k);
      const start = at(day, 18, 0);
      const top = k === 0 ? l.to : step(l.from + (l.to - l.from) * progress);
      const sets: LoggedSet[] = [];
      const log = (exerciseId: string, weightKg: number, reps: number) =>
        sets.push({ exerciseId, weightKg, reps, doneAt: new Date(start.getTime() + (sets.length + 1) * 4 * 60000).toISOString() });
      log(l.main, step(top * 0.8), l.reps);
      log(l.main, top, l.reps);
      log(l.main, top, l.reps - 1);
      log(l.accessory, l.accKg, 10);
      log(l.accessory, l.accKg, 10);
      const routineId = l.routineId;
      const name = k === 0 ? l.recentName : seedRoutines.find((r) => r.id === routineId)!.name;
      out.push({
        id: `demo-t-${toISODate(day)}`,
        routineId: k === 0 && l.recentName === 'Push B' ? 'push-b' : routineId,
        name,
        startedAt: start.toISOString(),
        finishedAt: new Date(start.getTime() + 55 * 60000).toISOString(),
        sets,
      });
    }
  }
  return out;
}

const BED_OFFSETS = [23, 5, 40, 62, 18, 75, 33, 50, 12, 68, 27, 44, 9, 58];
const SLEEP_MIN = [415, 450, 390, 470, 430, 405, 480, 425, 440, 395, 460, 420, 445, 410];

function demoSleep(now: Date): SleepNight[] {
  const nights: SleepNight[] = [];
  for (let i = 27; i >= 0; i--) {
    const wakeDay = addDays(now, -i);
    let bed: Date;
    let wake: Date;
    if (i === 0) {
      bed = at(addDays(wakeDay, -1), 23, 38);
      wake = at(wakeDay, 6, 50);
    } else {
      bed = new Date(at(addDays(wakeDay, -1), 22, 45).getTime() + BED_OFFSETS[i % 14] * 60000);
      wake = new Date(bed.getTime() + SLEEP_MIN[i % 14] * 60000);
    }
    nights.push({
      date: toISODate(wakeDay), bedAt: bed.toISOString(), wakeAt: wake.toISOString(),
      minutes: sleepMinutes(bed.toISOString(), wake.toISOString()), source: 'health',
    });
  }
  return nights;
}

const RIDE_SIDE_M = 1500;
const RIDE_MS_PER_S = 5; // 18 km/u
const RIDE_STOP_AT_M = 2000;
const RIDE_STOP_S = 40;
const M_PER_DEG = 111320;

/** Een lus van 6 km op 18 km/u met één stop van 40 s, een punt per seconde, gebouwd zoals de rit zelf: via addFix. */
export function demoRide(start: Date): RidePoint[] {
  const lat0 = 52.0;
  const lon0 = 5.0;
  const perimeter = RIDE_SIDE_M * 4;
  // Afstand langs de rechthoek (tegen de klok in vanaf de zuidwesthoek) naar een positie in meters oost/noord.
  const pos = (d: number): [number, number] => {
    const s = RIDE_SIDE_M;
    if (d <= s) return [d, 0];
    if (d <= 2 * s) return [s, d - s];
    if (d <= 3 * s) return [3 * s - d, s];
    return [0, 4 * s - d];
  };
  const fix = (d: number, i: number, moving: boolean): Fix => {
    const [east, north] = pos(d);
    return {
      lat: lat0 + north / M_PER_DEG,
      lon: lon0 + east / (M_PER_DEG * Math.cos((lat0 * Math.PI) / 180)),
      t: start.getTime() + i * 1000,
      acc: 5,
      kmh: moving ? 18 : 0,
    };
  };
  let points: RidePoint[] = [];
  let i = 0;
  let d = 0;
  while (d <= perimeter) {
    points = addFix('fietsen', points, fix(d, i++, true));
    if (d === RIDE_STOP_AT_M) {
      for (let s = 0; s < RIDE_STOP_S; s++) points = addFix('fietsen', points, fix(d, i++, false));
    }
    d += RIDE_MS_PER_S;
  }
  return points;
}

const round = (n: number, d: number) => Math.round(n * 10 ** d) / 10 ** d;

/** De fietsrit van gisteren 17:00 als sessie, met de velden die een echte rit opslaat. */
function demoRideSession(now: Date): { session: CardioSession; points: RidePoint[] } {
  const start = at(addDays(now, -1), 17);
  const points = demoRide(start);
  const summary = summarize('fietsen', points, 75);
  const id = `demo-ride-${toISODate(start)}`;
  return {
    points,
    session: {
      id,
      at: start.toISOString(),
      kind: 'fietsen',
      intensity: summary.intensity,
      minutes: Math.max(1, Math.round(summary.movingSec / 60)),
      distanceKm: round(summary.distanceKm, 2),
      kcal: summary.kcal,
      movingSec: summary.movingSec,
      stoppedSec: summary.stoppedSec,
      maxKmh: round(summary.maxKmh, 1),
      splits: summary.splits,
      routeId: id,
    },
  };
}

/** Vult alle stores met de voorbeelddata uit de ontwerpen, relatief aan `now`. */
export function loadDemoData(now: Date): void {
  const current = useSettings.getState().settings;
  const ownProfile = current.profile.heightCm !== null && current.profile.birthYear !== null && current.profile.sex !== null;
  useSettings.setState({
    settings: {
      ...defaultSettings,
      onboarded: true,
      goalWeightKg: 80,
      profile: ownProfile ? current.profile : { heightCm: 183, birthYear: 1996, sex: 'm' },
      // De gekoppelde weegschaal, de ijking en Apple Health horen bij het toestel, niet bij de voorbeelddata.
      scale: current.scale,
      scaleReference: current.scaleReference,
      healthEnabled: current.healthEnabled,
    },
  });
  const ride = demoRideSession(now);
  useTraining.setState({ exercises: seedExercises, routines: seedRoutines, workouts: demoWorkouts(now), active: null, cardio: [ride.session], rides: [] });
  void saveRoute(ride.session.routeId!, ride.points);
  useNutrition.setState({
    entries: demoMeals(now), foods: [], dishes: [],
    supplements: DEMO_SUPPLEMENTS,
    supplementLog: { [toISODate(now)]: ['demo-s-creatine', 'demo-s-vitamine-d'] },
    planned: demoPlanned(now), groups: [],
  });
  useBody.setState({ weights: demoWeights(now), removedWeights: [] });
  useSleep.setState({ nights: demoSleep(now) });
}

/** Wist alle gegevens; instellingen, oefeningen en schema's gaan terug naar de standaard. */
export function clearAllData(): void {
  // Routes zijn locatiesporen en staan los van de stores: alle routes gaan weg, ook die geen sessie meer heeft.
  for (const c of useTraining.getState().cardio) if (c.routeId) void removeRoute(c.routeId);
  void removeAllRoutes();
  // Na een leesfout schreef een store niets meer weg; een bewuste nieuwe start mag dat wel.
  unlockFailedStores();
  useRide.setState({ ride: null });
  useSettings.setState({ settings: defaultSettings });
  useTraining.setState({ exercises: seedExercises, routines: seedRoutines, workouts: [], active: null, cardio: [], rides: [] });
  useNutrition.setState({ entries: [], foods: [], dishes: [], supplements: [], supplementLog: {}, planned: [], groups: [] });
  useBody.setState({ weights: [], removedWeights: [] });
  useSleep.setState({ nights: [] });
  useMedical.setState({ labs: [], planned: [], pressures: [], compounds: [], intakes: [] });
  flushRide();
}
