import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { Share } from 'react-native';

import {
  clearAllData, memoryStorage, setStorage, useBody, useNutrition, useSettings, type KeyValueStorage,
} from '@/data';
import type { Food } from '@/domain/types';
import { useStorageFailure } from '@/features/start/Gate';
import { withArtifactTarget } from '@/platform/testing';
import { frameLog } from '@/services/bluetooth/log';
import { setKitchenScale } from '@/services/kitchenScale';
import { setScale, type ScaleService } from '@/services/scale';

// Het Claude-artifact: geen Apple Health, geen Bluetooth, geen camera, geen Open Food Facts.

// Donderdag 3 december 2026, 17:00.
const NOW = new Date(2026, 11, 3, 17);

jest.setTimeout(30000);

withArtifactTarget();

let fetchMock: jest.Mock;
let scans: number;
let kitchenScans: number;

beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
  setStorage(memoryStorage());
  clearAllData();
  useSettings.getState().update({ onboarded: true });
  useStorageFailure.setState({ failed: false });
  frameLog.clear();
  fetchMock = jest.fn(() => Promise.reject(new Error('geen netwerk in het artifact')));
  globalThis.fetch = fetchMock as unknown as typeof fetch;
  scans = 0;
  kitchenScans = 0;
  const countingScale: ScaleService = {
    scan: () => {
      scans += 1;
      return () => undefined;
    },
    measure: () => ({ result: new Promise(() => undefined), cancel: () => undefined }),
  };
  setScale(countingScale);
  setKitchenScale({
    scan: () => {
      kitchenScans += 1;
      return () => undefined;
    },
    watch: () => () => undefined,
  });
});

afterEach(() => {
  setScale(null);
  setKitchenScale(null);
  jest.restoreAllMocks();
  jest.useRealTimers();
});

const open = (url: string) => renderRouter('./app', { initialUrl: url });
const tick = (ms: number) => act(() => jest.advanceTimersByTime(ms));
const settle = () => act(async () => undefined);

const NO_DATABASE = 'De productdatabase is in deze versie niet beschikbaar.';

const kwark: Food = {
  id: 'kwark', name: 'Kwark mager', kcal100: 59, protein100: 10.4, carbs100: 3.6, fat100: 0.3, portionG: 250, source: 'eigen',
};

describe('artifact: eerste keer', () => {
  beforeEach(() => useSettings.getState().update({ onboarded: false }));

  it('gaat van Doel direct naar Vandaag, zonder Apple Health en weegschaal', async () => {
    await open('/start/doel');
    expect(screen.queryByText('Stap 2 van 4')).toBeNull();
    await fireEvent.press(screen.getByText('Spiermassa opbouwen'));
    await fireEvent.press(screen.getByText('Verder'));
    expect(screen).toHavePathname('/');
    expect(useSettings.getState().settings).toMatchObject({ onboarded: true, goalType: 'opbouwen', goalKcal: 2900 });
    expect(screen.queryByText('Koppel Apple Health')).toBeNull();
    expect(screen.queryByText('Koppel je weegschaal')).toBeNull();
  });
});

describe('artifact: Instellingen', () => {
  it('toont geen rijen voor Apple Health, Weegschaal en Diagnose', async () => {
    await open('/instellingen');
    expect(screen.getByText('Doelen')).toBeTruthy();
    expect(screen.queryByText('Koppelingen')).toBeNull();
    expect(screen.queryByText('Apple Health')).toBeNull();
    expect(screen.queryByText('Weegschaal')).toBeNull();
    expect(screen.queryByText('Diagnose')).toBeNull();
    expect(screen.getByText('Alles blijft in deze browser.')).toBeTruthy();
    expect(screen.queryByText('Alles blijft op je iPhone.')).toBeNull();
  });
});

describe('artifact: wegen', () => {
  const SCALE_LINE = 'De koppeling met de weegschaal zit alleen in de iPhone-app. Vul je gewicht hier zelf in.';

  it('Wegen toont meteen het formulier met één eerlijke regel, zonder te zoeken', async () => {
    await open('/gewicht/wegen');
    expect(screen.getByText(SCALE_LINE)).toBeTruthy();
    expect(screen.getByLabelText('Gewicht in kg')).toBeTruthy();
    expect(screen.queryByText('Weegschaal zoeken...')).toBeNull();
    expect(screen.queryByText('Weegschaal gevonden')).toBeNull();
    expect(screen.queryByText('Opnieuw zoeken')).toBeNull();
    expect(screen.queryByText('Sta stil en houd de handgreep met beide handen vast.')).toBeNull();
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(scans).toBe(0);
    // Ook na de zoektijd van de iPhone-app verschijnt er geen "Geen weegschaal gevonden".
    await tick(21000);
    expect(screen.queryByText('Geen weegschaal gevonden')).toBeNull();
  });

  it('een gewicht met vetpercentage opslaan en terug naar Gewicht', async () => {
    await open('/gewicht/wegen');
    await fireEvent.changeText(screen.getByLabelText('Gewicht in kg'), '82,4');
    await fireEvent.changeText(screen.getByLabelText('Vetpercentage'), '18,6');
    await fireEvent.press(screen.getByText('Opslaan'));
    expect(useBody.getState().weights[0]).toMatchObject({ weightKg: 82.4, fatPct: 18.6, source: 'handmatig' });
    expect(screen.getByText('Opgeslagen')).toBeTruthy();
    expect(screen.queryByText(SCALE_LINE)).toBeNull();
    await fireEvent.press(screen.getByText('Klaar'));
    expect(screen).toHavePathname('/gewicht');
  });

  it('"Nu wegen" op Gewicht opent het formulier', async () => {
    await open('/gewicht');
    await fireEvent.press(screen.getByText('Nu wegen'));
    expect(screen).toHavePathname('/gewicht/wegen');
    expect(screen.getByLabelText('Gewicht in kg')).toBeTruthy();
    await fireEvent.press(screen.getByText('Annuleren'));
    expect(screen).toHavePathname('/gewicht');
  });
});

describe('artifact: voeding', () => {
  it('zoeken op naam zegt meteen dat de productdatabase er niet is en biedt handmatig invoeren', async () => {
    await open('/voeding/toevoegen');
    await fireEvent.changeText(screen.getByLabelText('Zoek product of gerecht'), 'kw');
    expect(screen.getByText(NO_DATABASE)).toBeTruthy();
    expect(screen.queryByText(/Open Food Facts/)).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Zoek product of gerecht'), 'kwark');
    await tick(1000);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.getByText(NO_DATABASE)).toBeTruthy();
    expect(screen.queryByText('Zoeken...')).toBeNull();
    expect(screen.queryByText(/Open Food Facts/)).toBeNull();
    await fireEvent.press(screen.getByText('Handmatig invoeren'));
    expect(screen.getByLabelText('Naam').props.value).toBe('kwark');
  });

  it('een eigen product blijft vindbaar en toe te voegen, zonder keukenweegschaal', async () => {
    useNutrition.setState({ foods: [kwark] });
    await open('/voeding/toevoegen');
    await fireEvent.changeText(screen.getByLabelText('Zoek product of gerecht'), 'kwark');
    await tick(1000);
    await fireEvent.press(screen.getByLabelText('Kwark mager toevoegen'));
    expect(screen.queryByText('Weeg met keukenweegschaal')).toBeNull();
    expect(kitchenScans).toBe(0);
    await fireEvent.press(screen.getByText('Toevoegen aan vandaag'));
    expect(useNutrition.getState().entries[0]).toMatchObject({ name: 'Kwark mager', grams: 250 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('een onbekende barcode zegt dat de productdatabase er niet is en opent handmatig invoeren', async () => {
    await open('/voeding/scan');
    await fireEvent.changeText(screen.getByLabelText('Barcode intypen'), '8710398500434');
    await fireEvent.press(screen.getByText('Zoek barcode'));
    await settle();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.getByText(NO_DATABASE)).toBeTruthy();
    expect(screen.queryByText(/Zoeken naar/)).toBeNull();
    expect(screen.queryByText(/Open Food Facts/)).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Naam'), 'Kwark');
    await fireEvent.changeText(screen.getByLabelText('Kcal per 100 g'), '59');
    await fireEvent.press(screen.getByText('Toevoegen aan vandaag'));
    expect(useNutrition.getState().foods[0]).toMatchObject({ name: 'Kwark', barcode: '8710398500434' });
  });

  it('een bewaarde barcode wordt lokaal gevonden', async () => {
    useNutrition.setState({ foods: [{ ...kwark, barcode: '8710398500434' }] });
    await open('/voeding/scan');
    await fireEvent.changeText(screen.getByLabelText('Barcode intypen'), '8710398500434');
    await fireEvent.press(screen.getByText('Zoek barcode'));
    expect(screen.getByText('Gevonden')).toBeTruthy();
    expect(screen.getByText('Kwark mager')).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('een ingrediënt zoeken noemt geen Open Food Facts en zoekt niet online', async () => {
    await open('/voeding/gerecht/nieuw');
    await fireEvent.press(screen.getByText('Ingrediënt toevoegen'));
    expect(
      screen.getByText('De productdatabase is in deze versie niet beschikbaar. Voer een product eerst in via Eten toevoegen.'),
    ).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Zoek ingrediënt'), 'kwark');
    await tick(1000);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.queryByText(/Open Food Facts/)).toBeNull();
    expect(screen.queryByText('Zoeken...')).toBeNull();
  });
});

describe('artifact: slaap', () => {
  it('de lege staat wijst niet naar Apple Health', async () => {
    await open('/slaap');
    expect(screen.getByText('Voer een nacht met de hand in, dan verschijnt hier je slaap.')).toBeTruthy();
    expect(screen.queryByText(/Apple Health/)).toBeNull();
  });
});

describe('artifact: opslag', () => {
  it('een opslagfout noemt de browser, niet de iPhone', async () => {
    await open('/');
    const failing: KeyValueStorage = {
      getItem: () => null,
      setItem: async () => {
        throw new Error('opslag geweigerd');
      },
      removeItem: () => undefined,
      getAllKeys: () => [],
    };
    setStorage(failing);
    await act(async () => {
      useSettings.getState().update({ goalKcal: 2100 });
    });
    expect(
      screen.getByText('Opslaan in deze browser lukt niet. Je wijzigingen blijven alleen staan zolang deze pagina open is.'),
    ).toBeTruthy();
    expect(screen.queryByText(/iPhone/)).toBeNull();
  });
});

describe('artifact: Diagnose', () => {
  type Nav = { clipboard?: { writeText: (text: string) => Promise<void> } };
  let original: PropertyDescriptor | undefined;

  const setClipboard = (clipboard: Nav['clipboard']) => {
    const nav = (globalThis as { navigator?: object }).navigator ?? {};
    Object.defineProperty(globalThis, 'navigator', { value: { ...nav, clipboard }, configurable: true, writable: true });
  };

  beforeEach(() => {
    original = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  });
  afterEach(() => {
    if (original) Object.defineProperty(globalThis, 'navigator', original);
    else delete (globalThis as { navigator?: object }).navigator;
  });

  it('kopieert het log met het klembord in plaats van Delen', async () => {
    const writeText = jest.fn((_text: string) => Promise.resolve());
    setClipboard({ writeText });
    const share = jest.spyOn(Share, 'share');
    await open('/diagnose');
    await settle();
    expect(screen.queryByText('Deel log')).toBeNull();
    await fireEvent.press(screen.getByText('Kopieer log'));
    await settle();
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText.mock.calls[0][0]).toContain('MuscleMate Bluetooth-log');
    expect(share).not.toHaveBeenCalled();
    expect(screen.getByText('Log gekopieerd')).toBeTruthy();
  });

  it('een geweigerd klembord geeft een regel en geen fout', async () => {
    setClipboard({ writeText: () => Promise.reject(new Error('NotAllowedError')) });
    await open('/diagnose');
    await settle();
    await fireEvent.press(screen.getByText('Kopieer log'));
    await settle();
    expect(screen.getByText('Kopiëren is niet gelukt in deze browser.')).toBeTruthy();
  });

  it('zonder klembord ook een regel en geen fout', async () => {
    setClipboard(undefined);
    await open('/diagnose');
    await settle();
    await fireEvent.press(screen.getByText('Kopieer log'));
    await settle();
    expect(screen.getByText('Kopiëren is niet gelukt in deze browser.')).toBeTruthy();
  });
});
