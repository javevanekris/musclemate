// Weerstand (impedantie) van een weegschaal met acht elektrodes: tien waarden in ohm, in de volgorde romp, linkerarm,
// rechterarm, linkerbeen, rechterbeen, eerst op de lage en daarna op de hoge frequentie (fitdays-lefu-scale en
// sacoma-lib). De Evolve EV10765 meet op 20 en 100 kHz: zo staan dezelfde waarden in het rapport van Fitdays.

const LOW_KHZ = 20;
const HIGH_KHZ = 100;

/**
 * Plek van 50 kHz tussen de twee meetfrequenties, op een logaritmische schaal. De formules voor vetvrije massa en
 * spier zijn gemaakt voor 50 kHz; tussen 20 en 100 kHz daalt de weerstand van een lichaam ongeveer recht tegen de
 * logaritme van de frequentie, dus dit is een schatting en geen meting.
 */
export const K_50 = Math.log(50 / LOW_KHZ) / Math.log(HIGH_KHZ / LOW_KHZ);

const usable = (v: number) => Number.isFinite(v) && v > 0;

/** De vijf lichaamsdelen op 50 kHz, geschat uit tien waarden; null zonder tien bruikbare waarden. */
export function segmentsAt50(impedances: number[] | undefined): number[] | null {
  if (!impedances || impedances.length < 10 || !impedances.slice(0, 10).every(usable)) return null;
  return impedances.slice(0, 5).map((z, i) => z + K_50 * (impedances[i + 5] - z));
}

/**
 * Van hand naar voet uit vijf lichaamsdelen. Zo'n meting loopt door arm, romp en been; gemiddeld over links en rechts
 * is dat romp + (armen + benen) / 2. Dat de delen zo optellen volgt uit Organ LW et al., "Segmental bioelectrical
 * impedance analysis", J Appl Physiol 1994;77:98-112.
 */
export function handToFoot(five: number[]): number {
  const [trunk, armL, armR, legL, legR] = five;
  return trunk + (armL + armR + legL + legR) / 2;
}

/**
 * Weerstand van het hele lichaam in ohm, op 0,1 afgerond. Met tien waarden geschat op 50 kHz, met alleen de eerste
 * vijf op de frequentie waarop die gemeten zijn. Null bij te weinig waarden of een nul (geen contact).
 */
export function wholeBodyImpedance(segments: number[] | undefined): number | null {
  const five = segmentsAt50(segments) ?? (segments && segments.length >= 5 ? segments.slice(0, 5) : null);
  if (!five || !five.every(usable)) return null;
  return Math.round(handToFoot(five) * 10) / 10;
}
