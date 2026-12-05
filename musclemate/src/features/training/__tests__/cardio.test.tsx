import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { clearAllData, memoryStorage, saveRoute, setStorage, useBody, useSettings, useTraining } from '@/data';
import { toISODate } from '@/domain/dates';
import type { CardioSession, LoggedSet, Routine } from '@/domain/types';

import { trackFixes } from '../../rit/__tests__/helpers';

// Donderdag 3 december 2026, 17:00.
const NOW = new Date(2026, 11, 3, 17);

jest.setTimeout(30000);

beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
  setStorage(memoryStorage());
  clearAllData();
  useSettings.getState().update({ onboarded: true });
});

afterEach(() => {
  jest.useRealTimers();
});

const open = (url: string) => renderRouter('./app', { initialUrl: url });
const chip = (name: string) => screen.getByRole('button', { name });
const sessions = () => useTraining.getState().cardio;
const weigh = (weightKg: number) =>
  useBody.setState({ weights: [{ id: 'w', at: new Date(2026, 11, 3, 7).toISOString(), weightKg, source: 'handmatig' }] });
const run: CardioSession = {
  id: 'c1',
  at: new Date(2026, 11, 2, 18).toISOString(),
  kind: 'hardlopen',
  intensity: 'gemiddeld',
  minutes: 30,
  distanceKm: 5.2,
  kcal: 392,
};

describe('Cardio', () => {
  it('begint leeg en schat de kcal uit het laatste gewicht', async () => {
    weigh(80);
    await open('/training/cardio');
    expect(screen.getByText('0 van 120 min deze week')).toBeTruthy();
    expect(screen.queryByText('Logboek')).toBeNull();
    expect(screen.queryByText('Vaste ritten')).toBeNull();
    await fireEvent.press(chip('Hardlopen'));
    await fireEvent.changeText(screen.getByLabelText('Minuten'), '30');
    expect(screen.getByPlaceholderText('Schatting 392')).toBeTruthy();
    await fireEvent.press(screen.getByText('Cardio opslaan'));
    expect(sessions()).toHaveLength(1);
    expect(sessions()[0]).toMatchObject({ kind: 'hardlopen', intensity: 'gemiddeld', minutes: 30, kcal: 392 });
    expect(sessions()[0]).not.toHaveProperty('distanceKm');
    expect(toISODate(new Date(sessions()[0].at))).toBe('2026-12-03');
    expect(screen.getByText('30 van 120 min deze week')).toBeTruthy();
    expect(screen.getByText('Logboek')).toBeTruthy();
    expect(screen.getByLabelText('Hardlopen, 30 minuten, 392 kcal')).toBeTruthy();
    // Het formulier is weer leeg, zodat een tweede tik niets dubbel opslaat.
    await fireEvent.press(screen.getByText('Cardio opslaan'));
    expect(sessions()).toHaveLength(1);
  });

  it('bewaart een eigen kcal-waarde, de afstand en de intensiteit', async () => {
    weigh(80);
    await open('/training/cardio');
    await fireEvent.press(chip('Fietsen'));
    await fireEvent.press(chip('Zwaar'));
    await fireEvent.changeText(screen.getByLabelText('Minuten'), '45');
    await fireEvent.changeText(screen.getByLabelText('Afstand in km (mag leeg)'), '22,5');
    await fireEvent.changeText(screen.getByLabelText('Kcal (mag leeg)'), '640');
    await fireEvent.press(screen.getByText('Cardio opslaan'));
    expect(sessions()[0]).toMatchObject({ kind: 'fietsen', intensity: 'zwaar', minutes: 45, distanceKm: 22.5, kcal: 640 });
  });

  it('zet een sessie van gisteren op gisteren', async () => {
    await open('/training/cardio');
    await fireEvent.changeText(screen.getByLabelText('Minuten'), '20');
    await fireEvent.press(chip('Gisteren'));
    await fireEvent.press(screen.getByText('Cardio opslaan'));
    expect(toISODate(new Date(sessions()[0].at))).toBe('2026-12-02');
  });

  it('rekent zonder gewicht met 75 kg en zegt dat erbij', async () => {
    await open('/training/cardio');
    expect(screen.getByText('De schatting rekent met 75 kg tot je je gewicht hebt ingevoerd.')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Minuten'), '60');
    // Fietsen gemiddeld: 6,8 MET x 75 kg x 1 uur.
    expect(screen.getByPlaceholderText('Schatting 510')).toBeTruthy();
  });

  it('meldt een ongeldige duur, afstand of kcal en bewaart dan niets', async () => {
    await open('/training/cardio');
    await fireEvent.press(screen.getByText('Cardio opslaan'));
    expect(screen.getByText('Vul de duur in minuten in, van 1 tot 600')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Minuten'), '30');
    expect(screen.queryByText('Vul de duur in minuten in, van 1 tot 600')).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Afstand in km (mag leeg)'), 'ver');
    await fireEvent.press(screen.getByText('Cardio opslaan'));
    expect(screen.getByText('Vul de afstand in kilometers in, of laat het veld leeg')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Afstand in km (mag leeg)'), '');
    await fireEvent.changeText(screen.getByLabelText('Kcal (mag leeg)'), '0');
    await fireEvent.press(screen.getByText('Cardio opslaan'));
    expect(screen.getByText('Vul de kcal in als heel getal, of laat het veld leeg')).toBeTruthy();
    expect(sessions()).toHaveLength(0);
  });

  it('toont het logboek en verwijdert een sessie', async () => {
    useTraining.setState({ cardio: [run] });
    await open('/training/cardio');
    expect(screen.getByText('gisteren 18:00')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Hardlopen, 30 minuten, 392 kcal'));
    expect(screen.getByText('Gemiddeld, 5,2 km')).toBeTruthy();
    await fireEvent.press(screen.getByText('Verwijderen'));
    expect(sessions()).toHaveLength(0);
    expect(screen.queryByText('Logboek')).toBeNull();
  });

  it('staat op het trainingsoverzicht met de stand van de week', async () => {
    await open('/training');
    expect(screen.getByText('Cardio deze week')).toBeTruthy();
    expect(screen.getByText('0 van 120 min')).toBeTruthy();
  });

  it('het overzicht telt de sessies van deze week', async () => {
    useTraining.setState({ cardio: [run] });
    await open('/training');
    expect(screen.getByText('30 van 120 min')).toBeTruthy();
    await fireEvent.press(screen.getByText('Cardio deze week'));
    expect(screen).toHavePathname('/training/cardio');
  });
});

describe('ritten', () => {
  it('een korte rit staat los van het weekdoel', async () => {
    await open('/training/cardio');
    await fireEvent.changeText(screen.getByLabelText('Minuten'), '20');
    await fireEvent.press(chip('Korte rit'));
    await fireEvent.press(screen.getByText('Cardio opslaan'));
    expect(sessions()[0]).toMatchObject({ kind: 'fietsen', minutes: 20, counts: false });
    expect(screen.getByText('0 van 120 min deze week')).toBeTruthy();
    expect(screen.getByText('Korte ritten: 20 min, los van je weekdoel')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Fietsen, 20 minuten, 170 kcal'));
    expect(screen.getByText('Gemiddeld, korte rit')).toBeTruthy();
  });

  it('een rit die meetelt bewaart geen vlag', async () => {
    await open('/training/cardio');
    await fireEvent.changeText(screen.getByLabelText('Minuten'), '20');
    await fireEvent.press(screen.getByText('Cardio opslaan'));
    expect(sessions()[0]).not.toHaveProperty('counts');
    expect(sessions()[0]).not.toHaveProperty('name');
  });

  it('bewaart een vaste rit en logt die daarna met één tik', async () => {
    weigh(80);
    await open('/training/cardio');
    await fireEvent.changeText(screen.getByLabelText('Minuten'), '60');
    await fireEvent.press(screen.getByText('Bewaar als vaste rit'));
    await fireEvent.press(screen.getByText('Cardio opslaan'));
    expect(screen.getByText('Geef de vaste rit een naam')).toBeTruthy();
    expect(sessions()).toHaveLength(0);
    await fireEvent.changeText(screen.getByLabelText('Naam (mag leeg)'), 'Naar pa');
    await fireEvent.press(screen.getByText('Cardio opslaan'));
    expect(useTraining.getState().rides).toMatchObject([{ name: 'Naar pa', kind: 'fietsen', intensity: 'gemiddeld', minutes: 60, counts: true }]);
    expect(sessions()).toMatchObject([{ name: 'Naar pa', minutes: 60, kcal: 544 }]);
    expect(screen.getByText('Vaste ritten')).toBeTruthy();
    expect(screen.getByText('Fietsen, telt mee')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Naar pa loggen, 60 minuten'));
    expect(sessions()).toHaveLength(2);
    expect(sessions()[1]).toMatchObject({ name: 'Naar pa', kind: 'fietsen', minutes: 60, kcal: 544 });
    expect(screen.getByText('Naar pa gelogd, 60 min')).toBeTruthy();
    expect(screen.getByText('120 van 120 min deze week')).toBeTruthy();
    await fireEvent.press(screen.getByText('Ongedaan maken'));
    expect(sessions()).toHaveLength(1);
    expect(screen.queryByText('Naar pa gelogd, 60 min')).toBeNull();
  });

  it('een vaste korte rit logt als korte rit', async () => {
    useTraining.setState({ rides: [{ id: 'r', name: 'Werk heen en terug', kind: 'fietsen', intensity: 'rustig', minutes: 16, counts: false }] });
    await open('/training/cardio');
    expect(screen.getByText('Fietsen, korte rit')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Werk heen en terug loggen, 16 minuten'));
    // Fietsen rustig: 4 MET x 75 kg x 16 minuten.
    expect(sessions()).toMatchObject([{ name: 'Werk heen en terug', minutes: 16, kcal: 80, counts: false }]);
    expect(screen.getByText('0 van 120 min deze week')).toBeTruthy();
    expect(screen.getByText('Korte ritten: 16 min, los van je weekdoel')).toBeTruthy();
  });

  it('Beheer verwijdert een vaste rit, niet wat er al gelogd is', async () => {
    useTraining.setState({ rides: [{ id: 'r', name: 'Naar pa', kind: 'fietsen', intensity: 'gemiddeld', minutes: 60, counts: true }], cardio: [run] });
    await open('/training/cardio');
    await fireEvent.press(screen.getByText('Beheer'));
    expect(screen.queryByLabelText('Naar pa loggen, 60 minuten')).toBeNull();
    await fireEvent.press(screen.getByText('Verwijderen'));
    expect(useTraining.getState().rides).toEqual([]);
    expect(sessions()).toHaveLength(1);
    expect(screen.queryByText('Vaste ritten')).toBeNull();
  });

  it('het weekdoel is aan te passen', async () => {
    useTraining.setState({ cardio: [run] });
    await open('/training/cardio');
    await fireEvent.changeText(screen.getByLabelText('Weekdoel'), '150');
    expect(useSettings.getState().settings.cardioGoalMin).toBe(150);
    expect(screen.getByText('30 van 150 min deze week')).toBeTruthy();
  });
});

describe('cardio als onderdeel van een training', () => {
  const routine: Routine = {
    id: 'borst', name: 'Borst en schouders', weekday: null, restSec: 120,
    items: [
      { exerciseId: 'bankdrukken', sets: 1, reps: 8, weightKg: 70 },
      { exerciseId: 'cardio-loopband', sets: 1, reps: 0, weightKg: 0, minutes: 30 },
    ],
  };
  const start = new Date(NOW.getTime() - 20 * 60000);
  const bench: LoggedSet = { exerciseId: 'bankdrukken', weightKg: 70, reps: 8, doneAt: new Date(NOW.getTime() - 60000).toISOString() };
  const running = (sets: LoggedSet[], r: Routine = routine) =>
    useTraining.setState({
      routines: [r],
      active: { id: 'nu', routineId: r.id, name: r.name, startedAt: start.toISOString(), finishedAt: null, sets },
    });
  const items = (id: string) => useTraining.getState().routines.find((r) => r.id === id)!.items;

  it('staat als groep in de oefeningenlijst en komt met een kwartier in het schema', async () => {
    await open('/training/schema/push-a');
    await fireEvent.press(screen.getByText('Oefening toevoegen'));
    await fireEvent.press(screen.getByText('Cardio'));
    expect(screen.getByText('Loopband')).toBeTruthy();
    expect(screen.getByText('Stairmaster')).toBeTruthy();
    expect(screen.queryByText('Bankdrukken')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Fiets toevoegen'));
    expect(items('push-a')[4]).toEqual({ exerciseId: 'cardio-fiets', sets: 1, reps: 0, weightKg: 0, minutes: 15 });
    expect(screen).toHavePathname('/training/schema/push-a');
    expect(screen.getByText('Ongeveer 65 minuten, 13 sets en 15 min cardio')).toBeTruthy();
    // Cardio heeft één veld: de minuten.
    expect(screen.queryByLabelText('Fiets: 1 set')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Fiets: 15 minuten'));
    await fireEvent.press(screen.getByLabelText('Minuten +5'));
    await fireEvent.press(screen.getByLabelText('Minuten +5'));
    await fireEvent.press(screen.getByLabelText('Minuten +5'));
    expect(items('push-a')[4].minutes).toBe(30);
    await fireEvent.press(screen.getByLabelText('Minuten −5'));
    expect(items('push-a')[4].minutes).toBe(25);
    expect(screen.getByText('25 min')).toBeTruthy();
  });

  it('het overzicht toont de minuten van het cardio-onderdeel', async () => {
    useTraining.setState({ routines: [{ ...routine, weekday: 4 }] });
    await open('/training');
    expect(screen.getByText('1 × 8, 70 kg')).toBeTruthy();
    expect(screen.getByText('30 min')).toBeTruthy();
  });

  it('na de laatste krachtset staat het cardioblok klaar bij de rust', async () => {
    running([bench]);
    await open('/training/rust');
    expect(screen.getByText('Loopband')).toBeTruthy();
    expect(screen.getByText('30 min cardio')).toBeTruthy();
  });

  it('Cardio klaar logt minuten, intensiteit en kcal en opent Training klaar', async () => {
    weigh(80);
    running([bench]);
    await open('/training/sessie');
    expect(screen.getByText('Loopband')).toBeTruthy();
    expect(screen.getByText('Cardio, 30 min gepland')).toBeTruthy();
    expect(screen.queryByText('Set klaar')).toBeNull();
    await fireEvent.press(chip('Zwaar'));
    await fireEvent.press(screen.getByLabelText('Minuten −5'));
    // Wandelen zwaar: 5 MET x 80 kg x 25 minuten.
    expect(screen.getByText('Ongeveer 167 kcal. Daarna ben je klaar')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Afstand in km (mag leeg)'), 'ver');
    await fireEvent.press(screen.getByText('Cardio klaar'));
    expect(screen.getByText('Vul de afstand in kilometers in, of laat het veld leeg')).toBeTruthy();
    expect(useTraining.getState().active!.sets).toHaveLength(1);
    await fireEvent.changeText(screen.getByLabelText('Afstand in km (mag leeg)'), '2,4');
    await fireEvent.press(screen.getByText('Cardio klaar'));
    expect(screen).toHavePathname('/training/klaar');
    expect(useTraining.getState().active!.sets[1]).toMatchObject({
      exerciseId: 'cardio-loopband', weightKg: 0, reps: 0,
      cardio: { kind: 'wandelen', intensity: 'zwaar', minutes: 25, distanceKm: 2.4, kcal: 167 },
    });
    // Het cardioblok is geen set en krijgt geen advies over gewicht.
    expect(screen.getByText('set')).toBeTruthy();
    expect(screen.getByText('560')).toBeTruthy();
    expect(screen.getByText('25 min, 167 kcal')).toBeTruthy();
    expect(screen.queryByText(/Loopband kan naar|Loopband: alle sets|met loopband op/)).toBeNull();
    expect(screen.queryByText(/Record/)).toBeNull();
    await fireEvent.press(screen.getByText('Opslaan'));
    expect(useTraining.getState().workouts[0].sets).toHaveLength(2);
  });

  it('cardio midden in het schema gaat zonder rust door naar het volgende onderdeel', async () => {
    running([], { ...routine, items: [routine.items[1], routine.items[0]] });
    await open('/training/sessie');
    // Zonder meting: wandelen gemiddeld, 3,5 MET x 75 kg x 30 minuten.
    expect(screen.getByText('Ongeveer 131 kcal. Daarna het volgende onderdeel')).toBeTruthy();
    await fireEvent.press(screen.getByText('Cardio klaar'));
    expect(screen).toHavePathname('/training/sessie');
    expect(useTraining.getState().active!.sets[0].cardio).toMatchObject({ minutes: 30, intensity: 'gemiddeld' });
    expect(screen.getByText('Bankdrukken')).toBeTruthy();
    expect(screen.getByText('Set klaar')).toBeTruthy();
  });

  it('telt mee voor het weekdoel, ook terwijl de training nog loopt', async () => {
    const block: LoggedSet = {
      exerciseId: 'cardio-loopband', weightKg: 0, reps: 0, doneAt: NOW.toISOString(),
      cardio: { kind: 'wandelen', intensity: 'zwaar', minutes: 25, kcal: 167 },
    };
    running([bench, block]);
    await open('/training');
    expect(screen.getByText('25 van 120 min')).toBeTruthy();
  });

  it('een cardio-oefening zonder sessies zegt dat', async () => {
    await open('/training/oefening/cardio-loopband');
    expect(screen.getByText('Loopband')).toBeTruthy();
    expect(screen.getByText('Nog geen sessies')).toBeTruthy();
    expect(screen.queryByText('Stap omhoog')).toBeNull();
  });

  const twoSessions = () => {
    const block = (day: number, minutes: number, kcal: number): LoggedSet => ({
      exerciseId: 'cardio-loopband', weightKg: 0, reps: 0, doneAt: new Date(2026, 11, day, 19).toISOString(),
      cardio: { kind: 'wandelen', intensity: 'zwaar', minutes, kcal },
    });
    const workout = (day: number, sets: LoggedSet[]) => ({
      id: String(day), routineId: null, name: 'Borst', startedAt: new Date(2026, 11, day, 18).toISOString(),
      finishedAt: new Date(2026, 11, day, 19).toISOString(), sets,
    });
    useTraining.setState({ workouts: [workout(1, [block(1, 30, 200)]), workout(2, [block(2, 15, 100)])] });
  };

  it('een cardio-oefening toont de langste keer en de vorige keren, zonder gewicht', async () => {
    twoSessions();
    await open('/training/oefening/cardio-loopband');
    expect(screen.getByLabelText('30 min, langste keer')).toBeTruthy();
    expect(screen.getByText('15 min')).toBeTruthy();
    expect(screen.getByText('100 kcal')).toBeTruthy();
    expect(screen.queryByText('Stap omhoog')).toBeNull();
  });

  it('cardio staat niet bij de records', async () => {
    twoSessions();
    await open('/training/records');
    expect(screen.getByText('Records')).toBeTruthy();
    expect(screen.queryByText('Loopband')).toBeNull();
  });

  it('de oefeningenlijst toont hoe lang de laatste keer was', async () => {
    twoSessions();
    await open('/training/oefeningen');
    await fireEvent.press(screen.getByText('Cardio'));
    expect(screen.getByText('laatst 15 min')).toBeTruthy();
  });

  it('een eigen cardio-oefening heeft geen materiaal', async () => {
    await open('/training/oefeningen');
    await fireEvent.press(screen.getByText('Cardio'));
    await fireEvent.press(screen.getByText('Eigen oefening maken'));
    expect(screen.queryByText('Dumbbell')).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Naam van de oefening'), 'Touwtje springen');
    await fireEvent.press(screen.getByText('Oefening opslaan'));
    const made = useTraining.getState().exercises.find((e) => e.name === 'Touwtje springen');
    expect(made).toMatchObject({ muscle: 'cardio', cardioKind: 'anders', incrementKg: 0, custom: true });
    expect(screen.getByText('Touwtje springen')).toBeTruthy();
  });
});

describe('cardio in de opslag', () => {
  it('houdt de sessies op volgorde van tijd en geeft elke een id', () => {
    const { addCardio } = useTraining.getState();
    addCardio({ at: '2026-12-03T10:00:00.000Z', kind: 'roeien', intensity: 'rustig', minutes: 20, kcal: 120 });
    addCardio({ at: '2026-12-01T10:00:00.000Z', kind: 'zwemmen', intensity: 'zwaar', minutes: 40, kcal: 500 });
    expect(sessions().map((s) => s.kind)).toEqual(['zwemmen', 'roeien']);
    expect(sessions().every((s) => typeof s.id === 'string' && s.id.length > 0)).toBe(true);
    useTraining.getState().removeCardio(sessions()[0].id);
    expect(sessions().map((s) => s.kind)).toEqual(['roeien']);
  });
});

describe('Cardio met route', () => {
  const MAP = 'Kaart van de hele route, met start en eind';
  const ride = {
    ...run,
    kind: 'fietsen' as const,
    distanceKm: 3.33,
    routeId: 'r1',
    movingSec: 600,
    stoppedSec: 0,
    maxKmh: 20.4,
    splits: [
      { km: 1, sec: 180 },
      { km: 1, sec: 180 },
      { km: 1, sec: 180 },
      { km: 0.33, sec: 60 },
    ],
  };

  it('een rit opent met kaart, waarden en tussentijden', async () => {
    await saveRoute('r1', trackFixes('fietsen', 20, 600).map((f) => ({ ...f })));
    useTraining.getState().addCardio(ride);
    await open('/training/cardio');
    expect(screen.queryByLabelText(MAP)).toBeNull();
    await fireEvent.press(screen.getByLabelText(/^Fietsen, 30 minuten/));
    expect(await screen.findByLabelText(MAP)).toBeTruthy();
    expect(screen.getByText('km/u snelste')).toBeTruthy();
    expect(screen.getByText('Per kilometer')).toBeTruthy();
    // 3,33 km in 600 s van bewegen is 20 km/u gemiddeld.
    expect(screen.getByText('20,0')).toBeTruthy();
  });

  it('een ontbrekende route toont geen kaart, wel de waarden', async () => {
    useTraining.getState().addCardio(ride);
    await open('/training/cardio');
    await fireEvent.press(screen.getByLabelText(/^Fietsen, 30 minuten/));
    expect(await screen.findByText('km/u snelste')).toBeTruthy();
    expect(screen.queryByLabelText(MAP)).toBeNull();
  });

  it('een oude sessie met route maar zonder tijden toont alleen de kaart', async () => {
    await saveRoute('r1', trackFixes('fietsen', 20, 600).map((f) => ({ ...f })));
    useTraining.getState().addCardio({ ...run, kind: 'fietsen', routeId: 'r1' });
    await open('/training/cardio');
    await fireEvent.press(screen.getByLabelText(/^Fietsen, 30 minuten/));
    expect(await screen.findByLabelText(MAP)).toBeTruthy();
    expect(screen.queryByText('km/u snelste')).toBeNull();
    expect(screen.queryByText('Per kilometer')).toBeNull();
  });

  it('een sessie zonder route blijft zoals hij was', async () => {
    useTraining.getState().addCardio(run);
    await open('/training/cardio');
    await fireEvent.press(screen.getByLabelText(/^Hardlopen, 30 minuten/));
    expect(screen.getByText('Verwijderen')).toBeTruthy();
    expect(screen.queryByLabelText(MAP)).toBeNull();
    expect(screen.queryByText('km/u snelste')).toBeNull();
  });
});
