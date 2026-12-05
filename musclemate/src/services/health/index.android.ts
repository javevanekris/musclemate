// Android: Health Connect via react-native-health-connect. Apps als Samsung Health, Google Fit of een weegschaal-app
// zetten stappen, energie, slaap en gewicht in Health Connect; deze dienst leest daar. Niet uitgevoerd in tests (jest
// en web gebruiken index.ts). De vertaling zit in mapping.ts en connectMapping.ts en is getest. Alles blijft op het
// toestel.
import {
  ExerciseType,
  SdkAvailabilityStatus,
  aggregateRecord,
  getGrantedPermissions,
  getSdkStatus,
  initialize,
  insertRecords,
  readRecords,
  requestPermission,
} from 'react-native-health-connect';
import type { Permission, ReadRecordsOptions, RecordResult, RecordType } from 'react-native-health-connect';

import { sleepSamplesFromSessions } from './connectMapping';
import { injectable } from './injectable';
import { dayBounds, healthWeight, nightsFromSleep, weightsFromSamples, workoutSpan } from './mapping';
import type { HealthService, HealthStatus, HealthWriteState } from './types';

const READ: Permission[] = [
  { accessType: 'read', recordType: 'Steps' },
  { accessType: 'read', recordType: 'ActiveCaloriesBurned' },
  { accessType: 'read', recordType: 'SleepSession' },
  { accessType: 'read', recordType: 'Weight' },
  { accessType: 'read', recordType: 'BodyFat' },
];
// Zonder deze toestemming geeft Health Connect alleen de laatste 30 dagen voor de eerste koppeling.
const HISTORY = { accessType: 'read', recordType: 'ReadHealthDataHistory' } as const;
const WRITE: Permission[] = [
  { accessType: 'write', recordType: 'ExerciseSession' },
  { accessType: 'write', recordType: 'Weight' },
  { accessType: 'write', recordType: 'BodyFat' },
];

type Granted = { accessType: string; recordType: string }[];

async function available(): Promise<boolean> {
  try {
    return (await getSdkStatus()) === SdkAvailabilityStatus.SDK_AVAILABLE;
  } catch {
    return false;
  }
}

// Health Connect moet per app-start één keer geïnitialiseerd worden voordat er iets gelezen wordt.
let started: Promise<boolean> | null = null;
function ready(): Promise<boolean> {
  started ??= (async () => ((await available()) ? initialize().catch(() => false) : false))();
  return started.then((ok) => {
    if (!ok) started = null;
    return ok;
  });
}

async function granted(): Promise<Granted> {
  if (!(await ready())) return [];
  try {
    return (await getGrantedPermissions()) as Granted;
  } catch {
    return [];
  }
}

const has = (list: Granted, accessType: string, recordType: string) =>
  list.some((p) => p.accessType === accessType && p.recordType === recordType);

const writeState = (list: Granted, recordType: string): HealthWriteState =>
  has(list, 'write', recordType) ? 'authorized' : list.length > 0 ? 'denied' : 'notDetermined';

const range = (from: Date, to: Date) => ({ operator: 'between' as const, startTime: from.toISOString(), endTime: to.toISOString() });

/** Health Connect geeft resultaten per pagina; dit leest ze allemaal, met een grens tegen een eindeloze lus. */
const MAX_PAGES = 50;
async function readAll<T extends RecordType>(recordType: T, options: ReadRecordsOptions): Promise<RecordResult<T>[]> {
  const out: RecordResult<T>[] = [];
  let pageToken: string | undefined;
  for (let page = 0; page < MAX_PAGES; page++) {
    const result = await readRecords(recordType, { ...options, pageToken });
    out.push(...result.records);
    if (!result.pageToken || result.pageToken === pageToken) break;
    pageToken = result.pageToken;
  }
  return out;
}

const real: HealthService = {
  available,

  requestAccess: async () => {
    if (!(await ready())) return 'unavailable';
    try {
      const given = (await requestPermission([...READ, ...WRITE, HISTORY])) as Granted;
      return given.some((p) => p.accessType === 'read') ? 'granted' : 'denied';
    } catch {
      return 'denied';
    }
  },

  steps: async (date) => {
    if (!has(await granted(), 'read', 'Steps')) return null;
    try {
      const { start, end } = dayBounds(date);
      const r = await aggregateRecord({ recordType: 'Steps', timeRangeFilter: range(start, end) });
      return Number.isFinite(r.COUNT_TOTAL) ? Math.round(r.COUNT_TOTAL) : null;
    } catch {
      return null;
    }
  },

  activeKcal: async (date) => {
    if (!has(await granted(), 'read', 'ActiveCaloriesBurned')) return null;
    try {
      const { start, end } = dayBounds(date);
      const r = await aggregateRecord({ recordType: 'ActiveCaloriesBurned', timeRangeFilter: range(start, end) });
      const kcal = r.ACTIVE_CALORIES_TOTAL?.inKilocalories;
      return kcal !== undefined && Number.isFinite(kcal) ? Math.round(kcal) : null;
    } catch {
      return null;
    }
  },

  sleep: async (from, to) => {
    if (!has(await granted(), 'read', 'SleepSession')) return [];
    try {
      const records = await readAll('SleepSession', { timeRangeFilter: range(from, to), ascendingOrder: true });
      return nightsFromSleep(sleepSamplesFromSessions(records));
    } catch {
      return [];
    }
  },

  weights: async (from, to) => {
    const list = await granted();
    if (!has(list, 'read', 'Weight')) return [];
    try {
      const filter = { timeRangeFilter: range(from, to), ascendingOrder: true };
      const [mass, fat] = await Promise.all([
        readAll('Weight', filter),
        has(list, 'read', 'BodyFat') ? readAll('BodyFat', filter).catch(() => []) : [],
      ]);
      return weightsFromSamples(
        mass.map((m) => ({ id: m.metadata?.id ?? m.time, at: new Date(m.time), kg: m.weight.inKilograms })),
        fat.map((f) => ({ at: new Date(f.time), fraction: f.percentage })),
      );
    } catch {
      return [];
    }
  },

  saveWorkout: async (workout) => {
    const span = workoutSpan(workout);
    if (!span || !has(await granted(), 'write', 'ExerciseSession')) return;
    try {
      await insertRecords([
        {
          recordType: 'ExerciseSession',
          exerciseType: ExerciseType.STRENGTH_TRAINING,
          title: 'Krachttraining',
          startTime: span.start.toISOString(),
          endTime: span.end.toISOString(),
        },
      ]);
    } catch {
      // Schrijven is een gemak; de training staat al in de app.
    }
  },

  saveRide: async (ride) => {
    if (!has(await granted(), 'write', 'ExerciseSession')) return;
    try {
      // Alleen de sessie zelf. Afstand en kcal apart wegschrijven zou de energie van een horloge dubbel tellen.
      const biking = ride.kind === 'fietsen';
      await insertRecords([
        {
          recordType: 'ExerciseSession',
          exerciseType: biking ? ExerciseType.BIKING : ExerciseType.WALKING,
          title: biking ? 'Fietsrit' : 'Wandeling',
          startTime: ride.start.toISOString(),
          endTime: ride.end.toISOString(),
        },
      ]);
    } catch {
      // Schrijven is een gemak; de rit staat al in de app.
    }
  },

  saveWeight: async (entry) => {
    const w = entry.source === 'health' ? null : healthWeight(entry);
    if (!w) return;
    const list = await granted();
    try {
      const time = w.at.toISOString();
      if (has(list, 'write', 'Weight')) {
        await insertRecords([{ recordType: 'Weight', time, weight: { value: w.kg, unit: 'kilograms' } }]);
      }
      if (w.fatFraction !== null && has(list, 'write', 'BodyFat')) {
        await insertRecords([{ recordType: 'BodyFat', time, percentage: Math.round(w.fatFraction * 1000) / 10 }]);
      }
    } catch {
      // Het gewicht staat al in de app.
    }
  },

  status: async (): Promise<HealthStatus> => {
    if (!(await available())) return { available: false, request: 'unknown', write: [] };
    const list = await granted();
    return {
      available: true,
      request: list.length > 0 ? 'asked' : 'needed',
      write: [
        { kind: 'workout', state: writeState(list, 'ExerciseSession') },
        { kind: 'bodyMass', state: writeState(list, 'Weight') },
        { kind: 'bodyFat', state: writeState(list, 'BodyFat') },
      ],
    };
  },
};

const slot = injectable(real);

export const health: HealthService = slot.service;
/** Alleen voor tests: vervangt de dienst; null zet de standaard terug. */
export const setHealth = slot.set;
export type { HealthAccess, HealthService, HealthStatus, HealthWriteState } from './types';
