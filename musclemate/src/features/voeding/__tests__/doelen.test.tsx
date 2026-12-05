import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { clearAllData, loadDemoData, memoryStorage, setStorage, useBody, useSettings } from '@/data';
import type { WeightEntry } from '@/domain/types';

// Donderdag 3 december 2026, 17:00: de dag van de ontwerpen en de demodata.
const NOW = new Date(2026, 11, 3, 17);

jest.setTimeout(30000);

beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
  setStorage(memoryStorage());
  clearAllData();
  useSettings.getState().update({ onboarded: true }); // de poort stuurt anders naar start/doel
});

afterEach(() => {
  jest.useRealTimers();
});

const open = (url: string) => renderRouter('./app', { initialUrl: url });
const noNaN = () => expect(JSON.stringify(screen.toJSON())).not.toContain('NaN');
const settings = () => useSettings.getState().settings;
const chip = (name: string) => screen.getByRole('button', { name });
const weight = (at: string, weightKg: number): WeightEntry => ({ id: at, at, weightKg, source: 'handmatig' });

describe('Doelen', () => {
  it('begint bij het kcal-doel en de verdeling van de huidige grammen', async () => {
    await open('/voeding/doelen');
    expect(screen).toHavePathname('/voeding/doelen');
    expect(screen.getByText('Doelen')).toBeTruthy();
    expect(screen.getByDisplayValue('2.400')).toBeTruthy();
    expect(screen.getByText('Verdeling')).toBeTruthy();
    // 160, 260 en 75 g zijn 27, 44 en 29 procent van hun kcal; bij 2.400 kcal geeft dat 162, 264 en 77 g.
    expect(screen.getByLabelText('Eiwit 27 procent')).toBeTruthy();
    expect(screen.getByLabelText('Koolhydraten 44 procent')).toBeTruthy();
    expect(screen.getByLabelText('Vet 29 procent')).toBeTruthy();
    expect(screen.getByText('162 g')).toBeTruthy();
    expect(screen.getByText('264 g')).toBeTruthy();
    expect(screen.getByText('77 g')).toBeTruthy();
    expect(screen.getByText('Samen 100%')).toBeTruthy();
    for (const name of ['Opbouwen 30/50/20', 'Behouden 30/40/30', 'Afvallen 40/35/25']) expect(chip(name)).not.toBeSelected();
    noNaN();
  });

  it('staat buiten de menubalk', async () => {
    await open('/voeding/doelen');
    expect(screen.queryAllByTestId(/^tab-/)).toHaveLength(0);
  });

  it('een voorkeuze zet de procenten, is gekozen en Opslaan bewaart kcal en grammen in één keer', async () => {
    await open('/voeding/doelen');
    await fireEvent.press(screen.getByText('Afvallen 40/35/25'));
    expect(chip('Afvallen 40/35/25')).toBeSelected();
    expect(chip('Behouden 30/40/30')).not.toBeSelected();
    expect(screen.getByText('240 g')).toBeTruthy();
    expect(screen.getByText('210 g')).toBeTruthy();
    expect(screen.getByText('67 g')).toBeTruthy();
    // Een concept: er is nog niets bewaard.
    expect(settings().goalProteinG).toBe(160);
    await fireEvent.press(screen.getByText('Opslaan'));
    expect(settings()).toMatchObject({ goalKcal: 2400, goalProteinG: 240, goalCarbsG: 210, goalFatG: 67 });
    expect(screen).toHavePathname('/voeding');
  });

  it('de stappen gaan per 5 procent en de grammen volgen', async () => {
    await open('/voeding/doelen');
    await fireEvent.press(screen.getByLabelText('Eiwit 5 procent meer'));
    expect(screen.getByLabelText('Eiwit 30 procent')).toBeTruthy();
    expect(screen.getByText('180 g')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Koolhydraten 5 procent minder'));
    await fireEvent.press(screen.getByLabelText('Vet 5 procent meer'));
    expect(screen.getByLabelText('Koolhydraten 40 procent')).toBeTruthy();
    expect(screen.getByLabelText('Vet 30 procent')).toBeTruthy();
    expect(chip('Behouden 30/40/30')).toBeSelected();
    expect(screen.getByText('Samen 100%')).toBeTruthy();
  });

  it('een som die niet 100 is zegt wat er moet gebeuren en Opslaan doet dan niets', async () => {
    await open('/voeding/doelen');
    await fireEvent.press(screen.getByText('Behouden 30/40/30'));
    await fireEvent.press(screen.getByLabelText('Vet 5 procent minder'));
    expect(screen.getByText('Samen 95%. Verdeel nog 5%.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Opslaan'));
    expect(screen).toHavePathname('/voeding/doelen');
    expect(settings().goalFatG).toBe(75);

    await fireEvent.press(screen.getByLabelText('Eiwit 5 procent meer'));
    await fireEvent.press(screen.getByLabelText('Eiwit 5 procent meer'));
    expect(screen.getByText('Samen 105%. Haal er 5% af.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Opslaan'));
    expect(settings().goalProteinG).toBe(160);
  });

  it('het kcal-doel typ je in; 500 tot 10.000 kcal', async () => {
    await open('/voeding/doelen');
    await fireEvent.press(screen.getByText('Behouden 30/40/30'));
    await fireEvent.changeText(screen.getByLabelText('Calorieën'), '3000');
    // Het veld verlaten: wat daarna wordt getypt is een nieuwe invoer, die op de bewaarde 3000 terugvalt.
    await fireEvent(screen.getByLabelText('Calorieën'), 'blur');
    expect(screen.getByText('225 g')).toBeTruthy();
    expect(screen.getByText('300 g')).toBeTruthy();
    expect(screen.getByText('100 g')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Calorieën'), '400');
    await fireEvent(screen.getByLabelText('Calorieën'), 'blur');
    expect(screen.getByText('Vul 500 tot 10.000 kcal in')).toBeTruthy();
    await fireEvent.press(screen.getByText('Opslaan'));
    expect(settings()).toMatchObject({ goalKcal: 3000, goalProteinG: 225, goalCarbsG: 300, goalFatG: 100 });
  });

  it('met een lichaamsgewicht staat onder Eiwit hoeveel gram per kg dat is, van de laatste meting', async () => {
    useBody.setState({ weights: [weight('2026-12-03T07:00:00.000Z', 75), weight('2026-11-01T07:00:00.000Z', 90)] });
    await open('/voeding/doelen');
    await fireEvent.press(screen.getByText('Behouden 30/40/30'));
    expect(screen.getByText('2,4 g per kg lichaamsgewicht')).toBeTruthy();
  });

  it('zonder lichaamsgewicht staat er geen gram per kg', async () => {
    await open('/voeding/doelen');
    expect(screen.queryByText(/per kg lichaamsgewicht/)).toBeNull();
  });

  it('twee keer snel tikken op Opslaan bewaart één keer', async () => {
    await open('/voeding/doelen');
    const changes = jest.fn();
    const stop = useSettings.subscribe(changes);
    const button = screen.getByText('Opslaan');
    await act(async () => {
      fireEvent.press(button);
      fireEvent.press(button);
    });
    stop();
    expect(changes).toHaveBeenCalledTimes(1);
    expect(settings()).toMatchObject({ goalKcal: 2400, goalProteinG: 162, goalCarbsG: 264, goalFatG: 77 });
  });
});

describe('links naar Doelen', () => {
  it('Dag heeft onder de macro\'s een link Doelen aanpassen; Opslaan gaat terug naar Voeding', async () => {
    loadDemoData(NOW);
    await open('/voeding');
    await fireEvent.press(screen.getByText('Doelen aanpassen'));
    expect(screen).toHavePathname('/voeding/doelen');
    await fireEvent.press(screen.getByText('Behouden 30/40/30'));
    await fireEvent.press(screen.getByText('Opslaan'));
    expect(screen).toHavePathname('/voeding');
    expect(screen.getByText('/ 180 g')).toBeTruthy();
    expect(screen.getByText('/ 240 g')).toBeTruthy();
    expect(screen.getByText('/ 80 g')).toBeTruthy();
  });

  it('Instellingen toont de macroverhouding en linkt naar Doelen', async () => {
    await open('/instellingen');
    expect(screen.getByText('Macroverhouding')).toBeTruthy();
    expect(screen.getByText('27 / 44 / 29')).toBeTruthy();
    await fireEvent.press(screen.getByText('Macroverhouding'));
    expect(screen).toHavePathname('/voeding/doelen');
  });
});
