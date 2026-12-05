import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { clearAllData, memoryStorage, setStorage, useSettings, useTraining } from '@/data';
import { eventKey, rideCandidates, type AgendaEvent } from '@/domain/agenda';
import type { CardioSession } from '@/domain/types';
import { agenda } from '@/services/agenda';

// Donderdag 3 december 2026, 17:00.
const NOW = new Date(2026, 11, 3, 17);

jest.setTimeout(30000);

const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute).toISOString();
const event = (id: string, title: string, day: number, hour: number, minutes: number, allDay = false): AgendaEvent => ({
  id,
  title,
  start: at(day, hour),
  end: at(day, hour, minutes),
  allDay,
});

const events = [
  event('a', 'Fietsen naar pa', 2, 9, 20),
  event('a', 'Fietsen naar pa', 3, 9, 20), // herhaalde afspraak: zelfde id, andere dag
  event('b', 'Tandarts', 2, 14, 30),
  event('c', 'Fietsvakantie', 1, 0, 0, true),
  event('d', 'Fietsen morgen', 4, 9, 20),
];

beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
  setStorage(memoryStorage());
  clearAllData();
  useSettings.getState().update({ onboarded: true });
  agenda.available = true;
});

afterEach(() => {
  agenda.available = false;
  jest.restoreAllMocks();
  jest.useRealTimers();
});

const open = (url: string) => renderRouter('./app', { initialUrl: url });
const sessions = () => useTraining.getState().cardio;
const load = async () => {
  await fireEvent.press(screen.getByText('Ritjes uit agenda halen'));
  await act(async () => {});
};

describe('rideCandidates', () => {
  it('houdt begonnen afspraken met het zoekwoord over, nieuwste eerst', () => {
    expect(rideCandidates(events, 'fiets', [], NOW).map((e) => e.start)).toEqual([at(3, 9), at(2, 9)]);
  });

  it('zonder zoekwoord telt elke afspraak die geen hele dag duurt', () => {
    expect(rideCandidates(events, ' ', [], NOW).map((e) => e.title)).toEqual(['Fietsen naar pa', 'Tandarts', 'Fietsen naar pa']);
  });

  it('laat weg wat al gelogd is', () => {
    const logged = [{ id: 'x', at: at(3, 9), kind: 'fietsen' as const, intensity: 'gemiddeld' as const, minutes: 20, kcal: 100, sourceId: eventKey(events[1]) }];
    expect(rideCandidates(events, 'fiets', logged, NOW).map((e) => e.start)).toEqual([at(2, 9)]);
  });

  it('een getrackte rit die overlapt verbergt de afspraak', () => {
    const tracked: CardioSession = { id: 't', at: at(2, 9, 5), kind: 'fietsen', intensity: 'gemiddeld', minutes: 20, kcal: 150, routeId: 'r', movingSec: 1200, stoppedSec: 60 };
    const ids = rideCandidates(events, 'fiets', [tracked], NOW).map((e) => e.start);
    expect(ids).not.toContain(at(2, 9)); // 9:00-9:20 overlapt 9:05-9:26
    expect(ids).toContain(at(3, 9)); // andere dag blijft
  });

  it('een handmatige sessie zonder route verbergt niets op tijd', () => {
    const manual: CardioSession = { id: 'm', at: at(2, 9, 5), kind: 'fietsen', intensity: 'gemiddeld', minutes: 20, kcal: 150 };
    expect(rideCandidates(events, 'fiets', [manual], NOW).map((e) => e.start)).toContain(at(2, 9));
  });
});

describe('Cardio, uit je agenda', () => {
  it('zonder agenda staat het onderdeel er niet', async () => {
    agenda.available = false;
    await open('/training/cardio');
    expect(screen.queryByText('Uit je agenda')).toBeNull();
  });

  it('logt een afspraak als korte fietsrit op de dag van de afspraak', async () => {
    jest.spyOn(agenda, 'events').mockResolvedValue({ ok: true, events });
    await open('/training/cardio');
    await load();
    expect(screen.queryByText('Tandarts')).toBeNull();
    await fireEvent.press(screen.getAllByLabelText('Fietsen naar pa loggen, 20 minuten')[0]);
    expect(sessions()).toHaveLength(1);
    expect(sessions()[0]).toMatchObject({ at: at(3, 9), kind: 'fietsen', minutes: 20, name: 'Fietsen naar pa', counts: false });
    // De gelogde afspraak is uit de lijst, de andere staat er nog.
    expect(screen.getAllByLabelText('Fietsen naar pa loggen, 20 minuten')).toHaveLength(1);
  });

  it('logt alles in één keer en bewaart een ander zoekwoord', async () => {
    jest.spyOn(agenda, 'events').mockResolvedValue({ ok: true, events });
    await open('/training/cardio');
    await load();
    await fireEvent.press(screen.getByText('Log alle 2'));
    expect(sessions()).toHaveLength(2);
    expect(screen.getByText('Geen afspraken met "fiets" in de laatste 14 dagen die je nog niet hebt gelogd.')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Zoekwoord in de titel (leeg toont alles)'), 'tand');
    expect(useSettings.getState().settings.rideKeyword).toBe('tand');
    expect(screen.getByText('Tandarts')).toBeTruthy();
  });

  it('meldt het als de toegang is geweigerd', async () => {
    jest.spyOn(agenda, 'events').mockResolvedValue({ ok: false, reason: 'geweigerd' });
    await open('/training/cardio');
    await load();
    expect(screen.getByText('Geen toegang tot je agenda. Zet die aan bij Instellingen, Apps, MuscleMate, Agenda.')).toBeTruthy();
    expect(sessions()).toEqual([]);
  });
});

describe('sportdagen uit de agenda', () => {
  const { applyDays, daysFromAgenda } = jest.requireActual<typeof import('@/domain/agenda')>('@/domain/agenda');
  // 3 december 2026 is een donderdag; de seed zet Push A op do, Push B op ma, Pull A op di, Legs A op wo.
  const week = [
    event('p', 'Gym: Push A', 5, 10, 60), // zaterdag
    event('s1', 'Sporten', 4, 18, 60), // vrijdag
    event('s2', 'Sporten', 5, 18, 60), // zaterdag is al bezet
    event('x', 'Tandarts', 6, 9, 30),
    event('old', 'Sporten', 2, 18, 60), // voorbij
    event('far', 'Sporten', 10, 18, 60), // na de komende zeven dagen
  ];
  const routines = () => useTraining.getState().routines;
  const dayOf = (id: string) => routines().find((r) => r.id === id)?.weekday;

  it('koppelt op schemanaam en vult de rest in de volgorde van de lijst', () => {
    const moves = daysFromAgenda(week, routines(), 'sport', NOW);
    expect(moves.map((m) => [m.routineId, m.to])).toEqual([
      ['push-a', 6],
      [routines().find((r) => r.id !== 'push-a')?.id, 5],
    ]);
    expect(daysFromAgenda(week, routines(), '', NOW)).toHaveLength(1);
  });

  it('een schema dat zijn dag kwijtraakt aan een ander staat daarna zonder vaste dag', () => {
    const list = routines();
    const other = list.find((r) => r.id !== 'push-a' && r.weekday !== null);
    if (!other || other.weekday === null) throw new Error('seed zonder tweede schema');
    const next = applyDays(list, [{ routineId: 'push-a', name: 'Push A', from: 4, to: other.weekday, title: 'x' }]);
    expect(next.find((r) => r.id === 'push-a')?.weekday).toBe(other.weekday);
    expect(next.find((r) => r.id === other.id)?.weekday).toBeNull();
  });

  it('Training: toont het voorstel en zet de dagen pas om na bevestigen', async () => {
    jest.spyOn(agenda, 'events').mockResolvedValue({ ok: true, events: week });
    await open('/training');
    await fireEvent.press(screen.getByText('Sportdagen ophalen'));
    await act(async () => {});
    expect(screen.getByText('donderdag naar zaterdag')).toBeTruthy();
    expect(dayOf('push-a')).toBe(4);
    await fireEvent.press(screen.getByText('Neem deze dagen over'));
    expect(dayOf('push-a')).toBe(6);
    expect(screen.getByText('Dagen overgenomen')).toBeTruthy();
  });
});
