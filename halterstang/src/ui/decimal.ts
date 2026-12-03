// Klein hulpje voor getallen die de bouwstenen zelf tonen (schijven, doellijn).
// Schermen formatteren met src/domain/format.ts.

/** 1.25 → "1,25"; met decimals een vast aantal cijfers achter de komma (80 → "80,0"). */
export function decimal(value: number, decimals?: number): string {
  const text = decimals === undefined ? String(value) : value.toFixed(decimals);
  return text.replace('.', ',');
}
