import { isCardioItem } from '@/domain/cardio';
import { decimal, kg, nl } from '@/domain/format';
import type { CardioBlock, LoggedSet, Routine, RoutineItem } from '@/domain/types';

const pad2 = (n: number) => String(n).padStart(2, '0');

/** Aftellen in minuten en seconden; een deel van een seconde telt als hele seconde: 71,2 → "1:12". */
export function clock(seconds: number): string {
  const total = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(total / 60)}:${pad2(total % 60)}`;
}

/** Verstreken tijd van een training: "24:10", vanaf een uur "1:02:05". */
export function stopwatch(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h > 0 ? `${h}:${pad2(m)}:${pad2(s)}` : `${m}:${pad2(s)}`;
}

/** Gewicht van een set; 0 kg is een oefening met eigen lichaamsgewicht. */
export function weightText(weightKg: number): string {
  return weightKg === 0 ? 'lichaamsgewicht' : kg(weightKg);
}

/** Schijven per kant gegroepeerd, in volgorde: [25, 25, 10] → 25 × 2, 10 × 1. */
export function plateGroups(perSide: number[]): { kg: number; count: number }[] {
  const groups: { kg: number; count: number }[] = [];
  for (const p of perSide) {
    const last = groups[groups.length - 1];
    if (last && last.kg === p) last.count += 1;
    else groups.push({ kg: p, count: 1 });
  }
  return groups;
}

/** Kort, naast een knop: "25 kg", "25 + 15 + 1,25 kg", "2 × 25 + 10 kg". */
export function platesShort(perSide: number[]): string {
  if (perSide.length === 0) return 'geen schijven';
  const parts = plateGroups(perSide).map((g) => (g.count > 1 ? `${g.count} × ${decimal(g.kg)}` : decimal(g.kg)));
  return `${parts.join(' + ')} kg`;
}

/** Uitgeschreven: "1 schijf van 10 kg", "2 schijven van 25 kg", "1 × 25 kg, 1 × 15 kg en 1 × 1,25 kg". */
export function platesLong(perSide: number[]): string {
  if (perSide.length === 0) return 'geen schijven';
  const groups = plateGroups(perSide);
  if (groups.length === 1) {
    const { kg: size, count } = groups[0];
    return `${count} ${count === 1 ? 'schijf' : 'schijven'} van ${kg(size)}`;
  }
  return joinNl(groups.map((g) => `${g.count} × ${kg(g.kg)}`));
}

/** "a", "a en b", "a, b en c". */
export function joinNl(parts: string[]): string {
  if (parts.length <= 1) return parts.join('');
  return `${parts.slice(0, -1).join(', ')} en ${parts[parts.length - 1]}`;
}

/** Een cardioblok: "20 min, 180 kcal". */
export function cardioBlockText(block: CardioBlock): string {
  return `${nl(block.minutes)} min, ${nl(block.kcal)} kcal`;
}

/** Een schemaregel: "3 × 10, 40 kg", of bij cardio "15 min". */
export function itemText(item: RoutineItem): string {
  return item.minutes !== undefined ? `${item.minutes} min` : `${item.sets} × ${item.reps}, ${weightText(item.weightKg)}`;
}

/**
 * Sets van één oefening, gegroepeerd op gewicht: "70 kg: 8, 8, 7" of "55 kg: 8; 70 kg: 8, 7". Cardio: "20 min, 180 kcal".
 */
export function setsSummary(sets: LoggedSet[]): string {
  const cardio = sets.flatMap((s) => (s.cardio ? [cardioBlockText(s.cardio)] : []));
  if (cardio.length > 0) return cardio.join('; ');
  const groups: { weightKg: number; reps: number[] }[] = [];
  for (const s of sets) {
    const last = groups[groups.length - 1];
    if (last && last.weightKg === s.weightKg) last.reps.push(s.reps);
    else groups.push({ weightKg: s.weightKg, reps: [s.reps] });
  }
  return groups.map((g) => `${weightText(g.weightKg)}: ${g.reps.join(', ')}`).join('; ');
}

// Een set duurt met klaarzetten ongeveer 110 seconden, plus de rust erna.
const SET_SECONDS = 110;

const strengthSets = (routine: Routine) => routine.items.reduce((sum, item) => sum + (isCardioItem(item) ? 0 : item.sets), 0);
const plannedCardio = (routine: Routine) => routine.items.reduce((sum, item) => sum + (item.minutes ?? 0), 0);

/** Geschatte duur van een schema in minuten, afgerond op vijf: de sets met hun rust, plus de cardio. */
export function estimateMinutes(routine: Routine, restSec: number): number {
  const minutes = (strengthSets(routine) * (SET_SECONDS + restSec)) / 60 + plannedCardio(routine);
  return Math.round(minutes / 5) * 5;
}

/** "Ongeveer 60 minuten, 13 sets", met cardio "Ongeveer 75 minuten, 13 sets en 15 min cardio". */
export function routineSummary(routine: Routine, restSec: number): string {
  const sets = strengthSets(routine);
  const cardio = plannedCardio(routine);
  const parts = [
    ...(sets > 0 || cardio === 0 ? [`${sets} ${sets === 1 ? 'set' : 'sets'}`] : []),
    ...(cardio > 0 ? [`${cardio} min cardio`] : []),
  ];
  return `Ongeveer ${estimateMinutes(routine, restSec)} minuten, ${parts.join(' en ')}`;
}

export function exerciseCount(n: number): string {
  return n === 1 ? '1 oefening' : `${n} oefeningen`;
}

const DAYS = ['maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag', 'zondag'];

/** Naam van een schemadag (1 = maandag). */
export function routineDay(weekday: number | null): string {
  return weekday === null ? 'geen vaste dag' : DAYS[weekday - 1];
}

export const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

const COUNT_WORDS = ['nul', 'één', 'twee', 'drie', 'vier', 'vijf', 'zes', 'zeven', 'acht', 'negen', 'tien', 'elf', 'twaalf'];
const countWord = (n: number) => COUNT_WORDS[n] ?? String(n);

/** Advies voor de volgende keer, in één zin. */
export function adviceText(name: string, item: RoutineItem, advice: { action: 'omhoog' | 'blijf'; nextKg: number }): string {
  if (advice.action === 'omhoog') {
    return advice.nextKg > item.weightKg
      ? `${name} kan naar ${kg(advice.nextKg)}.`
      : `${name}: alle sets gehaald, probeer meer herhalingen.`;
  }
  const goal = item.sets === 1 ? `de set ${item.reps} haalt` : `alle ${countWord(item.sets)} sets ${item.reps} halen`;
  return `Blijf met ${lowerFirst(name)} op ${weightText(item.weightKg)} tot ${goal}.`;
}
