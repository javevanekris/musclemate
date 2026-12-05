import * as Haptics from 'expo-haptics';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { clearAllData, loadDemoData, memoryStorage, setStorage, useSettings, useTraining } from '@/data';
import type { LoggedSet } from '@/domain/types';

jest.mock('expo-haptics', () => ({
  ...jest.requireActual('expo-haptics'),
  notificationAsync: jest.fn(() => Promise.resolve()),
}));

// Donderdag 3 december 2026, 17:00: de dag van de ontwerpen en de demodata.
const NOW = new Date(2026, 11, 3, 17);

beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
  setStorage(memoryStorage());
  clearAllData();
  useSettings.getState().update({ onboarded: true }); // de poort stuurt anders naar start/doel
  jest.mocked(Haptics.notificationAsync).mockClear();
});

afterEach(() => {
  jest.useRealTimers();
});

/** Helemaal leeg: ook geen schema's en oefeningen. */
function emptyStores() {
  useTraining.setState({ exercises: [], routines: [], workouts: [], active: null });
}

const open = (url: string) => renderRouter('./app', { initialUrl: url });
const noNaN = () => expect(JSON.stringify(screen.toJSON())).not.toContain('NaN');
const tick = (ms: number) => act(() => jest.advanceTimersByTime(ms));

const trainingUrls = [
  '/training',
  '/training/schema/push-a',
  '/training/oefeningen',
  '/training/sessie',
  '/training/rust',
  '/training/klaar',
  '/training/oefening/bankdrukken',
  '/training/historie',
  '/training/records',
  '/training/schijven',
];

describe('lege stores', () => {
  it.each([
    ['/training', "Nog geen schema's"],
    ['/training/schema/push-a', 'Schema niet gevonden'],
    ['/training/oefeningen', 'Geen oefeningen gevonden'],
    ['/training/sessie', 'Geen training bezig'],
    ['/training/rust', 'Geen training bezig'],
    ['/training/klaar', 'Geen training bezig'],
    ['/training/oefening/bankdrukken', 'Oefening niet gevonden'],
    ['/training/historie', 'Nog geen trainingen'],
    ['/training/records', 'Nog geen records'],
  ])('%s toont "%s"', async (url, title) => {
    emptyStores();
    await open(url);
    expect(screen.getByText(title)).toBeTruthy();
    noNaN();
  });

  it('/training/schijven zonder schijven toont "Geen schijven ingesteld"', async () => {
    useSettings.getState().update({ platesKg: [] });
    await open('/training/schijven');
    expect(screen.getByText('Geen schijven ingesteld')).toBeTruthy();
    noNaN();
  });

  it.each(trainingUrls)('%s rendert met alleen de standaardschema\'s', async (url) => {
    await open(url);
    expect(screen).toHavePathname(url);
    noNaN();
  });

  it('een oefening zonder sessies toont "Nog geen sessies"', async () => {
    await open('/training/oefening/bankdrukken');
    expect(screen.getByText('Bankdrukken')).toBeTruthy();
    expect(screen.getByText('Nog geen sessies')).toBeTruthy();
  });
});

describe('met demodata', () => {
  beforeEach(() => loadDemoData(NOW));

  it.each(trainingUrls)('%s rendert zonder NaN', async (url) => {
    await open(url);
    expect(screen).toHavePathname(url);
    noNaN();
  });

  it('Overzicht toont Push A en "Start training"', async () => {
    await open('/training');
    expect(screen.getAllByText('Push A').length).toBeGreaterThan(0);
    expect(screen.getByText('Start training')).toBeTruthy();
    expect(screen.getByText('Week 49, 3 van 4 gedaan')).toBeTruthy();
    expect(screen.getByText('Vandaag, ongeveer 50 min')).toBeTruthy();
  });

  it('na een opgeslagen training van vandaag toont het overzicht "Vandaag getraind"', async () => {
    const t = useTraining.getState();
    t.startWorkout('push-a');
    t.logSet({ exerciseId: 'bankdrukken', weightKg: 70, reps: 8 });
    // De laatste set kort voor het opslaan: een training eindigt bij Opslaan, tenzij dat pas veel later gebeurt.
    t.logSet({ exerciseId: 'bankdrukken', weightKg: 72.5, reps: 8, doneAt: new Date(NOW.getTime() + 40 * 60000).toISOString() });
    jest.setSystemTime(new Date(NOW.getTime() + 45 * 60000));
    useTraining.getState().finishWorkout();
    await open('/training');
    expect(screen.getByText('Vandaag getraind')).toBeTruthy();
    expect(screen.getAllByText('Push A').length).toBeGreaterThan(0);
    // 70 × 8 + 72,5 × 8 = 1140 kg, in Nederlandse notatie.
    expect(screen.getByText('45 min, 1.140 kg volume')).toBeTruthy();
    expect(screen.queryByText('Start training')).toBeNull();
    expect(screen.getByText('Week 49, 4 van 4 gedaan')).toBeTruthy();
    await fireEvent.press(screen.getByText('Bekijk geschiedenis'));
    expect(screen).toHavePathname('/training/historie');
  });

  it('na de training van vandaag start "Nog een training starten" het volgende schema', async () => {
    const t = useTraining.getState();
    t.startWorkout('push-a');
    t.logSet({ exerciseId: 'bankdrukken', weightKg: 70, reps: 8 });
    useTraining.getState().finishWorkout();
    await open('/training');
    expect(screen.getByText('Volgende: Push B')).toBeTruthy();
    await fireEvent.press(screen.getByText('Nog een training starten'));
    expect(useTraining.getState().active?.routineId).toBe('push-b');
    expect(screen).toHavePathname('/training/sessie');
  });

  it('Historie toont de maand en de recente trainingen', async () => {
    await open('/training/historie');
    expect(screen.getByText('December 2026')).toBeTruthy();
    expect(screen.getByText('wo 2 dec')).toBeTruthy();
    expect(screen.getAllByText('Legs A').length).toBeGreaterThan(0);
  });

  it('Records toont de beste set en het geschatte maximum', async () => {
    await open('/training/records');
    expect(screen.getByText('Deadlift')).toBeTruthy();
    expect(screen.getByText('130 kg × 5')).toBeTruthy();
    expect(screen.getByText('max 152 kg')).toBeTruthy();
  });

  it('Oefening toont de zwaarste set en het geschatte maximum', async () => {
    await open('/training/oefening/bankdrukken');
    expect(screen.getByText('kg, zwaarste set')).toBeTruthy();
    expect(screen.getByText('0,85 × lichaamsgewicht, geschat maximum 89 kg')).toBeTruthy();
  });

  it('Oefening toont de rust van het schema van de lopende training, anders die uit de instellingen', async () => {
    await open('/training/oefening/bankdrukken');
    expect(screen.getByText('2:00')).toBeTruthy();
    useTraining.getState().startWorkout('legs-a');
    await open('/training/oefening/bankdrukken');
    expect(screen.getByText('2:30')).toBeTruthy();
  });

  it('SetLoggen begint met de waarden van de vorige sessie, anders het plan', async () => {
    useTraining.getState().startWorkout('push-a');
    await open('/training/sessie');
    // Vorige keer bankdrukken (Push B, 30 november): 55 × 8, 70 × 8, 70 × 7.
    expect(screen.getByLabelText('55 kg')).toBeTruthy();
    expect(screen.getByLabelText('8 keer')).toBeTruthy();
    const log = (weightKg: number, reps: number) =>
      act(() => useTraining.getState().logSet({ exerciseId: 'bankdrukken', weightKg, reps }));
    await log(55, 8);
    await log(70, 8);
    await log(70, 7);
    // Set 4 was er vorige keer niet: het plan, 70 × 8.
    expect(screen.getByText('Set 4 van 4')).toBeTruthy();
    expect(screen.getByLabelText('70 kg')).toBeTruthy();
    expect(screen.getByLabelText('8 keer')).toBeTruthy();
  });
});

describe('Schijven', () => {
  it('met doel 71 toont de dichtstbijzijnde lagere belading van 70 kg', async () => {
    await open('/training/schijven?kg=71');
    expect(screen.getByText('Dichtstbijzijnde lagere belading')).toBeTruthy();
    expect(screen.getByText('70 kg')).toBeTruthy();
    expect(screen.getByText('1 × 25 kg')).toBeTruthy();
  });

  it('een doel onder het stanggewicht zegt dat dit de lichtste belading is, niet een lagere', async () => {
    await open('/training/schijven?kg=10');
    expect(screen.getByText('Lichtst mogelijke belading')).toBeTruthy();
    expect(screen.queryByText('Dichtstbijzijnde lagere belading')).toBeNull();
    expect(screen.getAllByText('20 kg').length).toBeGreaterThan(0);
  });

  it('rekent 102,5 kg uit met de schijven uit de instellingen', async () => {
    await open('/training/schijven?kg=102.5');
    expect(screen.getByText('1 × 25 kg')).toBeTruthy();
    expect(screen.getByText('1 × 15 kg')).toBeTruthy();
    expect(screen.getByText('1 × 1,25 kg')).toBeTruthy();
    expect(screen.queryByText('Dichtstbijzijnde lagere belading')).toBeNull();
  });

  it('het doelgewicht kan getypt worden met een komma', async () => {
    await open('/training/schijven?kg=60');
    await fireEvent.press(screen.getByLabelText('Doelgewicht typen'));
    await fireEvent.changeText(screen.getByLabelText('Doelgewicht'), '82,5');
    await fireEvent(screen.getByLabelText('Doelgewicht'), 'submitEditing');
    expect(screen.getByLabelText('82,5 kg')).toBeTruthy();
    expect(screen.getByText('1 × 25 kg')).toBeTruthy();
    expect(screen.getByText('1 × 5 kg')).toBeTruthy();
    expect(screen.getByText('1 × 1,25 kg')).toBeTruthy();
  });
});

describe('trainingsverloop', () => {
  it('Start training start de training en opent Set loggen', async () => {
    await open('/training');
    await fireEvent.press(screen.getByText('Start training'));
    expect(useTraining.getState().active?.routineId).toBe('push-a');
    expect(screen).toHavePathname('/training/sessie');
    expect(screen.getByText('Bankdrukken')).toBeTruthy();
    expect(screen.getByText('Set 1 van 4')).toBeTruthy();
  });

  it('met een actieve training toont het overzicht "Ga verder met training"', async () => {
    useTraining.getState().startWorkout('push-a');
    useTraining.getState().logSet({ exerciseId: 'bankdrukken', weightKg: 70, reps: 8 });
    await open('/training');
    await fireEvent.press(screen.getByText('Ga verder met training'));
    expect(useTraining.getState().active?.sets).toHaveLength(1);
    expect(screen).toHavePathname('/training/sessie');
    expect(screen.getByText('Set 2 van 4')).toBeTruthy();
  });

  it('Set klaar voegt één set toe aan de actieve training en opent de rust', async () => {
    useTraining.getState().startWorkout('push-a');
    await open('/training/sessie');
    await fireEvent.press(screen.getByText('Set klaar'));
    const sets = useTraining.getState().active!.sets;
    expect(sets).toHaveLength(1);
    expect(sets[0]).toMatchObject({ exerciseId: 'bankdrukken', weightKg: 70, reps: 8 });
    expect(screen).toHavePathname('/training/rust');
  });

  it('gewicht en herhalingen kunnen getypt worden, met komma of punt', async () => {
    useTraining.getState().startWorkout('push-a');
    await open('/training/sessie');
    await fireEvent.press(screen.getByLabelText('Gewicht typen'));
    await fireEvent.changeText(screen.getByLabelText('Gewicht'), '72,5');
    await fireEvent(screen.getByLabelText('Gewicht'), 'submitEditing');
    await fireEvent.press(screen.getByLabelText('Herhalingen typen'));
    await fireEvent.changeText(screen.getByLabelText('Herhalingen'), '10');
    await fireEvent(screen.getByLabelText('Herhalingen'), 'blur');
    expect(screen.getByLabelText('72,5 kg')).toBeTruthy();
    await fireEvent.press(screen.getByText('Set klaar'));
    expect(useTraining.getState().active!.sets[0]).toMatchObject({ weightKg: 72.5, reps: 10 });
  });

  it('getypt gewicht telt mee zonder blur of klaar op het toetsenbord', async () => {
    useTraining.getState().startWorkout('push-a');
    await open('/training/sessie');
    await fireEvent.press(screen.getByLabelText('Gewicht typen'));
    await fireEvent.changeText(screen.getByLabelText('Gewicht'), '72,5');
    await fireEvent.press(screen.getByText('Set klaar'));
    expect(useTraining.getState().active!.sets[0]).toMatchObject({ weightKg: 72.5, reps: 8 });
  });

  it('een leeggemaakt gewichtsveld laat het gewicht van het begin staan', async () => {
    useTraining.getState().startWorkout('push-a');
    await open('/training/sessie');
    await fireEvent.press(screen.getByLabelText('Gewicht typen'));
    await fireEvent.changeText(screen.getByLabelText('Gewicht'), '7');
    await fireEvent.changeText(screen.getByLabelText('Gewicht'), '');
    await fireEvent.press(screen.getByText('Set klaar'));
    expect(useTraining.getState().active!.sets[0]).toMatchObject({ weightKg: 70, reps: 8 });
  });

  it('getypte herhalingen tellen mee zonder blur of klaar op het toetsenbord', async () => {
    useTraining.getState().startWorkout('push-a');
    await open('/training/sessie');
    await fireEvent.press(screen.getByLabelText('Herhalingen typen'));
    await fireEvent.changeText(screen.getByLabelText('Herhalingen'), '10');
    await fireEvent.press(screen.getByText('Set klaar'));
    expect(useTraining.getState().active!.sets[0]).toMatchObject({ weightKg: 70, reps: 10 });
  });

  it('ongeldige invoer laat het gewicht ongemoeid', async () => {
    useTraining.getState().startWorkout('push-a');
    await open('/training/sessie');
    await fireEvent.press(screen.getByLabelText('Gewicht typen'));
    await fireEvent.changeText(screen.getByLabelText('Gewicht'), 'abc');
    await fireEvent(screen.getByLabelText('Gewicht'), 'submitEditing');
    expect(screen.getByLabelText('70 kg')).toBeTruthy();
  });

  it('de stappers passen gewicht en herhalingen aan', async () => {
    useTraining.getState().startWorkout('push-a');
    await open('/training/sessie');
    await fireEvent.press(screen.getByLabelText('Gewicht +2,5'));
    await fireEvent.press(screen.getByLabelText('Herhalingen −1'));
    await fireEvent.press(screen.getByText('Set klaar'));
    expect(useTraining.getState().active!.sets[0]).toMatchObject({ weightKg: 72.5, reps: 7 });
  });

  it('Rust telt af vanaf de rusttijd van het schema, met −15 s, +15 s, Overslaan en een tik op nul', async () => {
    useSettings.getState().update({ restSec: 120 });
    const push = useTraining.getState().routines.find((r) => r.id === 'push-a')!;
    useTraining.getState().saveRoutine({ ...push, restSec: 90 });
    useTraining.getState().startWorkout('push-a');
    await open('/training/sessie');
    expect(screen.getByText('Daarna 1:30 rust')).toBeTruthy();
    await fireEvent.press(screen.getByText('Set klaar'));
    expect(screen).toHavePathname('/training/rust');
    expect(screen.getByText('1:30')).toBeTruthy();
    await tick(18000);
    expect(screen.getByText('1:12')).toBeTruthy();
    await fireEvent.press(screen.getByText('+15 s'));
    expect(screen.getByText('1:27')).toBeTruthy();
    await fireEvent.press(screen.getByText('−15 s'));
    await fireEvent.press(screen.getByText('−15 s'));
    expect(screen.getByText('0:57')).toBeTruthy();
    expect(Haptics.notificationAsync).not.toHaveBeenCalled();
    await tick(57000);
    expect(screen.getByText('0:00')).toBeTruthy();
    expect(Haptics.notificationAsync).toHaveBeenCalledTimes(1);
    await tick(5000);
    expect(Haptics.notificationAsync).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByText('Verder'));
    expect(screen).toHavePathname('/training/sessie');
    expect(screen.getByText('Set 2 van 4')).toBeTruthy();
  });

  it('een training zonder schema rust zo lang als in de instellingen', async () => {
    useSettings.getState().update({ restSec: 120 });
    const push = useTraining.getState().routines.find((r) => r.id === 'push-a')!;
    useTraining.getState().saveRoutine({ ...push, restSec: 90 });
    useTraining.getState().startWorkout(null);
    useTraining.getState().logSet({ exerciseId: 'bankdrukken', weightKg: 70, reps: 8 });
    await open('/training/rust');
    expect(screen.getByText('2:00')).toBeTruthy();
  });

  it('de rusttijd volgt de tijd van de laatste set, ook na een tijd op de achtergrond', async () => {
    useTraining.getState().startWorkout('push-a');
    useTraining.getState().logSet({ exerciseId: 'bankdrukken', weightKg: 70, reps: 8, doneAt: new Date(NOW.getTime() - 50000).toISOString() });
    await open('/training/rust');
    expect(screen.getByText('1:10')).toBeTruthy();
    expect(screen.getByText('Hierna')).toBeTruthy();
    expect(screen.getByText('Set 2 van 4, 70 kg × 8')).toBeTruthy();
  });

  it('de trainingstijd loopt vanaf de start', async () => {
    useTraining.setState({
      active: { id: 'x', routineId: 'push-a', name: 'Push A', startedAt: new Date(NOW.getTime() - (24 * 60 + 10) * 1000).toISOString(), finishedAt: null, sets: [] },
    });
    await open('/training/sessie');
    expect(screen.getByText('24:10')).toBeTruthy();
    await tick(5000);
    expect(screen.getByText('24:15')).toBeTruthy();
  });

  it('na de laatste geplande set opent Training klaar en Opslaan rondt af', async () => {
    const start = new Date(NOW.getTime() - 52 * 60000);
    const at = (min: number) => new Date(start.getTime() + min * 60000).toISOString();
    const s = (exerciseId: string, weightKg: number, reps: number, min: number): LoggedSet => ({ exerciseId, weightKg, reps, doneAt: at(min) });
    useTraining.setState({
      active: {
        id: 'nu', routineId: 'push-a', name: 'Push A', startedAt: start.toISOString(), finishedAt: null,
        sets: [
          s('bankdrukken', 70, 8, 3), s('bankdrukken', 70, 8, 7), s('bankdrukken', 70, 7, 11), s('bankdrukken', 70, 8, 15),
          s('schouderdrukken', 40, 10, 19), s('schouderdrukken', 40, 10, 23), s('schouderdrukken', 40, 9, 27),
          s('incline-dumbbell-press', 24, 10, 31), s('incline-dumbbell-press', 24, 10, 35), s('incline-dumbbell-press', 24, 10, 39),
          s('triceps-pushdown', 25, 12, 43), s('triceps-pushdown', 25, 12, 47),
        ],
      },
    });
    await open('/training/sessie');
    expect(screen.getByText('Set 3 van 3')).toBeTruthy();
    await fireEvent.press(screen.getByText('Set klaar'));
    expect(screen).toHavePathname('/training/klaar');
    expect(screen.getByText('52')).toBeTruthy();
    expect(screen.getByText('minuten')).toBeTruthy();
    // 70 × 31 + 40 × 29 + 24 × 30 + 25 × 36
    expect(screen.getByText('4.950')).toBeTruthy();
    expect(screen.getByText('13')).toBeTruthy();
    expect(screen.getByText('70 kg: 8, 8, 7, 8')).toBeTruthy();
    expect(screen.getByText(/Blijf met bankdrukken op 70 kg tot alle vier sets 8 halen\./)).toBeTruthy();
    expect(screen.getByText(/Triceps pushdown kan naar 27,5 kg\./)).toBeTruthy();
    await fireEvent.press(screen.getByText('Notitie toevoegen'));
    await fireEvent.changeText(screen.getByLabelText('Notitie'), 'Goed gegaan');
    await fireEvent.press(screen.getByText('Opslaan'));
    const st = useTraining.getState();
    expect(st.active).toBeNull();
    expect(st.workouts).toHaveLength(1);
    expect(st.workouts[0]).toMatchObject({ id: 'nu', note: 'Goed gegaan' });
    expect(st.workouts[0].sets).toHaveLength(13);
  });

  it('een per ongeluk gestarte training zonder sets is vanuit Set loggen te stoppen', async () => {
    useTraining.getState().startWorkout('push-a');
    await open('/training/sessie');
    await fireEvent.press(screen.getByText('Training stoppen'));
    expect(screen).toHavePathname('/training/klaar');
    await fireEvent.press(screen.getByText('Stoppen zonder opslaan'));
    expect(useTraining.getState().active).toBeNull();
    expect(useTraining.getState().workouts).toHaveLength(0);
    expect(screen).toHavePathname('/training');
    expect(screen.queryByText('Ga verder met training')).toBeNull();
    expect(screen.getByText('Start training')).toBeTruthy();
  });

  it('een training met sets weggooien vraagt eerst om bevestiging', async () => {
    useTraining.getState().startWorkout('push-a');
    useTraining.getState().logSet({ exerciseId: 'bankdrukken', weightKg: 70, reps: 8 });
    await open('/training/sessie');
    await fireEvent.press(screen.getByText('Training nu afronden'));
    expect(screen).toHavePathname('/training/klaar');
    // Opslaan blijft de hoofdknop; weggooien is een tekstknop.
    expect(screen.getByText('Opslaan')).toBeTruthy();
    await fireEvent.press(screen.getByText('Training weggooien'));
    expect(screen.getByText('Training weggooien? De gelogde sets gaan verloren.')).toBeTruthy();
    expect(useTraining.getState().active?.sets).toHaveLength(1);
    await fireEvent.press(screen.getByText('Annuleren'));
    expect(screen.queryByText('Training weggooien? De gelogde sets gaan verloren.')).toBeNull();
    expect(useTraining.getState().active?.sets).toHaveLength(1);
    await fireEvent.press(screen.getByText('Training weggooien'));
    await fireEvent.press(screen.getByText('Weggooien'));
    expect(useTraining.getState().active).toBeNull();
    expect(useTraining.getState().workouts).toHaveLength(0);
    expect(screen).toHavePathname('/training');
    expect(screen.queryByText('Ga verder met training')).toBeNull();
  });

  it('Klaar meldt een record ten opzichte van eerdere trainingen', async () => {
    loadDemoData(NOW);
    useTraining.getState().startWorkout('push-a');
    useTraining.getState().logSet({ exerciseId: 'bankdrukken', weightKg: 72.5, reps: 8 });
    await open('/training/klaar');
    expect(screen.getByText('Record')).toBeTruthy();
    expect(screen.getByText('Bankdrukken: 72,5 kg × 8, geschat maximum 92 kg, was 89 kg.')).toBeTruthy();
  });
});

describe('schema bewerken en oefening kiezen', () => {
  it('een trainingsdag kiezen slaat het schema op', async () => {
    await open('/training/schema/push-a');
    await fireEvent.press(screen.getByLabelText('vrijdag'));
    expect(useTraining.getState().routines.find((r) => r.id === 'push-a')!.weekday).toBe(5);
    await fireEvent.press(screen.getByLabelText('vrijdag'));
    expect(useTraining.getState().routines.find((r) => r.id === 'push-a')!.weekday).toBeNull();
  });

  it('een dag die al bezet is gaat naar het gekozen schema; het schema dat er stond krijgt geen vaste dag', async () => {
    const day = (id: string) => useTraining.getState().routines.find((r) => r.id === id)!.weekday;
    expect(day('push-a')).toBe(4);
    await open('/training/schema/pull-a');
    await fireEvent.press(screen.getByLabelText('donderdag'));
    expect(day('pull-a')).toBe(4);
    expect(day('push-a')).toBeNull();
    // Schema's op andere dagen blijven staan.
    expect(day('push-b')).toBe(1);
    expect(day('legs-a')).toBe(3);
  });

  it('sets, herhalingen en gewicht van een oefening aanpassen', async () => {
    await open('/training/schema/push-a');
    await fireEvent.press(screen.getByLabelText('Bankdrukken: 4 sets'));
    await fireEvent.press(screen.getByLabelText('Sets +1'));
    await fireEvent.press(screen.getByLabelText('Bankdrukken: 70 kg'));
    await fireEvent.press(screen.getByLabelText('Gewicht typen'));
    await fireEvent.changeText(screen.getByLabelText('Gewicht'), '72.5');
    await fireEvent(screen.getByLabelText('Gewicht'), 'submitEditing');
    expect(useTraining.getState().routines.find((r) => r.id === 'push-a')!.items[0]).toEqual({
      exerciseId: 'bankdrukken', sets: 5, reps: 8, weightKg: 72.5,
    });
  });

  it('de rust tussen sets hoort bij het schema en is daar aan te passen', async () => {
    useSettings.getState().update({ restSec: 120 });
    await open('/training/schema/legs-a');
    // Legs A rust 2:30 in de seed, los van de 2:00 uit de instellingen.
    await fireEvent.press(screen.getByText('Rust tussen sets'));
    expect(screen.getByLabelText('2:30')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Rust +15 s'));
    expect(useTraining.getState().routines.find((r) => r.id === 'legs-a')!.restSec).toBe(165);
    await fireEvent.press(screen.getByLabelText('Rust −15 s'));
    await fireEvent.press(screen.getByLabelText('Rust −15 s'));
    expect(useTraining.getState().routines.find((r) => r.id === 'legs-a')!.restSec).toBe(135);
    expect(useSettings.getState().settings.restSec).toBe(120);
  });

  it('Oefening toevoegen opent de lijst en + voegt de oefening toe aan het schema', async () => {
    await open('/training/schema/push-a');
    await fireEvent.press(screen.getByText('Oefening toevoegen'));
    expect(screen).toHavePathname('/training/oefeningen');
    await fireEvent.press(screen.getByLabelText('Dumbbell fly toevoegen'));
    const items = useTraining.getState().routines.find((r) => r.id === 'push-a')!.items;
    expect(items).toHaveLength(5);
    expect(items[4].exerciseId).toBe('dumbbell-fly');
    expect(screen).toHavePathname('/training/schema/push-a');
  });

  it('zoeken in de oefeningen kijkt over alle spiergroepen', async () => {
    await open('/training/oefeningen');
    await fireEvent.changeText(screen.getByLabelText('Zoek oefening'), 'squat');
    expect(screen.getByText('Squat')).toBeTruthy();
    expect(screen.getByText('Frontsquat')).toBeTruthy();
    expect(screen.queryByText('Bankdrukken')).toBeNull();
  });

  it('Schema maken maakt een nieuw schema en opent het', async () => {
    await open('/training');
    await fireEvent.press(screen.getByText('Schema maken'));
    const routines = useTraining.getState().routines;
    expect(routines).toHaveLength(5);
    const created = routines[4];
    expect(created.items).toEqual([]);
    expect(screen).toHavePathname(`/training/schema/${created.id}`);
  });

  it('Schema verwijderen vraagt eerst om bevestiging', async () => {
    await open('/training/schema/legs-a');
    await fireEvent.press(screen.getByText('Schema verwijderen'));
    expect(useTraining.getState().routines).toHaveLength(4);
    await fireEvent.press(screen.getByText('Tik nogmaals om te verwijderen'));
    expect(useTraining.getState().routines.map((r) => r.id)).not.toContain('legs-a');
  });
});

describe('gevonden bugs', () => {
  beforeEach(() => loadDemoData(NOW));

  it('Set klaar onthoudt welk gewicht het schema vroeg', async () => {
    await open('/training');
    await fireEvent.press(screen.getByText('Start training'));
    await fireEvent.press(screen.getByText('Set klaar'));
    const [logged] = useTraining.getState().active!.sets;
    const plan = useTraining.getState().routines.find((r) => r.id === useTraining.getState().active!.routineId)!.items[0];
    expect(logged.planKg).toBe(plan.weightKg);
  });

  it('pas de volgende ochtend opslaan geeft de laatste set als eindtijd, niet het moment van opslaan', async () => {
    const t = useTraining.getState();
    t.startWorkout('push-a');
    t.logSet({ exerciseId: 'bankdrukken', weightKg: 70, reps: 8, doneAt: new Date(2026, 11, 3, 17, 50).toISOString() });
    jest.setSystemTime(new Date(2026, 11, 4, 7, 0));
    await open('/training/klaar');
    expect(screen.getByText('Donderdag 3 december, 17:00 tot 17:50')).toBeTruthy();
    expect(screen.getByText('50')).toBeTruthy();
    await fireEvent.press(screen.getByText('Opslaan'));
    const saved = useTraining.getState().workouts.at(-1)!;
    expect(saved.finishedAt).toBe(new Date(2026, 11, 3, 17, 50).toISOString());
  });

  it('Klaar schrijft "1 minuut" bij een training van één minuut', async () => {
    useTraining.getState().startWorkout('push-a');
    jest.setSystemTime(new Date(NOW.getTime() + 60000));
    await open('/training/klaar');
    expect(screen.getByText('minuut')).toBeTruthy();
    expect(screen.queryByText('minuten')).toBeNull();
  });
});
