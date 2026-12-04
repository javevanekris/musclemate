import { K_50, segmentsAt50, wholeBodyImpedance } from '../impedance';

// Verzonnen waarden in de volgorde van de weegschaal: romp, linkerarm, rechterarm, linkerbeen, rechterbeen,
// eerst op 20 kHz en daarna op 100 kHz.
const TEN = [28.3, 306, 315.4, 274.5, 280.5, 21.8, 265.4, 276.9, 239.3, 244.6];

describe('segmentsAt50', () => {
  it('schat elk lichaamsdeel op 50 kHz tussen de meting op 20 en die op 100 kHz', () => {
    const at50 = segmentsAt50(TEN)!;
    expect(at50).toHaveLength(5);
    expect(K_50).toBeCloseTo(Math.log(2.5) / Math.log(5), 10);
    at50.forEach((z, i) => {
      expect(z).toBeCloseTo(TEN[i] + K_50 * (TEN[i + 5] - TEN[i]), 10);
      expect(z).toBeLessThan(TEN[i]);
      expect(z).toBeGreaterThan(TEN[i + 5]);
    });
  });

  it('null zonder tien bruikbare waarden', () => {
    expect(segmentsAt50(TEN.slice(0, 5))).toBeNull();
    expect(segmentsAt50([...TEN.slice(0, 9), 0])).toBeNull();
    expect(segmentsAt50(undefined)).toBeNull();
  });
});

describe('wholeBodyImpedance', () => {
  it('vijf waarden: romp plus het gemiddelde van links en rechts voor armen en benen', () => {
    expect(wholeBodyImpedance(TEN.slice(0, 5))).toBe(616.5);
  });

  it('tien waarden: dezelfde som, geschat op 50 kHz', () => {
    // 20 kHz geeft 616,5 en 100 kHz 534,9; daartussen op 50 kHz 570,0.
    expect(wholeBodyImpedance(TEN)).toBe(570);
  });

  it('valt terug op de eerste frequentie als de tweede ontbreekt', () => {
    expect(wholeBodyImpedance([...TEN.slice(0, 5), 0, 0, 0, 0, 0])).toBe(616.5);
  });

  it('null bij te weinig waarden of een nul (geen contact)', () => {
    expect(wholeBodyImpedance([])).toBeNull();
    expect(wholeBodyImpedance([28.3, 0, 315.4, 274.5, 280.5])).toBeNull();
    expect(wholeBodyImpedance(undefined)).toBeNull();
  });
});
