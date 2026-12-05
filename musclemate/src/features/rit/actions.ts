import { flushRide, newId, saveRoute, useBody, useRide, useTraining } from '@/data';
import type { ActiveRide } from '@/data';
import { FALLBACK_WEIGHT_KG } from '@/domain/cardio';
import { summarize } from '@/domain/ride';
import type { ID, RideKind } from '@/domain/types';
import { latestEntry } from '@/domain/weight';
import { location } from '@/services/location';

import { shareRide } from '../start/healthSync';

/*
 * De acties rond een rit. De store (useRide) doet het bijhouden; dit zijn de handelingen die ook de locatiedienst,
 * de cardiolijst en Apple Health raken. Store-acties heten hetzelfde (startRide, resumeRide) en worden altijd via
 * useRide.getState() aangeroepen; schermen importeren de acties uit dit bestand.
 */

export type StartResult = 'started' | 'denied' | 'unsupported' | 'failed';

/** Vraagt toestemming en start rit en metingen. Zonder toestemming of locatiedienst start er niets; 'failed' is een locatiedienst die er wel is maar niet start. */
export async function startRide(kind: RideKind, now: Date = new Date()): Promise<StartResult> {
  if (!location.supported()) return 'unsupported';
  const permission = await location.requestPermission();
  if (permission === 'denied') return 'denied';
  if (permission === 'unavailable') return 'failed';
  const had = useRide.getState().ride !== null;
  useRide.getState().startRide(kind, now);
  try {
    await location.start(kind);
  } catch {
    // Zonder metingen is een rit zinloos: niet laten staan (een rit die er al was blijft).
    if (!had) useRide.getState().clearRide();
    return 'failed';
  }
  return 'started';
}

/** Hervat een gepauzeerde rit en zet de metingen weer aan. Doet niets als de rit niet gepauzeerd is. */
export async function resumeRide(): Promise<void> {
  const ride = useRide.getState().ride;
  if (!ride?.paused) return;
  useRide.getState().resumeRide();
  try {
    await location.start(ride.kind);
  } catch (e) {
    // Terug naar de gepauzeerde stand van daarvoor, zodat Hervatten opnieuw kan; de aanroeper krijgt de fout.
    useRide.setState({ ride });
    throw e;
  }
}

/** Gooit de lopende rit weg: metingen stoppen, de rit is weg. */
export async function discardRide(): Promise<void> {
  useRide.getState().clearRide();
  await location.stop();
}

/** Het gewicht voor de kcal-schatting: de laatste meting, anders de terugval. */
export function rideWeight(): { kg: number; measured: boolean } {
  const latest = latestEntry(useBody.getState().weights);
  return latest ? { kg: latest.weightKg, measured: true } : { kg: FALLBACK_WEIGHT_KG, measured: false };
}

/** Eerste en laatste punt van de rit; zonder punten de tik op start tot nu. */
export function rideSpan(ride: ActiveRide, now: Date): { start: Date; end: Date } {
  const first = ride.points[0];
  const last = ride.points[ride.points.length - 1];
  if (!first || !last) return { start: new Date(ride.startedAt), end: now };
  return { start: new Date(first.t), end: new Date(last.t) };
}

const round = (value: number, decimals: number) => Math.round(value * 10 ** decimals) / 10 ** decimals;

/**
 * Bewaart de lopende rit als cardiosessie met route en stuurt hem naar Apple Health. `counts: false` is een korte
 * rit die niet voor het weekdoel telt. Geeft het id van de sessie, of null als er geen rit was.
 */
export async function saveRide(counts: boolean, now: Date = new Date()): Promise<ID | null> {
  const ride = useRide.getState().ride;
  if (!ride) return null;
  let savedId: ID;
  // Meteen leeg: een tweede tik vindt geen rit meer en kan niets dubbel opslaan.
  useRide.getState().clearRide();
  let summary: ReturnType<typeof summarize>;
  let span: { start: Date; end: Date };
  let routeId: ID | undefined;
  try {
    summary = summarize(ride.kind, ride.points, rideWeight().kg);
    span = rideSpan(ride, now);
    const id = newId();
    // Zonder punten is er geen route om te bewaren.
    routeId = ride.points.length ? newId() : undefined;
    useTraining.getState().addCardio({
      id,
      at: span.start.toISOString(),
      kind: ride.kind,
      intensity: summary.intensity,
      minutes: Math.max(1, Math.round(summary.movingSec / 60)),
      distanceKm: round(summary.distanceKm, 2),
      kcal: summary.kcal,
      movingSec: summary.movingSec,
      stoppedSec: summary.stoppedSec,
      maxKmh: round(summary.maxKmh, 1),
      splits: summary.splits,
      ...(routeId ? { routeId } : {}),
      ...(counts ? {} : { counts: false }),
    });
    savedId = id;
  } catch (e) {
    // Er is niets bewaard: de rit terug, zodat de gebruiker het opnieuw kan proberen.
    useRide.setState({ ride });
    flushRide(); // clearRide schreef net null weg; zonder dit blijft de rit tot de volgende schrijfronde alleen in het geheugen
    throw e;
  }
  // De sessie staat er eerst: wordt de app tijdens het wegschrijven van de route gestopt, dan is de rit niet kwijt
  // (een ontbrekende route laadt als null).
  if (routeId) await saveRoute(routeId, ride.points);
  shareRide({ kind: ride.kind, start: span.start, end: span.end, distanceKm: summary.distanceKm, kcal: summary.kcal });
  await location.stop();
  return savedId;
}
