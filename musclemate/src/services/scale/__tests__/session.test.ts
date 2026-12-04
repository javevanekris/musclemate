import type { ScaleFrame } from '../protocol';
import { PLATEAU_FRAMES, sessionStep, startSession, wholeBodyImpedance, type SessionState } from '../session';

const live = (weightKg: number, stable = false): ScaleFrame => ({ kind: 'live', weightKg, stable });

function run(frames: ScaleFrame[]) {
  let state: SessionState = startSession();
  const shown: ScaleFrame[] = [];
  let result = null;
  for (const f of frames) {
    const step = sessionStep(state, f);
    state = step.state;
    if (step.show) shown.push(step.show);
    if (step.result) result = step.result;
  }
  return { state, shown, result };
}

describe('sessionStep', () => {
  it('toont live gewichten en onthoudt het stabiele gewicht', () => {
    const { state, shown, result } = run([live(40.2), live(88.97, true)]);
    expect(shown).toEqual([live(40.2), live(88.97, true)]);
    expect(state.stableKg).toBe(88.97);
    expect(result).toBeNull();
  });

  it('een eindresultaat na een stabiel gewicht is de uitkomst', () => {
    const { result, shown } = run([live(88.97, true), { kind: 'final', weightKg: 88.97, impedanceOhm: 469 }]);
    expect(result).toEqual({ weightKg: 88.97, impedanceOhm: 469 });
    expect(shown.at(-1)).toEqual({ kind: 'final', weightKg: 88.97, impedanceOhm: 469 });
  });

  it('een eindresultaat voor er iemand stabiel stond is een herhaling van de vorige meting en telt niet', () => {
    // fitdays-lefu-scale: de weegschaal stuurt bij verbinden zijn laatste resultaat opnieuw.
    const { result, shown } = run([{ kind: 'final', weightKg: 71.0, impedanceOhm: 480 }, live(72.4)]);
    expect(result).toBeNull();
    expect(shown).toEqual([live(72.4)]);
  });

  it('een opgeslagen meting hoort niet bij deze weging', () => {
    const { result, shown } = run([live(80, true), { kind: 'stored', weightKg: 79, at: new Date(0) }]);
    expect(result).toBeNull();
    expect(shown).toEqual([live(80, true)]);
  });

  it('nul kilo (niemand op de weegschaal) wordt niet getoond', () => {
    expect(run([live(0)]).shown).toEqual([]);
  });

  it(`${PLATEAU_FRAMES} keer hetzelfde gewicht telt als stabiel (zoals de Taylor die nooit "vast" meldt)`, () => {
    const frames = Array.from({ length: PLATEAU_FRAMES }, () => live(78.4));
    const { state, shown } = run(frames);
    expect(state.stableKg).toBe(78.4);
    expect(shown.at(-1)).toEqual(live(78.4, true));
    expect(shown.at(-2)).toEqual(live(78.4, false));
  });

  it('een kind of tas onder 20 kg telt niet als stabiel gewicht', () => {
    expect(run([live(12, true)]).state.stableKg).toBeNull();
  });

  it('bij acht elektrodes wordt de impedantie van het hele lichaam uit de segmenten berekend', () => {
    const { result } = run([
      live(72.1, true),
      {
        kind: 'final',
        weightKg: 72.1,
        impedanceOhm: null,
        impedancesOhm: [28.3, 306, 315.4, 274.5, 280.5, 21.8, 265.4, 276.9, 239.3, 244.6],
      },
    ]);
    expect(result).toEqual({
      weightKg: 72.1,
      impedanceOhm: 616.5,
      impedancesOhm: [28.3, 306, 315.4, 274.5, 280.5, 21.8, 265.4, 276.9, 239.3, 244.6],
    });
  });

  it('zonder impedantie levert het eindresultaat alleen het gewicht', () => {
    const { result } = run([live(89.2, true), { kind: 'final', weightKg: 89.24, impedanceOhm: null }]);
    expect(result).toEqual({ weightKg: 89.24, impedanceOhm: null });
  });
});

describe('wholeBodyImpedance', () => {
  it('romp plus het gemiddelde van links en rechts voor armen en benen, op de eerste frequentie', () => {
    expect(wholeBodyImpedance([28.3, 306, 315.4, 274.5, 280.5, 21.8, 265.4, 276.9, 239.3, 244.6])).toBe(616.5);
  });

  it('null bij te weinig waarden of een nul (geen contact)', () => {
    expect(wholeBodyImpedance([])).toBeNull();
    expect(wholeBodyImpedance([28.3, 0, 315.4, 274.5, 280.5])).toBeNull();
    expect(wholeBodyImpedance(undefined)).toBeNull();
  });
});
