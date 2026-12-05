// Rekenwerk voor een gps-rit: punten filteren, gladde snelheid, automatisch pauzeren, tussentijden en kcal.
// Puur: de rit is een rij punten, alle getallen (ook de live waarden) komen uit summarize.
import type { Fix, Intensity, RideKind } from './types';

/** Een punt met een slechtere nauwkeurigheid (m) telt niet mee. */
export const ACCURACY_M = 30;
/** Tot hier "GPS goed", daarboven "GPS zwak". */
export const GOOD_ACCURACY_M = 20;
/** Een rechte snelheid boven dit is een gps-sprong. */
export const JUMP_KMH: Record<RideKind, number> = { fietsen: 60, wandelen: 15 };
/** Gladde snelheid onder dit is stilstand. */
export const STOP_KMH: Record<RideKind, number> = { fietsen: 3, wandelen: 1 };
/** Zo lang moet de snelheid onder de drempel blijven voor het stilstand heet. */
export const STOP_AFTER_MS = 5000;
/** Venster van de gladde snelheid. */
export const SMOOTH_MS = 10000;
/** Langer dan dit zonder bruikbaar punt is een gat. */
export const GAP_MS = 15000;

/** Een punt dat meetelt. brk: eerste punt na een handmatige pauze of na een gps-gat; de lijn springt daar. */
export interface RidePoint extends Fix { brk?: 'pauze' | 'gat' }
/** km is 1, of de lengte van de deel-km als laatste. */
export interface Split { km: number; sec: number }
export type RideMotion = 'rijdt' | 'stil';
export type GpsQuality = 'zoeken' | 'goed' | 'zwak' | 'geen';
export interface RideSummary {
  distanceKm: number; movingSec: number; stoppedSec: number;
  avgKmh: number; maxKmh: number; kmhNow: number; motion: RideMotion;
  kcal: number; intensity: Intensity; splits: Split[];
}

const EARTH_R = 6371000;
const rad = (deg: number) => (deg * Math.PI) / 180;

/** Haversine in meters. */
export function distanceM(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Rechte snelheid tussen twee punten in km/u; 0 als de tijd niet loopt. */
function straightKmh(a: Fix, b: Fix): number {
  const dt = b.t - a.t;
  return dt > 0 ? (distanceM(a, b) / (dt / 1000)) * 3.6 : 0;
}

/**
 * Voegt een punt toe als het meetelt; anders komt dezelfde array terug.
 * afterPause: de aanroeper blijft `true` meegeven tot een punt is aangenomen, want een afgewezen punt geeft dezelfde array terug.
 */
export function addFix(kind: RideKind, points: RidePoint[], fix: Fix, afterPause = false): RidePoint[] {
  if (fix.acc > ACCURACY_M) return points;
  const last = points[points.length - 1];
  if (!last) return [{ ...fix }];
  let brk: RidePoint['brk'];
  if (fix.t - last.t > GAP_MS) {
    brk = 'gat';
  } else if (fix.t <= last.t || straightKmh(last, fix) > JUMP_KMH[kind]) {
    return points;
  }
  if (afterPause) brk = 'pauze';
  return [...points, brk ? { ...fix, brk } : { ...fix }];
}

/** Gladde snelheid bij punt i, met de tijd die het venster beslaat (kort aan het begin van een segment). */
function smooth(points: RidePoint[], i: number): { kmh: number; spanMs: number } {
  const end = points[i];
  let j = i;
  while (j > 0 && !points[j].brk && points[j - 1].t >= end.t - SMOOTH_MS) j--;
  const win = points.slice(j, i + 1);
  const spanMs = end.t - win[0].t;
  if (win.every((p) => p.kmh !== null)) return { kmh: win.reduce((sum, p) => sum + (p.kmh as number), 0) / win.length, spanMs };
  return { kmh: win.length < 2 ? 0 : straightKmh(win[0], end), spanMs };
}

/** Gladde snelheid bij punt i: gemiddelde over de laatste SMOOTH_MS, binnen hetzelfde segment. */
export function smoothKmh(points: RidePoint[], i: number): number {
  return smooth(points, i).kmh;
}

const WALK_MET: [number, number][] = [[3.2, 2.8], [4.0, 3.0], [4.8, 3.5], [5.6, 4.3], [6.4, 5.0], [7.2, 7.0], [8.0, 8.3]];

/** MET uit het Compendium of Physical Activities (Ainsworth e.a., 2011). Wandelen lineair, fietsen in banden. */
export function rideMet(kind: RideKind, kmh: number): number {
  if (kind === 'fietsen') {
    if (kmh < 16) return 4.0;
    if (kmh < 19) return 6.8;
    if (kmh < 22) return 8.0;
    if (kmh < 25) return 10.0;
    if (kmh <= 32) return 12.0;
    return 15.8;
  }
  if (kmh < WALK_MET[0][0]) return 2.0;
  for (let i = 1; i < WALK_MET.length; i++) {
    const [v0, m0] = WALK_MET[i - 1];
    const [v1, m1] = WALK_MET[i];
    if (kmh < v1) return m0 + ((kmh - v0) / (v1 - v0)) * (m1 - m0);
  }
  return WALK_MET[WALK_MET.length - 1][1];
}

export function rideIntensity(kind: RideKind, avgKmh: number): Intensity {
  const [low, high] = kind === 'fietsen' ? [16, 22] : [4, 6];
  if (avgKmh < low) return 'rustig';
  return avgKmh < high ? 'gemiddeld' : 'zwaar';
}

export function splitKmh(s: Split): number {
  return s.sec > 0 ? s.km / (s.sec / 3600) : 0;
}

/** Index van de snelste volle kilometer, of null zonder volle kilometer. */
export function fastestSplit(splits: Split[]): number | null {
  let best: number | null = null;
  splits.forEach((s, i) => {
    if (s.km === 1 && (best === null || splitKmh(s) > splitKmh(splits[best as number]))) best = i;
  });
  return best;
}

/** Splitst de punten bij elk brk, zodat een lijn op de kaart daar springt. */
export function segments(points: RidePoint[]): RidePoint[][] {
  const out: RidePoint[][] = [];
  for (const p of points) {
    if (p.brk || out.length === 0) out.push([p]);
    else out[out.length - 1].push(p);
  }
  return out;
}

/** Voor het tekenen: punten dichter dan dit (m) bij het vorige getekende punt vallen weg. */
export const DISPLAY_MIN_M = 5;

/** Stand van een uitdunning, om bij nieuwe punten door te kunnen gaan: kept zijn de bewaarde punten, seen het aantal bekeken. */
export interface Thinned { kept: RidePoint[]; seen: number }

/**
 * Dunt een lijn uit voor de kaart: elk punt dat minder dan minM van het vorige bewaarde punt ligt valt weg.
 * Met prev gaat het verder bij de punten die erna kwamen (dezelfde lijn, alleen langer geworden). Het laatste
 * punt hoort er voor de tekening altijd bij; zie withTail. Alleen voor weergave: afstand en tijden gebruiken alle punten.
 */
export function thinPoints(points: RidePoint[], minM: number = DISPLAY_MIN_M, prev?: Thinned): Thinned {
  const kept = prev ? prev.kept.slice() : [];
  for (let i = prev ? prev.seen : 0; i < points.length; i++) {
    const p = points[i];
    const before = kept[kept.length - 1];
    if (!before || distanceM(before, p) >= minM) kept.push(p);
  }
  return { kept, seen: points.length };
}

/** De uitgedunde lijn met het laatste echte punt erbij, zodat de lijn tot je plek loopt. */
export function withTail(thinned: Thinned, points: RidePoint[]): RidePoint[] {
  const last = points[points.length - 1];
  return last && thinned.kept[thinned.kept.length - 1] !== last ? [...thinned.kept, last] : thinned.kept;
}

/** rec: telt mee voor de snelste snelheid (alleen een gladde snelheid over een vol genoeg venster). */
interface Piece { ms: number; m: number; kcal: number; s: number; rec: boolean }

export function summarize(kind: RideKind, points: RidePoint[], weightKg: number): RideSummary {
  const stopKmh = STOP_KMH[kind];
  let movingMs = 0;
  let stoppedMs = 0;
  let meters = 0;
  let kcal = 0;
  let maxKmh = 0;
  const splits: Split[] = [];
  let nextBoundary = 1000;
  let boundaryMs = 0;
  let bin: Piece[] = [];
  let binMs = 0;
  let stopped = false;

  const move = (p: Piece) => {
    while (meters + p.m >= nextBoundary && p.m > 0) {
      const at = movingMs + ((nextBoundary - meters) / p.m) * p.ms;
      splits.push({ km: 1, sec: (at - boundaryMs) / 1000 });
      boundaryMs = at;
      nextBoundary += 1000;
    }
    meters += p.m;
    movingMs += p.ms;
    kcal += p.kcal;
    if (p.rec) maxKmh = Math.max(maxKmh, p.s);
  };
  const flush = () => {
    bin.forEach(move);
    bin = [];
    binMs = 0;
  };

  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const dt = b.t - a.t;
    if (b.brk) {
      flush();
      stopped = false;
      if (b.brk === 'pauze') continue;
      const v = straightKmh(a, b);
      if (v > stopKmh && v < JUMP_KMH[kind]) {
        move({ ms: dt, m: distanceM(a, b), kcal: (rideMet(kind, v) * weightKg * dt) / 3600000, s: v, rec: false });
      } else {
        stoppedMs += dt;
        stopped = true;
      }
      continue;
    }
    const { kmh: s, spanMs } = smooth(points, i);
    const piece: Piece = {
      ms: dt, m: distanceM(a, b), kcal: (rideMet(kind, s) * weightKg * dt) / 3600000, s, rec: spanMs >= SMOOTH_MS / 2,
    };
    if (s < stopKmh) {
      if (stopped) {
        stoppedMs += dt;
      } else {
        bin.push(piece);
        binMs += dt;
        if (binMs >= STOP_AFTER_MS) {
          stoppedMs += binMs;
          bin = [];
          binMs = 0;
          stopped = true;
        }
      }
    } else {
      stopped = false;
      flush();
      move(piece);
    }
  }
  flush(); // een niet-volle bak telt als beweging

  const rest = meters - (nextBoundary - 1000);
  if (rest > 0.001) splits.push({ km: rest / 1000, sec: (movingMs - boundaryMs) / 1000 });

  const movingSec = movingMs / 1000;
  const distanceKm = meters / 1000;
  const avgKmh = movingSec > 0 ? distanceKm / (movingSec / 3600) : 0;
  const motion: RideMotion = stopped ? 'stil' : 'rijdt';
  return {
    distanceKm,
    movingSec,
    stoppedSec: stoppedMs / 1000,
    avgKmh,
    maxKmh,
    kmhNow: motion === 'stil' || points.length === 0 ? 0 : smoothKmh(points, points.length - 1),
    motion,
    kcal: Math.round(kcal),
    intensity: rideIntensity(kind, avgKmh),
    splits,
  };
}

export function gpsQuality(points: RidePoint[], lastFix: Fix | null, now: number, paused: boolean): GpsQuality {
  if (points.length === 0) return 'zoeken';
  if (!paused && now - points[points.length - 1].t > GAP_MS) return 'geen';
  if (lastFix && lastFix.acc > GOOD_ACCURACY_M) return 'zwak';
  return 'goed';
}
