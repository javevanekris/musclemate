import type { CardioSession, ISODateTime, Routine } from './types';

/** Een afspraak uit de agenda van het toestel. */
export interface AgendaEvent { id: string; title: string; start: ISODateTime; end: ISODateTime; allDay: boolean }

/** Zoveel dagen terug kijkt de app in de agenda. */
export const AGENDA_DAYS = 14;
const MAX_MINUTES = 600;

/** Een herhaalde afspraak heeft elke keer hetzelfde id, dus het begin hoort bij de sleutel. */
export const eventKey = (e: AgendaEvent): string => `${e.id}@${e.start}`;

export const eventMinutes = (e: AgendaEvent): number => Math.round((Date.parse(e.end) - Date.parse(e.start)) / 60000);

/**
 * De afspraken die als rit te loggen zijn, nieuwste eerst: al begonnen, geen hele dag, 1 tot 600 minuten, het zoekwoord
 * in de titel (leeg: elke afspraak) en nog niet gelogd.
 */
export function rideCandidates(events: AgendaEvent[], keyword: string, sessions: CardioSession[], now: Date): AgendaEvent[] {
  const word = keyword.trim().toLowerCase();
  const logged = new Set(sessions.flatMap((s) => (s.sourceId ? [s.sourceId] : [])));
  // Een getrackte rit (met route) beslaat een tijdvak; een afspraak die daarin valt is die rit al.
  const tracked = sessions.flatMap((s) => {
    if (!s.routeId) return [];
    const start = Date.parse(s.at);
    return [{ start, end: start + ((s.movingSec ?? s.minutes * 60) + (s.stoppedSec ?? 0)) * 1000 }];
  });
  const seen = new Set<string>();
  return events
    .filter((e) => {
      const key = eventKey(e);
      if (seen.has(key)) return false;
      seen.add(key);
      const minutes = eventMinutes(e);
      const startMs = Date.parse(e.start);
      const endMs = Date.parse(e.end);
      return (
        !e.allDay &&
        minutes >= 1 &&
        minutes <= MAX_MINUTES &&
        startMs <= now.getTime() &&
        (word === '' || e.title.toLowerCase().includes(word)) &&
        !logged.has(key) &&
        !tracked.some((t) => startMs < t.end && t.start < endMs)
      );
    })
    .sort((a, b) => b.start.localeCompare(a.start));
}

/** Zoveel dagen vooruit, vandaag meegeteld, kijkt de app naar sportdagen. */
export const PLAN_DAYS = 7;

type Weekday = NonNullable<Routine['weekday']>;
/** from: de dag waar het schema nu op staat; to: de dag uit de agenda. */
export type DayMove = { routineId: string; name: string; from: Routine['weekday']; to: Weekday; title: string };

const weekdayOf = (d: Date) => (((d.getDay() + 6) % 7) + 1) as Weekday;

/**
 * Sportdagen uit de agenda van de komende week. Staat de naam van een schema in de titel ("Push A"), dan hoort de
 * afspraak bij dat schema. Een afspraak met alleen het zoekwoord ("Sporten") krijgt het eerstvolgende schema dat nog
 * geen dag heeft, in de volgorde van je lijst. Per dag en per schema telt de eerste afspraak.
 */
export function daysFromAgenda(events: AgendaEvent[], routines: Routine[], keyword: string, now: Date): DayMove[] {
  const from = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const to = from + PLAN_DAYS * 86400000;
  const upcoming = events
    .filter((e) => Date.parse(e.start) >= from && Date.parse(e.start) < to)
    .sort((a, b) => a.start.localeCompare(b.start));
  const named = routines.filter((r) => r.name.trim() !== '').sort((a, b) => b.name.length - a.name.length);
  const days = new Set<Weekday>();
  const used = new Set<string>();
  const moves: DayMove[] = [];
  const assign = (r: Routine, e: AgendaEvent) => {
    const day = weekdayOf(new Date(e.start));
    days.add(day);
    used.add(r.id);
    moves.push({ routineId: r.id, name: r.name, from: r.weekday, to: day, title: e.title });
  };

  const rest: AgendaEvent[] = [];
  for (const e of upcoming) {
    const title = e.title.toLowerCase();
    const match = named.find((r) => title.includes(r.name.trim().toLowerCase()));
    if (!match) rest.push(e);
    else if (!used.has(match.id) && !days.has(weekdayOf(new Date(e.start)))) assign(match, e);
  }
  const word = keyword.trim().toLowerCase();
  if (word !== '') {
    for (const e of rest) {
      if (!e.title.toLowerCase().includes(word) || days.has(weekdayOf(new Date(e.start)))) continue;
      const next = routines.find((r) => !used.has(r.id));
      if (!next) break;
      assign(next, e);
    }
  }
  return moves.sort((a, b) => routines.findIndex((r) => r.id === a.routineId) - routines.findIndex((r) => r.id === b.routineId));
}

/**
 * De schema's met de nieuwe dagen (uit de agenda of een gekozen dag). Een schema dat niet bij de wijzigingen hoort en op
 * een dag zit die nu bezet raakt, verliest zijn vaste dag: twee schema's op één dag kent de week niet.
 */
export function applyDays<M extends Pick<DayMove, 'routineId' | 'to'>>(routines: Routine[], moves: M[]): Routine[] {
  const taken = new Set(moves.map((m) => m.to));
  return routines.map((r) => {
    const move = moves.find((m) => m.routineId === r.id);
    if (move) return { ...r, weekday: move.to };
    return r.weekday !== null && taken.has(r.weekday) ? { ...r, weekday: null } : r;
  });
}
