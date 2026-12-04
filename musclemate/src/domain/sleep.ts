import type { ISODateTime, SleepNight } from './types';

export function sleepMinutes(bedAt: ISODateTime, wakeAt: ISODateTime): number {
  return Math.round((new Date(wakeAt).getTime() - new Date(bedAt).getTime()) / 60000);
}

export function averageMinutes(nights: SleepNight[]): number {
  if (nights.length === 0) return 0;
  return Math.round(nights.reduce((sum, n) => sum + n.minutes, 0) / nights.length);
}
