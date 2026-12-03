export interface PlateResult { perSide: number[]; totalKg: number; exact: boolean }

/** Schijven per kant, hebberig van groot naar klein. Werkt in honderdsten kilo tegen afrondingsfouten. */
export function platesPerSide(targetKg: number, barKg: number, availableKg: number[]): PlateResult {
  const cents = (kg: number) => Math.round(kg * 100);
  // Een schijf die op 0 honderdsten afrondt zou de lus hieronder nooit laten eindigen.
  const sizes = [...availableKg].filter((p) => cents(p) > 0).sort((a, b) => b - a);
  let rest = Math.max(0, Math.floor((cents(targetKg) - cents(barKg)) / 2));
  const perSide: number[] = [];
  for (const size of sizes) {
    const c = cents(size);
    while (rest >= c) {
      perSide.push(size);
      rest -= c;
    }
  }
  const sideCents = perSide.reduce((sum, p) => sum + cents(p), 0);
  const totalCents = cents(barKg) + 2 * sideCents;
  return { perSide, totalKg: totalCents / 100, exact: totalCents === cents(targetKg) };
}
