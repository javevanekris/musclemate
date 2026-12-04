import type { ScaleFrame } from './protocol';

/** Onder dit gewicht staat er geen volwassene op de weegschaal (een tas, een kind, een kat). */
export const MIN_PERSON_KG = 20;
/** Zo vaak achter elkaar precies hetzelfde gewicht telt als stabiel, ook als de weegschaal dat niet zelf meldt. */
export const PLATEAU_FRAMES = 5;

export interface SessionState {
  /** Het laatste stabiele gewicht van deze weging, null zolang er niemand stil heeft gestaan. */
  stableKg: number | null;
  lastKg: number | null;
  repeats: number;
}

export interface SessionResult {
  weightKg: number;
  impedanceOhm: number | null;
  /** Acht elektrodes: de tien segmentwaarden in ohm, zoals de weegschaal ze stuurde. */
  impedancesOhm?: number[];
}

export interface SessionStep {
  state: SessionState;
  /** Wat het scherm mag tonen, of null. */
  show: ScaleFrame | null;
  /** De uitkomst van de weging, of null zolang die er niet is. */
  result: SessionResult | null;
}

export function startSession(): SessionState {
  return { stableKg: null, lastKg: null, repeats: 0 };
}

/**
 * Eén frame verwerken. Regels:
 * - live gewicht boven 0 wordt getoond; stabiel (gemeld of na PLATEAU_FRAMES keer hetzelfde) vanaf 20 kg wordt onthouden;
 * - een eindresultaat telt alleen na een stabiel gewicht in deze weging. Lefu-weegschalen sturen bij verbinden hun
 *   vorige resultaat opnieuw (fitdays-lefu-scale, docs); dat mag geen nieuwe meting worden;
 * - een opgeslagen meting (AC 27 D8) hoort niet bij deze weging en wordt overgeslagen.
 */
export function sessionStep(state: SessionState, frame: ScaleFrame): SessionStep {
  const skip: SessionStep = { state, show: null, result: null };
  if (!Number.isFinite(frame.weightKg) || frame.weightKg <= 0) return skip;

  if (frame.kind === 'live') {
    const repeats = frame.weightKg === state.lastKg ? state.repeats + 1 : 1;
    const stable = frame.stable || repeats >= PLATEAU_FRAMES;
    const stableKg = stable && frame.weightKg >= MIN_PERSON_KG ? frame.weightKg : state.stableKg;
    return {
      state: { stableKg, lastKg: frame.weightKg, repeats },
      show: { kind: 'live', weightKg: frame.weightKg, stable },
      result: null,
    };
  }

  if (frame.kind === 'final' && state.stableKg !== null) {
    const impedanceOhm = frame.impedanceOhm ?? wholeBodyImpedance(frame.impedancesOhm);
    const segments = frame.impedancesOhm ? { impedancesOhm: frame.impedancesOhm } : {};
    return { state, show: frame, result: { weightKg: frame.weightKg, impedanceOhm, ...segments } };
  }

  return skip;
}

/**
 * Impedantie van het hele lichaam uit de tien segmentwaarden van een weegschaal met acht elektrodes (volgorde volgens
 * fitdays-lefu-scale en sacoma-lib: romp, linkerarm, rechterarm, linkerbeen, rechterbeen op de eerste frequentie,
 * daarna dezelfde vijf op de tweede). Een meting van hand naar voet loopt door arm, romp en been; het gemiddelde van
 * links en rechts is romp + (armen + benen) / 2. Dat de segmenten zo optellen volgt uit Organ LW et al., "Segmental
 * bioelectrical impedance analysis", J Appl Physiol 1994;77:98-112. Niet tegen een echte meting van deze
 * weegschalen gecontroleerd: vergelijk het vetpercentage met dat in Fitdays.
 */
export function wholeBodyImpedance(segments: number[] | undefined): number | null {
  if (!segments || segments.length < 5) return null;
  const [trunk, armL, armR, legL, legR] = segments;
  if (![trunk, armL, armR, legL, legR].every((v) => Number.isFinite(v) && v > 0)) return null;
  return Math.round((trunk + (armL + armR + legL + legR) / 2) * 10) / 10;
}
