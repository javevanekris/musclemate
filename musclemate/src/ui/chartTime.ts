/**
 * Plek van een tijdstip op een grafiek waarvan de punten gelijk verdeeld staan. Tussen twee punten loopt de tijd
 * evenredig mee; voor het eerste punt is het de linkerrand (`min`), na het laatste de rechterrand (`max`).
 * `times` loopt op en is even lang als `xs`.
 */
export function timeToX(times: number[], xs: number[], t: number, min: number, max: number): number {
  const n = times.length;
  if (n === 0) return min;
  if (t < times[0]) return min;
  if (t > times[n - 1]) return max;
  for (let i = 1; i < n; i++) {
    if (t <= times[i]) {
      const span = times[i] - times[i - 1];
      return span <= 0 ? xs[i] : xs[i - 1] + ((t - times[i - 1]) / span) * (xs[i] - xs[i - 1]);
    }
  }
  return xs[n - 1];
}
