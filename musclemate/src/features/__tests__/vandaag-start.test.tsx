import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { AppState, type AppStateStatus } from 'react-native';

import {
  clearAllData, loadDemoData, memoryStorage, setBuiltinReference, setStorage, useBody, useNutrition, useSettings, useSleep, useTraining,
} from '@/data';
import { parseReference } from '@/domain/calibration';
import { health as realHealth, setHealth, type HealthAccess } from '@/services/health';
import { setScale } from '@/services/scale';
import type { ScaleService } from '@/services/scale';

// Donderdag 3 december 2026, 17:00: de dag van de ontwerpen en de demodata.
const NOW = new Date(2026, 11, 3, 17);

// De eerste test laadt de hele routeboom; met een koude cache duurt dat langer dan 5 s.
jest.setTimeout(30000);

beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
  setStorage(memoryStorage());
  clearAllData();
  useSettings.getState().update({ onboarded: true });
});

afterEach(() => {
  setScale(null);
  setHealth(null);
  setBuiltinReference(null);
  jest.useRealTimers();
});

const open = (url: string) => renderRouter('./app', { initialUrl: url });
const noNaN = () => expect(JSON.stringify(screen.toJSON())).not.toContain('NaN');
const settings = () => useSettings.getState().settings;
const firstRun = () => useSettings.getState().update({ onboarded: false });
const fakeHealth = (access: HealthAccess) => setHealth({ ...realHealth, requestAccess: () => Promise.resolve(access) });
const fakeScale = (): ScaleService => ({
  scan: (onDevice) => {
    onDevice({ id: 'ev1', name: 'Evolve EV10765' });
    return () => undefined;
  },
  measure: () => ({ result: Promise.reject(new Error('niet nodig')), cancel: () => undefined }),
});

describe('Vandaag met lege stores', () => {
  beforeEach(() => useTraining.setState({ routines: [], workouts: [], active: null }));

  it('toont een lege staat met een hint, zonder NaN', async () => {
    await open('/');
    expect(screen.getByText('Nog geen schema voor vandaag')).toBeTruthy();
    expect(screen.getByText('Schema maken')).toBeTruthy();
    expect(screen.getByText('Donderdag 3 december')).toBeTruthy();
    noNaN();
  });

  it('toont kcal, slaap en gewicht zonder gegevens', async () => {
    await open('/');
    expect(screen.getByText('2.400')).toBeTruthy();
    expect(screen.getByText('0 van 2.400')).toBeTruthy();
    expect(screen.getByText('Nog niet gewogen')).toBeTruthy();
    expect(screen.getByText('Nog geen slaap ingevoerd')).toBeTruthy();
    noNaN();
  });

  it('zonder doelen toont het geen NaN', async () => {
    useSettings.getState().update({ goalWeightKg: null, goalKcal: 0, goalSleepMin: 0 });
    await open('/');
    noNaN();
  });
});

describe('Vandaag met demodata', () => {
  beforeEach(() => loadDemoData(NOW));

  it('toont Push A, 760 kcal over en de datum', async () => {
    await open('/');
    expect(screen.getByText('Push A')).toBeTruthy();
    expect(screen.getByText('760')).toBeTruthy();
    expect(screen.getByText('kcal over')).toBeTruthy();
    expect(screen.getByText('1.640 van 2.400')).toBeTruthy();
    expect(screen.getByText('Donderdag 3 december')).toBeTruthy();
    expect(screen.getByText('4 oefeningen, ongeveer 50 min')).toBeTruthy();
    expect(screen.getByText('Eerste oefening: bankdrukken met 70 kg')).toBeTruthy();
    expect(screen.getByText('Start training')).toBeTruthy();
    noNaN();
  });

  it('toont slaap en gewicht met de voortgang naar het doel', async () => {
    await open('/');
    expect(screen.getByText('7:12')).toBeTruthy();
    expect(screen.getByText('uur geslapen')).toBeTruthy();
    expect(screen.getByText('Doel 8 uur')).toBeTruthy();
    expect(screen.getByText('82,40')).toBeTruthy();
    expect(screen.getByText('kg vanochtend')).toBeTruthy();
    expect(screen.getByText('Doel 80,0 kg')).toBeTruthy();
    const bars = screen.getAllByRole('progressbar').map((b) => b.props.accessibilityValue.now);
    expect(bars).toEqual([68, 90, 61]);
  });

  it('boven het doel staat er "kcal erover"', async () => {
    useSettings.getState().update({ goalKcal: 1500 });
    await open('/');
    expect(screen.getByText('140')).toBeTruthy();
    expect(screen.getByText('kcal erover')).toBeTruthy();
  });

  it('Start training start het schema en opent de sessie', async () => {
    await open('/');
    await fireEvent.press(screen.getByText('Start training'));
    expect(useTraining.getState().active?.routineId).toBe('push-a');
    expect(screen).toHavePathname('/training/sessie');
  });

  it('een lopende training heeft "Ga verder met training"', async () => {
    useTraining.getState().startWorkout('push-a');
    await open('/');
    expect(screen.getByText('Ga verder met training')).toBeTruthy();
    expect(screen.queryByText('Start training')).toBeNull();
  });

  it('na een training van vandaag staat er "Vandaag getraind"', async () => {
    useTraining.getState().startWorkout('push-a');
    useTraining.getState().logSet({ exerciseId: 'bankdrukken', weightKg: 70, reps: 8 });
    useTraining.getState().finishWorkout();
    await open('/');
    expect(screen.getByText('Vandaag getraind')).toBeTruthy();
    expect(screen.queryByText('Start training')).toBeNull();
  });

  it('de kcal-rij opent Voeding', async () => {
    await open('/');
    await fireEvent.press(screen.getByText('kcal over'));
    expect(screen).toHavePathname('/voeding');
  });

  it('het tandwiel opent Instellingen', async () => {
    await open('/');
    await fireEvent.press(screen.getByLabelText('Instellingen'));
    expect(screen).toHavePathname('/instellingen');
  });

  it('de slaaprij opent Slaap', async () => {
    await open('/');
    await fireEvent.press(screen.getByText('uur geslapen'));
    expect(screen).toHavePathname('/slaap');
  });

  it('de gewichtsrij opent Gewicht', async () => {
    await open('/');
    await fireEvent.press(screen.getByText('kg vanochtend'));
    expect(screen).toHavePathname('/gewicht');
  });
});

describe('start', () => {
  beforeEach(() => firstRun());

  it('Doel: een doel kiezen zet het kcal-voorstel en Verder gaat naar Health', async () => {
    await open('/start/doel');
    expect(screen.getByText('Stap 2 van 4')).toBeTruthy();
    expect(screen.getByText('Voorstel: 2.650 kcal en 160 g eiwit per dag.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Spiermassa opbouwen'));
    expect(settings()).toMatchObject({ goalType: 'opbouwen', goalKcal: 2900 });
    expect(screen.getByText('Voorstel: 2.900 kcal en 160 g eiwit per dag.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Afvallen en sterker worden'));
    expect(settings()).toMatchObject({ goalType: 'afvallen', goalKcal: 2400 });
    await fireEvent.press(screen.getByText('Verder'));
    expect(screen).toHavePathname('/start/health');
  });

  it('Doel: een doel kiezen zet ook de koolhydraat- en vetgrammen bij het kcal-doel, ongeacht eerdere keuzes', async () => {
    await open('/start/doel');
    await fireEvent.press(screen.getByText('Spiermassa opbouwen'));
    expect(settings()).toMatchObject({ goalKcal: 2900, goalProteinG: 160, goalCarbsG: 341, goalFatG: 100 });
    await fireEvent.press(screen.getByText('Afvallen en sterker worden'));
    expect(settings()).toMatchObject({ goalKcal: 2400, goalProteinG: 160, goalCarbsG: 265, goalFatG: 78 });
  });

  it('Doel: Verder past het voorstel toe op het ongewijzigde standaarddoel', async () => {
    await open('/start/doel');
    await fireEvent.press(screen.getByText('Verder'));
    expect(settings()).toMatchObject({ goalType: 'behouden', goalKcal: 2650, goalCarbsG: 303, goalFatG: 89 });
  });

  it('Doel: doelgewicht en trainingen per week zijn te typen', async () => {
    await open('/start/doel');
    await fireEvent.changeText(screen.getByLabelText('Doelgewicht'), '80,5');
    await fireEvent(screen.getByLabelText('Doelgewicht'), 'submitEditing');
    expect(settings().goalWeightKg).toBe(80.5);
    await fireEvent.changeText(screen.getByLabelText('Trainingen per week'), '3');
    await fireEvent(screen.getByLabelText('Trainingen per week'), 'submitEditing');
    expect(settings().workoutsPerWeek).toBe(3);
  });

  it('Doel: Gewicht nu komt uit de laatste meting', async () => {
    useBody.getState().addWeight({ at: NOW.toISOString(), weightKg: 82.4, source: 'handmatig' });
    await open('/start/doel');
    expect(screen.getByText('82,40 kg')).toBeTruthy();
  });

  it('Health: Toegang geven met "granted" zet healthEnabled en gaat naar de weegschaal', async () => {
    fakeHealth('granted');
    await open('/start/health');
    expect(screen.getByText('Stap 3 van 4')).toBeTruthy();
    await fireEvent.press(screen.getByText('Toegang geven'));
    expect(settings().healthEnabled).toBe(true);
    expect(screen).toHavePathname('/start/weegschaal');
  });

  it('Health: "unavailable" toont een gewone regel en laat je verder gaan', async () => {
    fakeHealth('unavailable');
    await open('/start/health');
    await fireEvent.press(screen.getByText('Toegang geven'));
    expect(settings().healthEnabled).toBe(false);
    expect(
      screen.getByText('Apple Health is op dit toestel niet beschikbaar. Je kunt alles handmatig invoeren.'),
    ).toBeTruthy();
    expect(screen).toHavePathname('/start/health');
    await fireEvent.press(screen.getByText('Verder'));
    expect(screen).toHavePathname('/start/weegschaal');
  });

  it('Health: "denied" laat healthEnabled uit en toont een regel', async () => {
    fakeHealth('denied');
    await open('/start/health');
    await fireEvent.press(screen.getByText('Toegang geven'));
    expect(settings().healthEnabled).toBe(false);
    expect(screen.getByText(/Geen toegang gekregen/)).toBeTruthy();
    expect(screen.getByText('Verder')).toBeTruthy();
  });

  it('Health: met de terugval (zonder HealthKit) is Apple Health niet beschikbaar', async () => {
    await open('/start/health');
    await fireEvent.press(screen.getByText('Toegang geven'));
    await act(async () => undefined);
    expect(screen.getByText(/niet beschikbaar/)).toBeTruthy();
  });

  it('Health: Nu overslaan gaat door zonder Health aan te zetten', async () => {
    await open('/start/health');
    await fireEvent.press(screen.getByText('Nu overslaan'));
    expect(settings().healthEnabled).toBe(false);
    expect(screen).toHavePathname('/start/weegschaal');
  });

  it('Weegschaal: een gevonden apparaat is te koppelen', async () => {
    setScale(fakeScale());
    await open('/start/weegschaal');
    expect(screen.getByText('Stap 4 van 4')).toBeTruthy();
    expect(screen.getByText('Evolve EV10765')).toBeTruthy();
    await fireEvent.press(screen.getByText('Koppelen'));
    expect(settings().scale).toEqual({ id: 'ev1', name: 'Evolve EV10765' });
    expect(screen.getByText('Gekoppeld')).toBeTruthy();
  });

  it('Weegschaal: zonder apparaat verschijnt na een tijd "Geen weegschaal gevonden"', async () => {
    await open('/start/weegschaal');
    expect(screen.getByText('Weegschaal zoeken...')).toBeTruthy();
    await act(() => jest.advanceTimersByTime(21000));
    expect(screen.getByText('Geen weegschaal gevonden')).toBeTruthy();
    expect(screen.getByText('Opnieuw zoeken')).toBeTruthy();
  });

  it('Weegschaal: lengte, geboortejaar en geslacht komen in het profiel', async () => {
    await open('/start/weegschaal');
    await fireEvent.changeText(screen.getByLabelText('Lengte'), '180');
    await fireEvent(screen.getByLabelText('Lengte'), 'submitEditing');
    await fireEvent.changeText(screen.getByLabelText('Geboortejaar'), '1990');
    await fireEvent(screen.getByLabelText('Geboortejaar'), 'submitEditing');
    await fireEvent.press(screen.getByText('Man'));
    expect(settings().profile).toEqual({ heightCm: 180, birthYear: 1990, sex: 'm' });
    await fireEvent.press(screen.getByText('Vrouw'));
    expect(settings().profile.sex).toBe('v');
    expect(screen.getByText(/alleen .*lichaamssamenstelling/i)).toBeTruthy();
    // IJken hoort bij Instellingen, niet bij de eerste keer.
    expect(screen.queryByLabelText('IJkcode')).toBeNull();
  });

  it('Weegschaal: een geboortejaar dat geen vier cijfers is wordt geweigerd', async () => {
    await open('/start/weegschaal');
    await fireEvent.changeText(screen.getByLabelText('Geboortejaar'), '90');
    await fireEvent(screen.getByLabelText('Geboortejaar'), 'submitEditing');
    expect(settings().profile.birthYear).toBeNull();
    expect(screen.getByText('Vul een jaar van vier cijfers in, bijvoorbeeld 1990')).toBeTruthy();
  });

  it('Later koppelen zet onboarded en opent Vandaag', async () => {
    await open('/start/weegschaal');
    expect(settings().onboarded).toBe(false);
    await fireEvent.press(screen.getByText('Later koppelen'));
    expect(settings().onboarded).toBe(true);
    expect(screen).toHavePathname('/');
  });

  it('Klaar zet onboarded en opent Vandaag', async () => {
    await open('/start/weegschaal');
    await fireEvent.press(screen.getByText('Klaar'));
    expect(settings().onboarded).toBe(true);
    expect(screen).toHavePathname('/');
  });

  it('de hele eerste keer: van Doel naar Vandaag', async () => {
    fakeHealth('granted');
    await open('/start/doel');
    await fireEvent.press(screen.getByText('Verder'));
    await fireEvent.press(screen.getByText('Toegang geven'));
    await fireEvent.press(screen.getByText('Later koppelen'));
    expect(screen).toHavePathname('/');
    expect(settings().onboarded).toBe(true);
  });
});

describe('start vanuit Instellingen (al onboarded)', () => {
  it('Health: Nu overslaan en Toegang geven keren terug naar Instellingen', async () => {
    fakeHealth('granted');
    await open('/instellingen');
    await fireEvent.press(screen.getByText('Apple Health'));
    expect(screen).toHavePathname('/start/health');
    expect(screen.queryByText(/Stap \d van 4/)).toBeNull();
    await fireEvent.press(screen.getByText('Toegang geven'));
    expect(settings().healthEnabled).toBe(true);
    expect(screen).toHavePathname('/instellingen');
    expect(settings().onboarded).toBe(true);
  });

  it('Weegschaal: Klaar keert terug naar Instellingen en laat het schema met rust', async () => {
    await open('/instellingen');
    await fireEvent.press(screen.getByText('Weegschaal'));
    expect(screen).toHavePathname('/start/weegschaal');
    await fireEvent.press(screen.getByText('Klaar'));
    expect(screen).toHavePathname('/instellingen');
  });

  it('Health: Terug gaat naar Instellingen, niet naar Doel', async () => {
    await open('/instellingen');
    await fireEvent.press(screen.getByText('Apple Health'));
    await fireEvent.press(screen.getByText('Terug'));
    expect(screen).toHavePathname('/instellingen');
  });

  // Een verzonnen rapport, zie domain/__tests__/calibration.test.ts.
  const CODE = 'MM1;80;25,300,295,250,245,22,270,265.5,225,220.5;64;3.4;46.9;36.8;3.6,3.7,28,10.4,10.6;0.9,0.9,8.4,2.7,2.7';

  it('Weegschaal: een geplakte ijkcode wordt bewaard en is weer te wissen', async () => {
    await open('/start/weegschaal');
    await fireEvent.changeText(screen.getByLabelText('IJkcode'), CODE);
    await fireEvent.press(screen.getByText('IJken'));
    expect(settings().scaleReference).toMatchObject({ weightKg: 80, ffmKg: 64, boneKg: 3.4 });
    expect(screen.getByText('80,00 kg met 20,0% vet')).toBeTruthy();
    expect(screen.queryByLabelText('IJkcode')).toBeNull();
    await fireEvent.press(screen.getByText('IJking wissen'));
    expect(settings().scaleReference).toBeNull();
    expect(screen.getByLabelText('IJkcode')).toBeTruthy();
  });

  it('Weegschaal: een ingebouwde ijking staat er zonder invoerveld en is niet te wissen', async () => {
    setBuiltinReference(parseReference(CODE));
    await open('/start/weegschaal');
    expect(screen.getByText('80,00 kg met 20,0% vet')).toBeTruthy();
    expect(screen.getByText(/De ijking zit in de app/)).toBeTruthy();
    expect(screen.queryByLabelText('IJkcode')).toBeNull();
    expect(screen.queryByText('IJking wissen')).toBeNull();
  });

  it('Weegschaal: een ijkcode die niet klopt wordt geweigerd', async () => {
    await open('/start/weegschaal');
    await fireEvent.changeText(screen.getByLabelText('IJkcode'), 'MM1;80;25,300');
    await fireEvent.press(screen.getByText('IJken'));
    expect(settings().scaleReference).toBeNull();
    expect(screen.getByText('Deze code klopt niet. Plak hem precies zoals je hem kreeg.')).toBeTruthy();
  });
});

describe('Instellingen', () => {
  it('rendert met lege stores, zonder NaN', async () => {
    await open('/instellingen');
    expect(screen.getByText('Instellingen')).toBeTruthy();
    expect(screen.getByText('Voorbeelddata laden')).toBeTruthy();
    expect(screen.getByText('Alles wissen')).toBeTruthy();
    expect(screen.queryByText(/CSV/)).toBeNull();
    noNaN();
  });

  it('rendert met demodata, zonder NaN', async () => {
    loadDemoData(NOW);
    await open('/instellingen');
    expect(screen.getByDisplayValue('2.400')).toBeTruthy();
    expect(screen.getByDisplayValue('80,0')).toBeTruthy();
    expect(screen.getByDisplayValue('8')).toBeTruthy();
    noNaN();
  });

  it('een ander kcal-doel houdt de verdeling en rekent alle grammen om', async () => {
    useSettings.getState().update({ goalKcal: 2400, goalProteinG: 160, goalCarbsG: 260, goalFatG: 75 });
    await open('/instellingen');
    expect(screen.getByText('27 / 44 / 29')).toBeTruthy();
    await fireEvent(screen.getByLabelText('Calorieën'), 'focus');
    await fireEvent.changeText(screen.getByLabelText('Calorieën'), '3000');
    expect(settings()).toMatchObject({ goalKcal: 3000, goalProteinG: 200, goalCarbsG: 325, goalFatG: 94 });
    expect(screen.getByText('27 / 44 / 29')).toBeTruthy();
  });

  it('een ander eiwitdoel houdt de kcal en verdeelt de rest in de koolhydraat- en vetverhouding', async () => {
    useSettings.getState().update({ goalKcal: 2400, goalProteinG: 160, goalCarbsG: 260, goalFatG: 75 });
    await open('/instellingen');
    await fireEvent(screen.getByLabelText('Eiwit'), 'focus');
    await fireEvent.changeText(screen.getByLabelText('Eiwit'), '200');
    const s = settings();
    expect(s.goalKcal).toBe(2400);
    expect(s.goalProteinG).toBe(200);
    expect(Math.abs(s.goalProteinG * 4 + s.goalCarbsG * 4 + s.goalFatG * 9 - 2400)).toBeLessThanOrEqual(10);
    // Koolhydraten en vet blijven in dezelfde verhouding (1040 : 675 kcal).
    expect((s.goalCarbsG * 4) / (s.goalFatG * 9)).toBeCloseTo(1040 / 675, 1);
  });

  describe('macrodoelen blijven exact bij het typen', () => {
    const grams = () => {
      const s = settings();
      return [s.goalKcal, s.goalProteinG, s.goalCarbsG, s.goalFatG];
    };
    beforeEach(() => useSettings.getState().update({ goalKcal: 2400, goalProteinG: 160, goalCarbsG: 260, goalFatG: 75 }));

    it('hetzelfde kcal-doel nog eens typen verandert niets', async () => {
      await open('/instellingen');
      await fireEvent(screen.getByLabelText('Calorieën'), 'focus');
      await fireEvent.changeText(screen.getByLabelText('Calorieën'), '2400');
      await fireEvent(screen.getByLabelText('Calorieën'), 'blur');
      expect(grams()).toEqual([2400, 160, 260, 75]);
    });

    it('een afgebroken invoer (2500, 25000, verlaten) eindigt precies op de oude doelen', async () => {
      await open('/instellingen');
      await fireEvent(screen.getByLabelText('Calorieën'), 'focus');
      for (const text of ['2500', '25000']) await fireEvent.changeText(screen.getByLabelText('Calorieën'), text);
      await fireEvent(screen.getByLabelText('Calorieën'), 'blur');
      expect(grams()).toEqual([2400, 160, 260, 75]);
    });

    it('een afgebroken invoer via tussenstappen (2000, 20000, verlaten) eindigt precies op de oude doelen', async () => {
      await open('/instellingen');
      await fireEvent(screen.getByLabelText('Calorieën'), 'focus');
      for (const text of ['2000', '20000']) await fireEvent.changeText(screen.getByLabelText('Calorieën'), text);
      await fireEvent(screen.getByLabelText('Calorieën'), 'blur');
      expect(grams()).toEqual([2400, 160, 260, 75]);
    });

    it('een afgebroken eiwitinvoer eindigt precies op de oude doelen', async () => {
      await open('/instellingen');
      await fireEvent(screen.getByLabelText('Eiwit'), 'focus');
      for (const text of ['200', '2000']) await fireEvent.changeText(screen.getByLabelText('Eiwit'), text);
      await fireEvent(screen.getByLabelText('Eiwit'), 'blur');
      expect(grams()).toEqual([2400, 160, 260, 75]);
    });

    it('hetzelfde eiwitdoel nog eens typen verandert niets', async () => {
      await open('/instellingen');
      await fireEvent(screen.getByLabelText('Eiwit'), 'focus');
      await fireEvent.changeText(screen.getByLabelText('Eiwit'), '160');
      await fireEvent(screen.getByLabelText('Eiwit'), 'blur');
      expect(grams()).toEqual([2400, 160, 260, 75]);
    });

    it('een ander kcal-doel schaalt elk gewicht precies mee', async () => {
      await open('/instellingen');
      await fireEvent(screen.getByLabelText('Calorieën'), 'focus');
      await fireEvent.changeText(screen.getByLabelText('Calorieën'), '3000');
      expect(grams()).toEqual([3000, 200, 325, 94]);
    });
  });

  it('een kcal-doel van 2.500 wordt 2500', async () => {
    await open('/instellingen');
    await fireEvent.changeText(screen.getByLabelText('Calorieën'), '2.500');
    await fireEvent(screen.getByLabelText('Calorieën'), 'submitEditing');
    expect(settings().goalKcal).toBe(2500);
    expect(screen.getByDisplayValue('2.500')).toBeTruthy();
  });

  it('een kcal-doel met punt of zonder punt werkt, onzin wordt teruggezet', async () => {
    await open('/instellingen');
    await fireEvent.changeText(screen.getByLabelText('Calorieën'), '2300');
    await fireEvent(screen.getByLabelText('Calorieën'), 'blur');
    expect(settings().goalKcal).toBe(2300);
    await fireEvent.changeText(screen.getByLabelText('Calorieën'), 'veel');
    await fireEvent(screen.getByLabelText('Calorieën'), 'blur');
    expect(settings().goalKcal).toBe(2300);
    expect(screen.getByText('Vul 500 tot 10.000 kcal in')).toBeTruthy();
  });

  it('kcal en eiwit buiten het bereik noemen het bereik', async () => {
    await open('/instellingen');
    await fireEvent.changeText(screen.getByLabelText('Calorieën'), '400');
    await fireEvent(screen.getByLabelText('Calorieën'), 'blur');
    expect(screen.getByText('Vul 500 tot 10.000 kcal in')).toBeTruthy();
    expect(settings().goalKcal).toBe(2400);
    await fireEvent.changeText(screen.getByLabelText('Eiwit'), '10');
    await fireEvent(screen.getByLabelText('Eiwit'), 'blur');
    expect(screen.getByText('Vul 20 tot 500 gram in')).toBeTruthy();
  });

  it('typen bewaart een geldige waarde meteen; een ongeldige eindtekst zet de waarde van vóór het typen terug', async () => {
    await open('/instellingen');
    const input = () => screen.getByLabelText('Calorieën');
    await fireEvent(input(), 'focus');
    await fireEvent.changeText(input(), '2600');
    expect(settings().goalKcal).toBe(2600);
    for (const text of ['2', '25', '250', '2500', '25000']) await fireEvent.changeText(input(), text);
    expect(settings().goalKcal).toBe(2500);
    expect(screen.queryByText('Vul 500 tot 10.000 kcal in')).toBeNull();
    await fireEvent(input(), 'blur');
    expect(screen.getByText('Vul 500 tot 10.000 kcal in')).toBeTruthy();
    expect(settings().goalKcal).toBe(2400);
  });

  it('Bedtijd is te typen met cijfers en wordt als uu:mm bewaard', async () => {
    await open('/instellingen');
    const input = screen.getByLabelText('Bedtijd');
    expect(input.props.keyboardType).toBe('numbers-and-punctuation');
    await fireEvent.changeText(input, '2330');
    expect(settings().bedtimeGoal).toBe('23:30');
    await fireEvent.changeText(input, '730');
    await fireEvent(input, 'blur');
    expect(settings().bedtimeGoal).toBe('07:30');
    expect(screen.getByDisplayValue('07:30')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Bedtijd'), '2460');
    await fireEvent(screen.getByLabelText('Bedtijd'), 'blur');
    expect(settings().bedtimeGoal).toBe('07:30');
    expect(screen.getByText('Vul de tijd in als uu:mm, bijvoorbeeld 23:00')).toBeTruthy();
  });

  it('Rust tussen sets heeft een toetsenbord met dubbele punt en een bruikbaar voorbeeld', async () => {
    await open('/instellingen');
    expect(screen.getByLabelText('Rust tussen sets').props.keyboardType).toBe('numbers-and-punctuation');
    await fireEvent.changeText(screen.getByLabelText('Rust tussen sets'), '2:3');
    await fireEvent(screen.getByLabelText('Rust tussen sets'), 'blur');
    expect(screen.getByText('Vul de rust in als m:ss of in seconden, bijvoorbeeld 150 of 2:30')).toBeTruthy();
  });

  it('eiwit, gewicht (komma of punt), slaap en training zijn te typen', async () => {
    await open('/instellingen');
    const type = async (label: string, text: string) => {
      await fireEvent.changeText(screen.getByLabelText(label), text);
      await fireEvent(screen.getByLabelText(label), 'submitEditing');
    };
    await type('Eiwit', '170');
    await type('Gewicht', '79,5');
    await type('Slaap', '7,5');
    await type('Stang', '15');
    await type('Rust tussen sets', '2:30');
    expect(settings()).toMatchObject({
      goalProteinG: 170, goalWeightKg: 79.5, goalSleepMin: 450, barKg: 15, restSec: 150,
    });
    await type('Gewicht', '80.5');
    expect(settings().goalWeightKg).toBe(80.5);
    await type('Gewicht', '');
    expect(settings().goalWeightKg).toBeNull();
  });

  it('schijven zijn aan en uit te zetten', async () => {
    await open('/instellingen');
    expect(settings().platesKg).toEqual([25, 20, 15, 10, 5, 2.5, 1.25]);
    await fireEvent.press(screen.getByLabelText('Schijf 1,25 kg'));
    expect(settings().platesKg).toEqual([25, 20, 15, 10, 5, 2.5]);
    expect(screen.getByLabelText('Schijf 1,25 kg').props.accessibilityState.selected).toBe(false);
    await fireEvent.press(screen.getByLabelText('Schijf 1,25 kg'));
    expect(settings().platesKg).toEqual([25, 20, 15, 10, 5, 2.5, 1.25]);
    await fireEvent.press(screen.getByLabelText('Schijf 25 kg'));
    expect(settings().platesKg).toEqual([20, 15, 10, 5, 2.5, 1.25]);
  });

  it('de laatste schijf blijft aan', async () => {
    useSettings.getState().update({ platesKg: [5] });
    await open('/instellingen');
    await fireEvent.press(screen.getByLabelText('Schijf 5 kg'));
    expect(settings().platesKg).toEqual([5]);
  });

  it('rijen naar Apple Health, Weegschaal en Diagnose', async () => {
    useSettings.getState().update({ healthEnabled: true, scale: { id: 'ev1', name: 'Evolve EV10765' } });
    await open('/instellingen');
    expect(screen.getByText('Aan')).toBeTruthy();
    expect(screen.getByText('Evolve EV10765, gekoppeld')).toBeTruthy();
    await fireEvent.press(screen.getByText('Diagnose'));
    expect(screen).toHavePathname('/diagnose');
  });

  it('Voorbeelddata laden vult de stores', async () => {
    await open('/instellingen');
    await fireEvent.press(screen.getByText('Voorbeelddata laden'));
    await fireEvent.press(screen.getByText('Ja, laden'));
    expect(useTraining.getState().workouts.length).toBeGreaterThan(0);
    expect(useNutrition.getState().entries.length).toBeGreaterThan(0);
    expect(useSleep.getState().nights).toHaveLength(28);
    expect(screen.getByText('Voorbeelddata geladen')).toBeTruthy();
  });

  it('Voorbeelddata laden vraagt altijd bevestiging, ook zonder metingen en met eigen instellingen', async () => {
    useSettings.getState().update({ healthEnabled: true, goalKcal: 2700 });
    await open('/instellingen');
    await fireEvent.press(screen.getByText('Voorbeelddata laden'));
    expect(screen.getByText(/vervangt je eigen gegevens/)).toBeTruthy();
    expect(useTraining.getState().workouts).toHaveLength(0);
    expect(settings().goalKcal).toBe(2700);
    await fireEvent.press(screen.getByText('Annuleren'));
    expect(settings().goalKcal).toBe(2700);
    expect(screen.queryByText('Voorbeelddata geladen')).toBeNull();
  });

  it('Voorbeelddata laden vraagt bevestiging als er al eigen gegevens zijn', async () => {
    useBody.getState().addWeight({ at: NOW.toISOString(), weightKg: 70, source: 'handmatig' });
    await open('/instellingen');
    await fireEvent.press(screen.getByText('Voorbeelddata laden'));
    expect(useBody.getState().weights).toHaveLength(1);
    expect(screen.getByText(/vervangt je eigen gegevens/)).toBeTruthy();
    await fireEvent.press(screen.getByText('Ja, laden'));
    expect(useBody.getState().weights.length).toBeGreaterThan(1);
  });

  it('Alles wissen vraagt bevestiging en Annuleren wist niets', async () => {
    loadDemoData(NOW);
    await open('/instellingen');
    await fireEvent.press(screen.getByText('Alles wissen'));
    expect(screen.getByText(/kan niet ongedaan worden gemaakt/)).toBeTruthy();
    expect(useTraining.getState().workouts.length).toBeGreaterThan(0);
    await fireEvent.press(screen.getByText('Annuleren'));
    expect(useTraining.getState().workouts.length).toBeGreaterThan(0);
    expect(screen.queryByText(/kan niet ongedaan worden gemaakt/)).toBeNull();
  });

  it('Alles wissen na bevestiging wist alles en keert terug naar de eerste keer', async () => {
    loadDemoData(NOW);
    await open('/instellingen');
    await fireEvent.press(screen.getByText('Alles wissen'));
    await fireEvent.press(screen.getByText('Ja, alles wissen'));
    expect(useTraining.getState().workouts).toEqual([]);
    expect(useBody.getState().weights).toEqual([]);
    expect(settings().onboarded).toBe(false);
    expect(screen).toHavePathname('/start/doel');
  });
});

describe('Gewicht', () => {
  it('zegt "gekoppeld" als de weegschaal alleen gekoppeld is', async () => {
    useSettings.getState().update({ scale: { id: 'ev1', name: 'Evolve EV10765' } });
    await open('/gewicht');
    expect(screen.getByText('Weegschaal gekoppeld via Bluetooth')).toBeTruthy();
    expect(screen.queryByText(/verbonden/)).toBeNull();
  });
});

describe('een scherm dat is blijven staan', () => {
  afterEach(() => jest.restoreAllMocks());

  it('Vandaag en Training tonen de nieuwe dag zodra de app weer naar voren komt', async () => {
    const handlers: ((state: AppStateStatus) => void)[] = [];
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, handler) => {
      handlers.push(handler as (state: AppStateStatus) => void);
      return { remove: () => undefined } as unknown as ReturnType<typeof AppState.addEventListener>;
    });
    loadDemoData(NOW);
    useTraining.getState().startWorkout('push-a');
    await open('/');
    expect(screen.getByText('Bezig sinds 17:00')).toBeTruthy();

    // De telefoon gaat weg en de volgende ochtend weer open: de training is er dan een van gisteren.
    jest.setSystemTime(new Date(2026, 11, 4, 8));
    await act(async () => handlers.forEach((h) => h('active')));
    expect(screen.getByText('Bezig sinds gisteren 17:00')).toBeTruthy();
    expect(screen.queryByText('Bezig sinds 17:00')).toBeNull();
  });

  it('Training noemt de dag bij een training die niet vandaag begon', async () => {
    loadDemoData(NOW);
    useTraining.getState().startWorkout('push-a');
    jest.setSystemTime(new Date(2026, 11, 6, 9));
    await open('/training');
    expect(screen.getByText('Bezig sinds 3 dec 17:00')).toBeTruthy();
  });
});
