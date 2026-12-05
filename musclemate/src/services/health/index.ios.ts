// iPhone: Apple Health via @kingstinct/react-native-healthkit. Niet uitgevoerd in tests (jest en web gebruiken
// index.ts). Hier staat alleen ophalen en wegschrijven; de vertaling zit in mapping.ts en is getest.
// Alles blijft op het toestel: HealthKit is lokaal en deze module doet geen netwerkverzoeken.
import {
  AuthorizationRequestStatus,
  AuthorizationStatus,
  WorkoutActivityType,
  authorizationStatusFor,
  getRequestStatusForAuthorization,
  isHealthDataAvailable,
  queryCategorySamples,
  queryQuantitySamples,
  queryStatisticsForQuantity,
  requestAuthorization,
  saveQuantitySample,
  saveWorkoutSample,
} from '@kingstinct/react-native-healthkit';

import { injectable } from './injectable';
import { dayBounds, healthWeight, nightsFromSleep, weightsFromSamples, workoutSpan } from './mapping';
import type { HealthService, HealthStatus, HealthWriteState } from './types';

const STEPS = 'HKQuantityTypeIdentifierStepCount';
const ACTIVE = 'HKQuantityTypeIdentifierActiveEnergyBurned';
const MASS = 'HKQuantityTypeIdentifierBodyMass';
const FAT = 'HKQuantityTypeIdentifierBodyFatPercentage';
const SLEEP_TYPE = 'HKCategoryTypeIdentifierSleepAnalysis';
const WORKOUT = 'HKWorkoutTypeIdentifier';

const AUTH = {
  toRead: [STEPS, ACTIVE, SLEEP_TYPE, MASS, FAT],
  toShare: [WORKOUT, MASS, FAT],
} as const;

function available(): boolean {
  try {
    return isHealthDataAvailable();
  } catch {
    return false;
  }
}

// Lezen voordat om toestemming is gevraagd laat de app vastlopen (README van de bibliotheek). Daarom pas lezen als
// iOS zegt dat vragen niet meer nodig is. Eenmaal zo blijft het zo, dus dat wordt onthouden.
let asked = false;
async function ready(): Promise<boolean> {
  if (asked) return true;
  if (!available()) return false;
  try {
    asked = (await getRequestStatusForAuthorization(AUTH)) === AuthorizationRequestStatus.unnecessary;
  } catch {
    asked = false;
  }
  return asked;
}

function writeState(type: typeof WORKOUT | typeof MASS | typeof FAT): HealthWriteState {
  try {
    const s = authorizationStatusFor(type);
    if (s === AuthorizationStatus.sharingAuthorized) return 'authorized';
    if (s === AuthorizationStatus.sharingDenied) return 'denied';
    return 'notDetermined';
  } catch {
    return 'notDetermined';
  }
}

async function daySum(type: typeof STEPS | typeof ACTIVE, unit: 'count' | 'kcal', date: Date): Promise<number | null> {
  if (!(await ready())) return null;
  try {
    const { start, end } = dayBounds(date);
    const r = await queryStatisticsForQuantity(type, ['cumulativeSum'], {
      filter: { date: { startDate: start, endDate: end } },
      unit,
    });
    const value = r.sumQuantity?.quantity;
    return value !== undefined && Number.isFinite(value) ? Math.round(value) : null;
  } catch {
    return null;
  }
}

const real: HealthService = {
  available: async () => available(),

  requestAccess: async () => {
    if (!available()) return 'unavailable';
    try {
      // true betekent dat het venster is afgehandeld; welke leesrechten zijn gegeven houdt Apple geheim.
      const done = await requestAuthorization(AUTH);
      asked = false;
      return done && (await ready()) ? 'granted' : 'denied';
    } catch {
      return 'denied';
    }
  },

  steps: (date) => daySum(STEPS, 'count', date),
  activeKcal: (date) => daySum(ACTIVE, 'kcal', date),

  sleep: async (from, to) => {
    if (!(await ready())) return [];
    try {
      const samples = await queryCategorySamples(SLEEP_TYPE, {
        limit: 0,
        ascending: true,
        filter: { date: { startDate: from, endDate: to } },
      });
      return nightsFromSleep(samples.map((s) => ({ start: s.startDate, end: s.endDate, value: Number(s.value) })));
    } catch {
      return [];
    }
  },

  weights: async (from, to) => {
    if (!(await ready())) return [];
    try {
      const filter = { date: { startDate: from, endDate: to } };
      const [mass, fat] = await Promise.all([
        queryQuantitySamples(MASS, { limit: 0, ascending: true, unit: 'kg', filter }),
        queryQuantitySamples(FAT, { limit: 0, ascending: true, unit: '%', filter }).catch(() => []),
      ]);
      return weightsFromSamples(
        mass.map((m) => ({ id: m.uuid, at: m.startDate, kg: m.quantity })),
        fat.map((f) => ({ at: f.startDate, fraction: f.quantity })),
      );
    } catch {
      return [];
    }
  },

  saveWorkout: async (workout) => {
    const span = workoutSpan(workout);
    if (!span || !(await ready()) || writeState(WORKOUT) !== 'authorized') return;
    try {
      await saveWorkoutSample(WorkoutActivityType.traditionalStrengthTraining, [], span.start, span.end);
    } catch {
      // Schrijven is een gemak; de training staat al in de app.
    }
  },

  saveRide: async (ride) => {
    if (!(await ready()) || writeState(WORKOUT) !== 'authorized') return;
    try {
      // Afstand en energie gaan als totalen mee op de workout zelf (meter en kcal). Dat vraagt geen schrijfrecht
      // op de losse hoeveelheden, dus toShare blijft zoals het was.
      const type = ride.kind === 'fietsen' ? WorkoutActivityType.cycling : WorkoutActivityType.walking;
      await saveWorkoutSample(type, [], ride.start, ride.end, {
        distance: Math.round(ride.distanceKm * 1000),
        energyBurned: Math.round(ride.kcal),
      });
    } catch {
      // Schrijven is een gemak; de rit staat al in de app.
    }
  },

  saveWeight: async (entry) => {
    const w = entry.source === 'health' ? null : healthWeight(entry);
    if (!w || !(await ready())) return;
    try {
      if (writeState(MASS) === 'authorized') await saveQuantitySample(MASS, 'kg', w.kg, w.at, w.at);
      if (w.fatFraction !== null && writeState(FAT) === 'authorized') {
        await saveQuantitySample(FAT, '%', w.fatFraction, w.at, w.at);
      }
    } catch {
      // Het gewicht staat al in de app.
    }
  },

  status: async (): Promise<HealthStatus> => {
    if (!available()) return { available: false, request: 'unknown', write: [] };
    let request: HealthStatus['request'] = 'unknown';
    try {
      const s = await getRequestStatusForAuthorization(AUTH);
      request = s === AuthorizationRequestStatus.unnecessary ? 'asked' : s === AuthorizationRequestStatus.shouldRequest ? 'needed' : 'unknown';
    } catch {
      request = 'unknown';
    }
    return {
      available: true,
      request,
      write: [
        { kind: 'workout', state: writeState(WORKOUT) },
        { kind: 'bodyMass', state: writeState(MASS) },
        { kind: 'bodyFat', state: writeState(FAT) },
      ],
    };
  },
};

const slot = injectable(real);

export const health: HealthService = slot.service;
/** Alleen voor tests: vervangt de dienst; null zet de standaard terug. */
export const setHealth = slot.set;
export type { HealthAccess, HealthService, RideWorkout, HealthStatus, HealthWriteState } from './types';
