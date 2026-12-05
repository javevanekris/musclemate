// Nederlandse getalnotatie: punt voor duizendtallen, komma voor decimalen, echte minteken (U+2212).
const MINUS = '\u2212';

/** 1.25 → "1,25"; zonder decimals blijft het getal zoals het is, met decimals een vast aantal cijfers (80 → "80,0"). Geen duizendtalscheiding. */
export function decimal(value: number, decimals?: number): string {
  const text = decimals === undefined ? String(value) : value.toFixed(decimals);
  return text.replace('.', ',').replace('-', MINUS);
}

/** nl(1640) → "1.640", nl(82.4, 1) → "82,4". */
export function nl(value: number, decimals = 0): string {
  const fixed = Math.abs(value).toFixed(decimals);
  const [int, frac] = fixed.split('.');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const text = frac ? `${grouped},${frac}` : grouped;
  const isZero = Number(fixed) === 0;
  return value < 0 && !isZero ? MINUS + text : text;
}

/** Gewicht met hooguit twee decimalen, zonder overbodige nullen: 102,5 kg, 70 kg, 1,25 kg. */
export function kg(value: number): string {
  return `${decimal(Number(value.toFixed(2)))} kg`;
}

/** Een gemeten lichaamsgewicht zoals de weegschaal het toont, altijd met twee decimalen: 75,36 en 82,40. */
export function bodyKg(value: number): string {
  return decimal(value, 2);
}

/** Minuten naar u:mm: 432 → "7:12". */
export function hm(minutes: number): string {
  const total = Math.round(minutes);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${h}:${String(m).padStart(2, '0')}`;
}

/** Met teken: +10, −3,7, 0. */
export function signed(value: number, decimals = 0): string {
  const rounded = Number(value.toFixed(decimals));
  if (rounded === 0) return '0';
  return rounded > 0 ? `+${nl(rounded, decimals)}` : nl(rounded, decimals);
}

/** Leest "82,4" of "82.4"; ongeldige of lege invoer geeft null. */
export function parseDecimal(text: string): number | null {
  const t = text.trim().replace(',', '.').replace(MINUS, '-');
  if (!/^-?\d+(\.\d+)?$/.test(t)) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

/** Seconden als klok: 220 → "3:40", 3920 → "1:05:20". */
export function clock(sec: number): string {
  const total = Math.max(0, Math.round(sec));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}
