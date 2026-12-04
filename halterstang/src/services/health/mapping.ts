import { addDays, toISODate } from '@/domain/dates';
import type { SleepNight, WeightEntry, Workout } from '@/domain/types';

/*
 * Vertaling tussen HealthKit-samples en de eigen typen. Puur en getest; index.ios.ts haalt alleen op en geeft door.
 */

/** HKCategoryValueSleepAnalysis. */
export const SLEEP = {
  inBed: 0,
  asleepUnspecified: 1,
  awake: 2,
  asleepCore: 3,
  asleepDeep: 4,
  asleepREM: 5,
} as const;

const ASLEEP: readonly number[] = [SLEEP.asleepUnspecified, SLEEP.asleepCore, SLEEP.asleepDeep, SLEEP.asleepREM];

/** Samples die minder dan een uur uit elkaar liggen horen bij dezelfde nacht (even uit bed). */
export const NIGHT_GAP_MS = 60 * 60000;
/** Korter dan dit is een dutje, geen nacht. */
export const MIN_NIGHT_MINUTES = 60;

export interface SleepSample {
  start: Date;
  end: Date;
  value: number;
}

type Span = { start: number; end: number };

function unionMinutes(spans: Span[]): number {
  const sorted = [...spans].sort((a, b) => a.start - b.start);
  let total = 0;
  let current: Span | null = null;
  for (const s of sorted) {
    if (current && s.start <= current.end) {
      current.end = Math.max(current.end, s.end);
    } else {
      if (current) total += current.end - current.start;
      current = { ...s };
    }
  }
  if (current) total += current.end - current.start;
  return Math.round(total / 60000);
}

/**
 * Slaapsamples naar nachten. Zonder horloge schrijft de iPhone alleen "in bed"; met horloge komen er slaapfases bij.
 * Per nacht: bedtijd en opstaan uit alle samples, minuten uit de slaap (zonder wakker) en anders uit de tijd in bed.
 * De datum is de dag van opstaan. Per datum telt de langste nacht; korter dan een uur telt niet.
 */
export function nightsFromSleep(samples: SleepSample[]): SleepNight[] {
  const usable = samples
    .filter((s) => (s.value === SLEEP.inBed || ASLEEP.includes(s.value)) && s.end.getTime() > s.start.getTime())
    .sort((a, b) => a.start.getTime() - b.start.getTime());

  const sessions: { start: number; end: number; samples: SleepSample[] }[] = [];
  for (const s of usable) {
    const last = sessions[sessions.length - 1];
    if (last && s.start.getTime() <= last.end + NIGHT_GAP_MS) {
      last.end = Math.max(last.end, s.end.getTime());
      last.samples.push(s);
    } else {
      sessions.push({ start: s.start.getTime(), end: s.end.getTime(), samples: [s] });
    }
  }

  const byDate = new Map<string, SleepNight>();
  for (const session of sessions) {
    const spans = (values: readonly number[]) =>
      session.samples.filter((s) => values.includes(s.value)).map((s) => ({ start: s.start.getTime(), end: s.end.getTime() }));
    const asleep = unionMinutes(spans(ASLEEP));
    const minutes = asleep > 0 ? asleep : unionMinutes(spans([SLEEP.inBed]));
    if (minutes < MIN_NIGHT_MINUTES) continue;
    const night: SleepNight = {
      date: toISODate(new Date(session.end)),
      bedAt: new Date(session.start).toISOString(),
      wakeAt: new Date(session.end).toISOString(),
      minutes,
      source: 'health',
    };
    const other = byDate.get(night.date);
    if (!other || night.minutes > other.minutes) byDate.set(night.date, night);
  }
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}

export interface MassSample {
  id: string;
  at: Date;
  kg: number;
}

export interface FatSample {
  at: Date;
  /** HealthKit geeft vetpercentage als fractie (0,186); een waarde boven 1 is al een percentage. */
  fraction: number;
}

/** Vet hoort bij een gewicht als het binnen een minuut gemeten is (zelfde weging). */
export const FAT_MATCH_MS = 60000;

const validFat = (pct: number) => Number.isFinite(pct) && pct >= 3 && pct <= 60;
const validKg = (kg: number) => Number.isFinite(kg) && kg >= 20 && kg <= 400;

/** Gewichten uit Apple Health, oud naar nieuw, met vetpercentage waar dat bij dezelfde weging hoort. */
export function weightsFromSamples(mass: MassSample[], fat: FatSample[]): WeightEntry[] {
  return mass
    .filter((m) => validKg(m.kg) && Number.isFinite(m.at.getTime()))
    .sort((a, b) => a.at.getTime() - b.at.getTime())
    .map((m) => {
      const near = fat
        .map((f) => ({ f, gap: Math.abs(f.at.getTime() - m.at.getTime()) }))
        .filter((x) => x.gap <= FAT_MATCH_MS)
        .sort((a, b) => a.gap - b.gap)[0]?.f;
      const pct = near ? Math.round((near.fraction <= 1 ? near.fraction * 100 : near.fraction) * 10) / 10 : null;
      const entry: WeightEntry = {
        id: `health-${m.id}`,
        at: m.at.toISOString(),
        weightKg: Math.round(m.kg * 100) / 100,
        source: 'health',
      };
      return pct !== null && validFat(pct) ? { ...entry, fatPct: pct } : entry;
    });
}

/** Van middernacht tot de volgende middernacht, lokale tijd. */
export function dayBounds(date: Date): { start: Date; end: Date } {
  return { start: addDays(date, 0), end: addDays(date, 1) };
}

/** Begin en einde van een afgeronde training, of null als die niet kloppen. */
export function workoutSpan(w: Workout): { start: Date; end: Date } | null {
  if (!w.finishedAt) return null;
  const start = new Date(w.startedAt);
  const end = new Date(w.finishedAt);
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || end.getTime() <= start.getTime()) return null;
  return { start, end };
}

/** Een gewicht zoals het naar Apple Health gaat: kg en vet als fractie (alleen een betrouwbaar percentage). */
export function healthWeight(e: Omit<WeightEntry, 'id'> & { id?: string }): { at: Date; kg: number; fatFraction: number | null } | null {
  const at = new Date(e.at);
  if (!Number.isFinite(at.getTime()) || !validKg(e.weightKg)) return null;
  const fatFraction = e.fatPct !== undefined && validFat(e.fatPct) ? Math.round(e.fatPct * 10) / 1000 : null;
  return { at, kg: e.weightKg, fatFraction };
}
