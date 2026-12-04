import { startOfWeek } from './dates';
import type { Pressure } from './types';

export const HIGH_SYSTOLIC = 140;
export const HIGH_DIASTOLIC = 90;
/** Een melding komt pas bij zoveel metingen in zoveel dagen: één hoge meting zegt weinig. */
export const ALERT_MIN_COUNT = 3;
export const ALERT_DAYS = 7;

/** Wat een meter kan aangeven; daarbuiten is het een typefout. */
export function plausiblePressure(systolic: number, diastolic: number): boolean {
  return systolic >= 60 && systolic <= 280 && diastolic >= 30 && diastolic <= 180 && systolic > diastolic;
}

export const plausiblePulse = (pulse: number): boolean => pulse >= 25 && pulse <= 250;

export type PressureAverage = { systolic: number; diastolic: number; pulse: number | null; count: number };

const mean = (values: number[]) => Math.round(values.reduce((sum, v) => sum + v, 0) / values.length);

/** Gemiddelde van een rij metingen, afgerond op hele getallen; null zonder metingen. */
export function averagePressure(list: Pressure[]): PressureAverage | null {
  if (list.length === 0) return null;
  const pulses = list.flatMap((p) => (p.pulse !== undefined ? [p.pulse] : []));
  return {
    systolic: mean(list.map((p) => p.systolic)),
    diastolic: mean(list.map((p) => p.diastolic)),
    pulse: pulses.length ? mean(pulses) : null,
    count: list.length,
  };
}

/** Gemiddelde over de laatste zeven dagen tot en met nu. */
export function recentAverage(pressures: Pressure[], now: Date, days = ALERT_DAYS): PressureAverage | null {
  const from = now.getTime() - days * 86400000;
  return averagePressure(
    pressures.filter((p) => {
      const t = Date.parse(p.at);
      return t > from && t <= now.getTime();
    }),
  );
}

export type PressureWeek = PressureAverage & { weekStart: Date };

/** Gemiddelde per week (maandag tot en met zondag), oudste eerst; weken zonder meting vallen weg. */
export function weeklyPressure(pressures: Pressure[]): PressureWeek[] {
  const weeks = new Map<number, Pressure[]>();
  for (const p of pressures) {
    const start = startOfWeek(new Date(p.at)).getTime();
    weeks.set(start, [...(weeks.get(start) ?? []), p]);
  }
  return [...weeks.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([start, list]) => ({ ...(averagePressure(list) as PressureAverage), weekStart: new Date(start) }));
}

export const isHigh = (p: { systolic: number; diastolic: number }): boolean =>
  p.systolic >= HIGH_SYSTOLIC || p.diastolic >= HIGH_DIASTOLIC;

/**
 * Herhaaldelijk te hoog: minstens drie metingen in de laatste zeven dagen met een gemiddelde van 140 of hoger, of een
 * onderdruk van 90 of hoger. Geeft dat gemiddelde terug, anders null.
 */
export function pressureAlert(pressures: Pressure[], now: Date): PressureAverage | null {
  const recent = recentAverage(pressures, now);
  return recent && recent.count >= ALERT_MIN_COUNT && isHigh(recent) ? recent : null;
}
