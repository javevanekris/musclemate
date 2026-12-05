import type { RideKind, SleepNight, WeightEntry, Workout } from '@/domain/types';

/** Uitkomst van toegang vragen: gegeven, geweigerd, of Apple Health bestaat hier niet (web, tests, geen HealthKit). */
export type HealthAccess = 'granted' | 'denied' | 'unavailable';

/** Schrijfrecht per soort gegevens, zoals iOS het meldt. Leesrechten houdt Apple geheim. */
export type HealthWriteState = 'authorized' | 'denied' | 'notDetermined';

/** Voor Diagnose: bestaat Apple Health, is er al om toestemming gevraagd en mag de app schrijven. */
export interface HealthStatus {
  available: boolean;
  /** needed: nog niet gevraagd; asked: het venster is al getoond; unknown: niet te bepalen. */
  request: 'needed' | 'asked' | 'unknown';
  write: { kind: 'workout' | 'bodyMass' | 'bodyFat'; state: HealthWriteState }[];
}

/** Een afgeronde wandel- of fietsrit voor Apple Health. */
export interface RideWorkout { kind: RideKind; start: Date; end: Date; distanceKm: number; kcal: number }

/** Apple Health. Alles blijft ook met de hand in te voeren; deze dienst is het gemak. */
export interface HealthService {
  /** True als Apple Health op dit toestel bestaat. */
  available(): Promise<boolean>;
  requestAccess(): Promise<HealthAccess>;
  /** Stappen op een dag; null als dat niet te lezen is. */
  steps(date: Date): Promise<number | null>;
  /** Actieve energie in kcal op een dag; null als dat niet te lezen is. */
  activeKcal(date: Date): Promise<number | null>;
  sleep(from: Date, to: Date): Promise<SleepNight[]>;
  weights(from: Date, to: Date): Promise<WeightEntry[]>;
  saveWorkout(workout: Workout): Promise<void>;
  saveRide(ride: RideWorkout): Promise<void>;
  saveWeight(entry: WeightEntry): Promise<void>;
  status(): Promise<HealthStatus>;
}
