import { SLEEP, type SleepSample } from './mapping';

/*
 * Vertaling van Health Connect (Android) naar de slaapsamples van mapping.ts. Puur en getest; index.android.ts haalt
 * alleen op en geeft door. Samsung Health zet de slaap van een Galaxy Watch in Health Connect als SleepSession met
 * fases; zonder horloge is er alleen de sessie zelf.
 */

/** SleepStageType van Health Connect. */
export const HC_STAGE = {
  unknown: 0,
  awake: 1,
  sleeping: 2,
  outOfBed: 3,
  light: 4,
  deep: 5,
  rem: 6,
} as const;

/** Health Connect-fase naar de HealthKit-waarde die nightsFromSleep kent; null telt niet mee. */
export function stageValue(stage: number): number | null {
  switch (stage) {
    case HC_STAGE.awake:
      return SLEEP.awake;
    case HC_STAGE.sleeping:
      return SLEEP.asleepUnspecified;
    case HC_STAGE.light:
      return SLEEP.asleepCore;
    case HC_STAGE.deep:
      return SLEEP.asleepDeep;
    case HC_STAGE.rem:
      return SLEEP.asleepREM;
    default:
      return null;
  }
}

export interface ConnectSleepSession {
  startTime: string;
  endTime: string;
  stages?: { startTime: string; endTime: string; stage: number }[];
}

/**
 * Elke sessie wordt "in bed" over de hele duur, en elke fase een eigen sample. Zo rekent nightsFromSleep met de fases
 * als die er zijn (horloge) en anders met de sessie.
 */
export function sleepSamplesFromSessions(sessions: ConnectSleepSession[]): SleepSample[] {
  const out: SleepSample[] = [];
  for (const s of sessions) {
    const start = new Date(s.startTime);
    const end = new Date(s.endTime);
    if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime())) continue;
    out.push({ start, end, value: SLEEP.inBed });
    for (const st of s.stages ?? []) {
      const value = stageValue(st.stage);
      if (value === null) continue;
      const a = new Date(st.startTime);
      const b = new Date(st.endTime);
      if (Number.isFinite(a.getTime()) && Number.isFinite(b.getTime())) out.push({ start: a, end: b, value });
    }
  }
  return out;
}
