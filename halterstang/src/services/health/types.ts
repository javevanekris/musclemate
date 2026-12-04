import type { SleepNight, WeightEntry, Workout } from '@/domain/types';

/** Uitkomst van toegang vragen: gegeven, geweigerd, of Apple Health bestaat hier niet (web, tests, geen HealthKit). */
export type HealthAccess = 'granted' | 'denied' | 'unavailable';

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
  saveWeight(entry: WeightEntry): Promise<void>;
}
