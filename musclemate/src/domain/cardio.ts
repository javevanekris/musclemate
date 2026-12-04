import { addDays, startOfWeek, toISODate } from './dates';
import type { CardioBlock, CardioKind, CardioSession, Intensity, ISODateTime, LoggedSet, RoutineItem, Workout } from './types';

/*
 * Verbruik bij cardio: MET maal lichaamsgewicht maal uren. De MET-waarden komen uit het Compendium of Physical
 * Activities (Ainsworth e.a., 2011), afgerond per soort en intensiteit. Het blijft een schatting: een hartslagmeter
 * of het apparaat zelf weet het beter, daarom mag je de kcal ook zelf invullen.
 */
export const CARDIO: { kind: CardioKind; label: string; met: Record<Intensity, number> }[] = [
  { kind: 'wandelen', label: 'Wandelen', met: { rustig: 2.8, gemiddeld: 3.5, zwaar: 5 } },
  { kind: 'hardlopen', label: 'Hardlopen', met: { rustig: 7, gemiddeld: 9.8, zwaar: 11.8 } },
  { kind: 'fietsen', label: 'Fietsen', met: { rustig: 4, gemiddeld: 6.8, zwaar: 10 } },
  { kind: 'roeien', label: 'Roeien', met: { rustig: 4.8, gemiddeld: 7, zwaar: 8.5 } },
  { kind: 'crosstrainer', label: 'Crosstrainer', met: { rustig: 4, gemiddeld: 5, zwaar: 7 } },
  { kind: 'zwemmen', label: 'Zwemmen', met: { rustig: 5.8, gemiddeld: 7, zwaar: 9.8 } },
  { kind: 'traplopen', label: 'Traplopen', met: { rustig: 4, gemiddeld: 6.5, zwaar: 9 } },
  { kind: 'anders', label: 'Anders', met: { rustig: 4, gemiddeld: 6, zwaar: 8 } },
];

export const INTENSITIES: { intensity: Intensity; label: string }[] = [
  { intensity: 'rustig', label: 'Rustig' },
  { intensity: 'gemiddeld', label: 'Gemiddeld' },
  { intensity: 'zwaar', label: 'Zwaar' },
];

/** Gewicht voor de schatting als er nog geen meting is. */
export const FALLBACK_WEIGHT_KG = 75;
/** Cardio zonder logboek (alleen minuten per week bekend) rekent met deze MET. */
export const GENERIC_CARDIO_MET = 7;
/** Het venster voor het gemiddelde in de kcal-calculator. */
export const AVERAGE_DAYS = 28;

/** Cardio in een schema begint op een kwartier. */
export const DEFAULT_CARDIO_MIN = 15;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Cardio met het moment erbij, en of het meetelt voor het weekdoel. */
export type CardioEntry = CardioBlock & { at: ISODateTime; counts: boolean };

export const isCardioItem = (item: RoutineItem): boolean => item.minutes !== undefined;

/** Minuten cardio in een rij sets. */
export function cardioMinutes(sets: LoggedSet[]): number {
  return sets.reduce((sum, s) => sum + (s.cardio?.minutes ?? 0), 0);
}

/**
 * Alle cardio op één rij: de blokken uit trainingen en de losse ritten. Cardio in een training telt altijd mee voor
 * het weekdoel; een rit alleen als ze niet als korte rit is gelogd.
 */
export function cardioEntries(workouts: Workout[], sessions: CardioSession[]): CardioEntry[] {
  const fromWorkouts = workouts.flatMap((w) =>
    w.sets.flatMap((s) => (s.cardio ? [{ ...s.cardio, at: s.doneAt, counts: true }] : [])),
  );
  const loose = sessions.map(({ kind, intensity, minutes, distanceKm, kcal, at, counts }) => ({
    kind, intensity, minutes, ...(distanceKm !== undefined ? { distanceKm } : {}), kcal, at, counts: counts !== false,
  }));
  return [...fromWorkouts, ...loose].sort((a, b) => a.at.localeCompare(b.at));
}

export function cardioLabel(kind: CardioKind): string {
  return CARDIO.find((c) => c.kind === kind)?.label ?? 'Cardio';
}

export function metFor(kind: CardioKind, intensity: Intensity): number {
  return (CARDIO.find((c) => c.kind === kind) ?? CARDIO[CARDIO.length - 1]).met[intensity];
}

/** Verbruik tijdens de sessie in hele kcal, inclusief wat je in rust ook had verbruikt. */
export function cardioKcal(kind: CardioKind, intensity: Intensity, minutes: number, weightKg: number): number {
  return Math.round((metFor(kind, intensity) * weightKg * minutes) / 60);
}

/**
 * Het deel van het verbruik dat bovenop rust komt: (MET - 1) / MET. De calculator telt alleen dit deel op, want het
 * rustverbruik van dat uur zit al in de dag.
 */
export function netShare(met: number): number {
  return met > 1 ? (met - 1) / met : 0;
}

export type CardioWeek = { minutes: number; otherMinutes: number; kcal: number };

/**
 * Cardio in de week (maandag tot en met zondag) van `now`: `minutes` telt mee voor het weekdoel, `otherMinutes` zijn
 * de korte ritten die er los van staan. `kcal` is alles samen.
 */
export function cardioWeek(entries: CardioEntry[], now: Date): CardioWeek {
  const from = toISODate(startOfWeek(now));
  const to = toISODate(addDays(startOfWeek(now), 7));
  const week = entries.filter((s) => {
    const day = toISODate(new Date(s.at));
    return day >= from && day < to;
  });
  return {
    minutes: week.reduce((a, s) => a + (s.counts ? s.minutes : 0), 0),
    otherMinutes: week.reduce((a, s) => a + (s.counts ? 0 : s.minutes), 0),
    kcal: week.reduce((a, s) => a + s.kcal, 0),
  };
}

/**
 * Gemiddelde cardio uit het logboek van de laatste vier weken, of null als daar niets in staat. Wie pas kort logt
 * krijgt het gemiddelde over de tijd sinds de eerste sessie (minstens een week), zodat één sessie van gisteren niet
 * over vier weken wordt uitgesmeerd.
 */
export function cardioAverage(
  sessions: (CardioBlock & { at: ISODateTime })[],
  now: Date,
): { minutesPerWeek: number; netKcalPerDay: number } | null {
  const end = now.getTime();
  const recent = sessions.filter((s) => {
    const at = new Date(s.at).getTime();
    return at <= end && at > end - AVERAGE_DAYS * DAY_MS;
  });
  if (recent.length === 0) return null;
  const first = Math.min(...recent.map((s) => new Date(s.at).getTime()));
  const days = Math.min(AVERAGE_DAYS, Math.max(7, Math.ceil((end - first) / DAY_MS)));
  const minutes = recent.reduce((a, s) => a + s.minutes, 0);
  const net = recent.reduce((a, s) => a + s.kcal * netShare(metFor(s.kind, s.intensity)), 0);
  return { minutesPerWeek: Math.round((minutes / days) * 7), netKcalPerDay: Math.round(net / days) };
}

/** Cardio per dag uit alleen minuten per week, voor wie nog geen logboek heeft. */
export function genericCardioPerDay(minutesPerWeek: number, weightKg: number): number {
  return Math.round(((GENERIC_CARDIO_MET - 1) * weightKg * minutesPerWeek) / 60 / 7);
}
