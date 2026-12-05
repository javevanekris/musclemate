import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { clearAllData, memoryStorage, setStorage, useBody, useSettings, useTraining } from '@/data';
import type { WeightEntry } from '@/domain/types';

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
const noNaN = () => expect(JSON.stringify(screen.toJSON())).not.toContain('NaN');
const settings = () => useSettings.getState().settings;
const chip = (name: string) => screen.getByRole('button', { name });
const MORNING = new Date(2026, 11, 3, 7).toISOString();
const weigh = (extra: Partial<WeightEntry> = {}) =>
  useBody.setState({ weights: [{ id: 'w', at: MORNING, weightKg: 90, source: 'weegschaal', ...extra }] });

describe('Calculator', () => {
  it('vraagt zonder meting eerst om een gewicht', async () => {
    await open('/voeding/calculator');
    expect(screen.getByText('Kcal berekenen')).toBeTruthy();
    expect(screen.getByText('Nog geen gewicht')).toBeTruthy();
    expect(screen.queryByText('Neem over als doel')).toBeNull();
    noNaN();
  });

  it('rekent met vetpercentage op de vetvrije massa en toont elke stap', async () => {
    weigh({ fatPct: 20 });
    await open('/voeding/calculator');
    expect(screen.getByText('90,00 kg')).toBeTruthy();
    expect(screen.getByText('20,0%')).toBeTruthy();
    // Met een vetpercentage zijn lengte en geboortejaar niet nodig.
    expect(screen.queryByLabelText('Lengte')).toBeNull();
    expect(screen.getByText('1.925 kcal')).toBeTruthy();
    expect(screen.getByText('+385 kcal')).toBeTruthy();
    expect(screen.getByText('Krachttraining, 4 keer 60 min')).toBeTruthy();
    expect(screen.getByText('+154 kcal')).toBeTruthy();
    expect(screen.getByText('2.464 kcal')).toBeTruthy();
    // Behouden: het advies is het verbruik, afgerond op tientallen.
    expect(screen.getByLabelText('2.460 kcal per dag')).toBeTruthy();
    expect(screen.getByText(/Katch-McArdle/)).toBeTruthy();
    expect(screen.getByText('Eiwit: ongeveer 160 g per dag (1,8 g per kg).')).toBeTruthy();
    noNaN();
  });

  it('trekt bij afvallen het tekort van het gekozen tempo eraf', async () => {
    weigh({ fatPct: 20 });
    await open('/voeding/calculator');
    expect(screen.queryByRole('button', { name: '0,5 kg' })).toBeNull();
    await fireEvent.press(chip('Afvallen'));
    expect(settings().goalType).toBe('afvallen');
    expect(screen.getByText('Afvallen, 0,5 kg per week')).toBeTruthy();
    expect(screen.getByText('−550 kcal')).toBeTruthy();
    expect(screen.getByLabelText('1.910 kcal per dag')).toBeTruthy();
    await fireEvent.press(chip('0,25 kg'));
    expect(settings().goalRateKg).toBe(0.25);
    expect(screen.getByLabelText('2.190 kcal per dag')).toBeTruthy();
    expect(screen.queryByText(/meer dan een kwart/)).toBeNull();
    await fireEvent.press(chip('0,75 kg'));
    expect(screen.getByLabelText('1.640 kcal per dag')).toBeTruthy();
    expect(screen.getByText(/meer dan een kwart van je verbruik/)).toBeTruthy();
  });

  it('biedt bij opbouwen geen 0,75 kg aan en kiest dan het dichtstbijzijnde tempo', async () => {
    weigh({ fatPct: 20 });
    useSettings.getState().update({ goalType: 'afvallen', goalRateKg: 0.75 });
    await open('/voeding/calculator');
    await fireEvent.press(chip('Opbouwen'));
    expect(screen.queryByRole('button', { name: '0,75 kg' })).toBeNull();
    expect(screen.getByText('Opbouwen, 0,5 kg per week')).toBeTruthy();
    expect(screen.getByLabelText('3.010 kcal per dag')).toBeTruthy();
  });

  it('rekent een actiever leven, meer trainingen en cardio per week mee', async () => {
    weigh({ fatPct: 20 });
    await open('/voeding/calculator');
    await fireEvent.press(chip('Actief'));
    expect(settings().activity).toBe('actief');
    expect(screen.getByText('Lichamelijk werk')).toBeTruthy();
    expect(screen.getByText('+963 kcal')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Krachttraining'), '5');
    await fireEvent(screen.getByLabelText('Krachttraining'), 'submitEditing');
    expect(settings().workoutsPerWeek).toBe(5);
    expect(screen.getByText('+193 kcal')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Cardio'), '120');
    await fireEvent(screen.getByLabelText('Cardio'), 'submitEditing');
    expect(settings().cardioMinPerWeek).toBe(120);
    // 6 MET boven rust x 90 kg x 2 uur per week.
    expect(screen.getByText('+154 kcal')).toBeTruthy();
    expect(screen.getByLabelText('3.240 kcal per dag')).toBeTruthy();
  });

  it('gebruikt het cardiologboek zodra daar iets in staat', async () => {
    weigh({ fatPct: 20 });
    useSettings.getState().update({ cardioMinPerWeek: 300 });
    useTraining.setState({
      cardio: [{ id: 'c', at: new Date(2026, 11, 2, 18).toISOString(), kind: 'hardlopen', intensity: 'gemiddeld', minutes: 30, kcal: 392 }],
    });
    await open('/voeding/calculator');
    expect(screen.queryByLabelText('Cardio')).toBeNull();
    expect(screen.getByText('Cardio uit je logboek')).toBeTruthy();
    expect(screen.getByText('30 min')).toBeTruthy();
    expect(screen.getByText('+50 kcal')).toBeTruthy();
  });

  it('telt cardio uit een training bij cardio en haalt die minuten van de krachttraining af', async () => {
    weigh({ fatPct: 20 });
    useTraining.setState({
      workouts: [
        {
          id: 'w', routineId: null, name: 'Borst en schouders',
          startedAt: new Date(2026, 11, 2, 18).toISOString(), finishedAt: new Date(2026, 11, 2, 19, 20).toISOString(),
          sets: [
            { exerciseId: 'bankdrukken', weightKg: 70, reps: 8, doneAt: new Date(2026, 11, 2, 18, 5).toISOString() },
            {
              exerciseId: 'cardio-fiets', weightKg: 0, reps: 0, doneAt: new Date(2026, 11, 2, 19, 20).toISOString(),
              cardio: { kind: 'fietsen', intensity: 'gemiddeld', minutes: 20, kcal: 200 },
            },
          ],
        },
      ],
    });
    await open('/voeding/calculator');
    expect(screen.getByText('Cardio uit je logboek')).toBeTruthy();
    expect(screen.getByText('20 min')).toBeTruthy();
    // 80 minuten training waarvan 20 cardio.
    expect(screen.getByText('Krachttraining, 4 keer 60 min')).toBeTruthy();
    // 200 kcal waarvan 5,8 / 6,8 boven rust, over een week.
    expect(screen.getByText('+24 kcal')).toBeTruthy();
    expect(screen.getByText('Ritten die je logt staan al bij cardio. Tel ze hier niet nog een keer mee.')).toBeTruthy();
  });

  it('vraagt zonder vetpercentage om lengte, geboortejaar en geslacht', async () => {
    weigh();
    await open('/voeding/calculator');
    expect(screen.getByText(/Vul je lengte, geboortejaar en geslacht in/)).toBeTruthy();
    expect(screen.queryByText('Uitkomst')).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Lengte'), '180');
    await fireEvent(screen.getByLabelText('Lengte'), 'submitEditing');
    await fireEvent.changeText(screen.getByLabelText('Geboortejaar'), '1990');
    await fireEvent(screen.getByLabelText('Geboortejaar'), 'submitEditing');
    await fireEvent.press(chip('Man'));
    expect(settings().profile).toEqual({ heightCm: 180, birthYear: 1990, sex: 'm' });
    expect(screen.getByText('1.850 kcal')).toBeTruthy();
    expect(screen.getByText(/Mifflin-St Jeor/)).toBeTruthy();
    noNaN();
  });

  it('zegt wanneer je in dit tempo op je doelgewicht staat', async () => {
    weigh({ fatPct: 20 });
    useSettings.getState().update({ goalType: 'afvallen', goalRateKg: 0.5, goalWeightKg: 85 });
    await open('/voeding/calculator');
    // 5 kg in 10 weken: 70 dagen na 3 december.
    expect(screen.getByText('In dit tempo sta je rond 11 feb 2027 op 85 kg.')).toBeTruthy();
  });

  it('neemt het advies over als kcal-doel met de verdeling die er al was', async () => {
    weigh({ fatPct: 20 });
    useSettings.getState().update({ goalType: 'afvallen', goalRateKg: 0.5 });
    await open('/voeding/calculator');
    await fireEvent.press(screen.getByText('Neem over als doel'));
    // De verdeling 27 / 44 / 29 van de standaarddoelen blijft; de grammen volgen het nieuwe kcal-doel.
    expect(settings()).toMatchObject({ goalKcal: 1910, goalProteinG: 129, goalCarbsG: 210, goalFatG: 62 });
    expect(screen).toHavePathname('/voeding/doelen');
    expect(screen.getByDisplayValue('1.910')).toBeTruthy();
  });

  it('is vanuit Doelen te openen en zet het advies daar in het kcal-veld', async () => {
    weigh({ fatPct: 20 });
    await open('/voeding/doelen');
    expect(screen.getByDisplayValue('2.400')).toBeTruthy();
    await fireEvent.press(screen.getByText('Bereken met de calculator'));
    expect(screen).toHavePathname('/voeding/calculator');
    await fireEvent.press(screen.getByText('Neem over als doel'));
    expect(screen).toHavePathname('/voeding/doelen');
    expect(screen.getByDisplayValue('2.460')).toBeTruthy();
    expect(settings().goalKcal).toBe(2460);
  });
});
