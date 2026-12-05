import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import {
  clearAllData, loadDemoData, memoryStorage, setBuiltinReference, setStorage, useBody, useSettings, useSleep,
} from '@/data';
import { parseReference } from '@/domain/calibration';
import { scale as realScale, setScale } from '@/services/scale';
import type { ScaleService } from '@/services/scale';

// Donderdag 3 december 2026, 17:00: de dag van de ontwerpen en de demodata.
const NOW = new Date(2026, 11, 3, 17);

// De eerste test laadt de hele routeboom; met een koude cache duurt dat langer dan 5 s.
jest.setTimeout(30000);

beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
  setStorage(memoryStorage());
  clearAllData();
  useSettings.getState().update({ onboarded: true }); // de poort stuurt anders naar start/doel
});

afterEach(() => {
  setScale(null);
  setBuiltinReference(null);
  jest.useRealTimers();
});

const open = (url: string) => renderRouter('./app', { initialUrl: url });
const noNaN = () => expect(JSON.stringify(screen.toJSON())).not.toContain('NaN');
const tick = (ms: number) => act(() => jest.advanceTimersByTime(ms));

const urls = ['/slaap', '/slaap/trend', '/gewicht', '/gewicht/wegen', '/gewicht/lichaam', '/progressie', '/progressie/gewicht'];

describe('lege stores', () => {
  it.each(urls)('%s rendert zonder NaN', async (url) => {
    await open(url);
    expect(screen).toHavePathname(url);
    noNaN();
  });

  it('Nacht toont een lege staat met "Handmatig invoeren"', async () => {
    await open('/slaap');
    expect(screen.getByText('Nog geen slaap')).toBeTruthy();
    expect(screen.getByText('Handmatig invoeren')).toBeTruthy();
  });

  it('Trend toont een lege staat', async () => {
    await open('/slaap/trend');
    expect(screen.getByText('Nog geen nachten')).toBeTruthy();
  });

  it('Gewicht toont een lege staat en "Nu wegen"', async () => {
    await open('/gewicht');
    expect(screen.getByText('Nog geen gewicht')).toBeTruthy();
    expect(screen.getByText('Nu wegen')).toBeTruthy();
    expect(screen.getByText('Handmatig invoeren')).toBeTruthy();
  });

  it('Samenstelling toont een lege staat', async () => {
    await open('/gewicht/lichaam');
    expect(screen.getByText('Nog geen meting')).toBeTruthy();
  });

  it('Progressie toont een lege staat', async () => {
    await open('/progressie');
    expect(screen.getByText('Nog geen voortgang')).toBeTruthy();
  });

  it('GewichtVerloop toont een lege staat', async () => {
    await open('/progressie/gewicht');
    expect(screen.getByText('Nog geen gewicht')).toBeTruthy();
  });
});

describe('met demodata', () => {
  beforeEach(() => loadDemoData(NOW));

  it.each(urls)('%s rendert zonder NaN', async (url) => {
    await open(url);
    expect(screen).toHavePathname(url);
    noNaN();
  });

  it('Nacht toont 7:12 en de tijden in bed', async () => {
    await open('/slaap');
    expect(screen.getByText('7:12')).toBeTruthy();
    expect(screen.getByText('Nacht van woensdag op donderdag')).toBeTruthy();
    expect(screen.getByText('In bed van 23:38 tot 06:50, doel 8 uur')).toBeTruthy();
    expect(screen.getByText('Bedtijd, doel')).toBeTruthy();
    expect(screen.getByText('23:00')).toBeTruthy();
    expect(screen.getByText('Apple Health, tijd in bed')).toBeTruthy();
  });

  it('Trend toont het gemiddelde en de bedtijden', async () => {
    await open('/slaap/trend');
    expect(screen.getByText('uur per nacht')).toBeTruthy();
    expect(screen.getByText('Gemiddelde bedtijd')).toBeTruthy();
    expect(screen.getByText('Vroegste bedtijd')).toBeTruthy();
    expect(screen.getByText(/^Later naar bed dan je doel van 23:00 op \d+ van de 28 avonden\.$/)).toBeTruthy();
  });

  it('Gewicht toont 82,40 kg, het doel en de spiermassa per lichaamsdeel', async () => {
    await open('/gewicht');
    expect(screen.getByText('82,40')).toBeTruthy();
    expect(screen.getByText(/Doel 80,0 kg/)).toBeTruthy();
    expect(screen.getByText('18,6%')).toBeTruthy();
    expect(screen.getByText('Arm links')).toBeTruthy();
    expect(screen.getByText('0,85 × lichaamsgewicht')).toBeTruthy();
  });

  it('Gewicht zonder doel toont geen doelregel', async () => {
    useSettings.getState().update({ goalWeightKg: null });
    await open('/gewicht');
    expect(screen.queryByText(/Doel/)).toBeNull();
    expect(screen.getByText('82,40')).toBeTruthy();
  });

  it('een gewicht met de hand ("82,4") wordt opgeslagen', async () => {
    useBody.setState({ weights: [] });
    await open('/gewicht');
    await fireEvent.press(screen.getByText('Handmatig invoeren'));
    await fireEvent.changeText(screen.getByLabelText('Gewicht in kg'), '82,4');
    await fireEvent.press(screen.getByText('Opslaan'));
    const list = useBody.getState().weights;
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ weightKg: 82.4, source: 'handmatig' });
    expect(screen.getByText('82,40')).toBeTruthy();
  });

  it('de laatste meting is te verwijderen, na een bevestiging', async () => {
    await open('/gewicht');
    const before = useBody.getState().weights;
    const last = before[before.length - 1];
    await fireEvent.press(screen.getByText('Laatste meting verwijderen'));
    expect(useBody.getState().weights).toHaveLength(before.length);
    expect(screen.getByText('Meting van 82,40 kg verwijderen?')).toBeTruthy();
    await fireEvent.press(screen.getByText('Verwijderen'));
    const after = useBody.getState().weights;
    expect(after).toHaveLength(before.length - 1);
    expect(after.some((w) => w.id === last.id)).toBe(false);
    expect(screen.queryByText('Meting van 82,40 kg verwijderen?')).toBeNull();
  });

  it('Annuleren laat de meting staan', async () => {
    await open('/gewicht');
    const before = useBody.getState().weights.length;
    await fireEvent.press(screen.getByText('Laatste meting verwijderen'));
    await fireEvent.press(screen.getByText('Annuleren'));
    expect(useBody.getState().weights).toHaveLength(before);
    expect(screen.getByText('Laatste meting verwijderen')).toBeTruthy();
  });

  it('zonder metingen is er niets te verwijderen', async () => {
    useBody.setState({ weights: [] });
    await open('/gewicht');
    expect(screen.queryByText('Laatste meting verwijderen')).toBeNull();
  });

  it('een gewicht met een punt ("81.9") werkt ook en onzin wordt geweigerd', async () => {
    await open('/gewicht');
    await fireEvent.press(screen.getByText('Handmatig invoeren'));
    await fireEvent.changeText(screen.getByLabelText('Gewicht in kg'), 'abc');
    await fireEvent.press(screen.getByText('Opslaan'));
    expect(screen.getByText('Vul een gewicht in kg in')).toBeTruthy();
    const before = useBody.getState().weights.length;
    await fireEvent.changeText(screen.getByLabelText('Gewicht in kg'), '81.9');
    await fireEvent.press(screen.getByText('Opslaan'));
    expect(useBody.getState().weights).toHaveLength(before + 1);
    expect(useBody.getState().weights.at(-1)?.weightKg).toBe(81.9);
  });

  it('een nacht met de hand (23:38 tot 06:50) wordt als handmatig opgeslagen', async () => {
    useSleep.setState({ nights: [] });
    await open('/slaap');
    await fireEvent.press(screen.getByText('Handmatig invoeren'));
    await fireEvent.changeText(screen.getByLabelText('Naar bed'), '23:38');
    await fireEvent.changeText(screen.getByLabelText('Opgestaan'), '06:50');
    await fireEvent.press(screen.getByText('Opslaan'));
    expect(useSleep.getState().nights).toEqual([
      expect.objectContaining({ date: '2026-12-03', minutes: 432, source: 'handmatig' }),
    ]);
    expect(screen.getByText('7:12')).toBeTruthy();
  });

  it('een tijd die geen HH:mm is wordt geweigerd', async () => {
    useSleep.setState({ nights: [] });
    await open('/slaap');
    await fireEvent.press(screen.getByText('Handmatig invoeren'));
    await fireEvent.changeText(screen.getByLabelText('Naar bed'), '2460');
    await fireEvent.changeText(screen.getByLabelText('Opgestaan'), '06:50');
    await fireEvent.press(screen.getByText('Opslaan'));
    expect(screen.getByText('Vul de tijden in als uu:mm, bijvoorbeeld 23:38')).toBeTruthy();
    expect(useSleep.getState().nights).toHaveLength(0);
  });

  it('Samenstelling toont de waarden van de laatste meting en de lichaamsdelen', async () => {
    await open('/gewicht/lichaam');
    expect(screen.getByText('82,40 kg')).toBeTruthy();
    expect(screen.getByText('18,6%')).toBeTruthy();
    expect(screen.getByText('63,8 kg')).toBeTruthy();
    expect(screen.getByText('38,6 kg')).toBeTruthy();
    // Boven bij de kerncijfers en nog eens tegenover de norm.
    expect(screen.getAllByText('Skeletspier')).toHaveLength(2);
    expect(screen.getByText('58,9%')).toBeTruthy();
    expect(screen.getByText('1.840')).toBeTruthy();
    expect(screen.getByLabelText(/Spiermassa en vet per lichaamsdeel. Arm links 3,6 kg spier en 0,8 kg vet/)).toBeTruthy();
  });

  it('Samenstelling verdeelt het gewicht over water, eiwit, bot en vet', async () => {
    await open('/gewicht/lichaam');
    for (const text of ['48,5 kg', '15,1 kg', '3,4 kg', '15,3 kg']) expect(screen.getByText(text)).toBeTruthy();
    // Elk deel staat in de verdeling en nog eens in de vergelijking met de norm.
    for (const text of ['Water', 'Eiwit', 'Bot']) expect(screen.getAllByText(text)).toHaveLength(2);
    expect(screen.queryByText('Botmassa')).toBeNull();
  });

  it('Samenstelling toont vetvrije massa, BMI en spierindex; die laatste twee alleen met een lengte', async () => {
    await open('/gewicht/lichaam');
    expect(screen.getByText('67,1 kg')).toBeTruthy();
    expect(screen.getByText('BMI 24,6')).toBeTruthy();
    expect(screen.getByText('8,3 kg/m²')).toBeTruthy();
    await act(() => useSettings.getState().update({ profile: { heightCm: null, birthYear: null, sex: null } }));
    expect(screen.getByText('Vetvrije massa')).toBeTruthy();
    expect(screen.queryByText(/^BMI/)).toBeNull();
    expect(screen.queryByText('Spierindex')).toBeNull();
  });

  it('Samenstelling zet elke waarde tegenover het standaardbereik bij je lengte', async () => {
    await open('/gewicht/lichaam');
    expect(screen.getByText('Tegenover de norm')).toBeTruthy();
    expect(screen.getByLabelText('Gewicht 82,4 kg, standaard. Standaard is 62,6 tot 84,7 kg.')).toBeTruthy();
    expect(screen.getByLabelText('Vet 15,3 kg, standaard. Standaard is 8,8 tot 17,7 kg.')).toBeTruthy();
    expect(screen.getByLabelText(/^Bot 3,4 kg, laag./)).toBeTruthy();
    expect(screen.getByLabelText(/^Eiwit 15,1 kg, hoog./)).toBeTruthy();
    expect(screen.getByLabelText(/^Water 48,5 kg, standaard./)).toBeTruthy();
    expect(screen.getByLabelText(/^Spiermassa 63,8 kg, uitstekend./)).toBeTruthy();
    expect(screen.getByLabelText(/^Skeletspier 38,6 kg, standaard./)).toBeTruthy();
    expect(screen.getByText('Uitstekend')).toBeTruthy();
    expect(screen.getByText('Laag')).toBeTruthy();
    expect(screen.getByText('62,6 tot 84,7 kg')).toBeTruthy();
  });

  it('Samenstelling toont de gewichtscontrole: doelgewicht en wat er aan vet en spier bij of af moet', async () => {
    await open('/gewicht/lichaam');
    expect(screen.getByText('Gewichtscontrole, in kg')).toBeTruthy();
    expect(screen.getByText('78,1')).toBeTruthy();
    expect(screen.getByText('Doelgewicht')).toBeTruthy();
    expect(screen.getAllByText('−4,3')).toHaveLength(2);
    expect(screen.getByText('Spier erbij')).toBeTruthy();
  });

  it('Samenstelling geeft een oordeel over BMI, vetpercentage en gewicht tegenover ideaal', async () => {
    await open('/gewicht/lichaam');
    for (const text of ['BMI 24,6', 'Vetpercentage 18,6%', 'Gewicht 112% van ideaal']) expect(screen.getByText(text)).toBeTruthy();
    expect(screen.getAllByText('Standaard').length).toBeGreaterThanOrEqual(2);
  });

  it('Samenstelling toont per lichaamsdeel het procent van de norm, met een woord erbij als het afwijkt', async () => {
    await open('/gewicht/lichaam');
    expect(screen.getByText('Per lichaamsdeel, procent van de norm')).toBeTruthy();
    expect(screen.getAllByText('99%')).toHaveLength(2);
    expect(screen.getByText('101%')).toBeTruthy();
    expect(screen.getAllByText('115%')).toHaveLength(2);
    expect(screen.getByText('170% hoog')).toBeTruthy();
    expect(screen.getAllByText('134%')).toHaveLength(2);
  });

  it('zonder lengte en geslacht staat er geen vergelijking met de norm', async () => {
    useSettings.getState().update({ profile: { heightCm: null, birthYear: null, sex: null } });
    await open('/gewicht/lichaam');
    expect(screen.getByText('82,40 kg')).toBeTruthy();
    expect(screen.queryByText('Tegenover de norm')).toBeNull();
    expect(screen.queryByText('Gewichtscontrole, in kg')).toBeNull();
    expect(screen.queryByText('Per lichaamsdeel, procent van de norm')).toBeNull();
    expect(screen.queryByText(/van ideaal/)).toBeNull();
  });

  it('voor een vrouw staan alleen gewicht en vet tegenover de norm', async () => {
    useSettings.getState().update({ profile: { heightCm: 170, birthYear: 1996, sex: 'v' } });
    await open('/gewicht/lichaam');
    expect(screen.getByLabelText(/^Gewicht 82,4 kg, hoog./)).toBeTruthy();
    expect(screen.getByLabelText(/^Vet 15,3 kg, standaard./)).toBeTruthy();
    expect(screen.queryByLabelText(/^Skeletspier 38,6 kg/)).toBeNull();
    expect(screen.queryByText('Gewichtscontrole, in kg')).toBeNull();
    expect(screen.queryByText('Per lichaamsdeel, procent van de norm')).toBeNull();
  });

  it('Samenstelling laat de weerstand per lichaamsdeel pas zien na een tik', async () => {
    await open('/gewicht/lichaam');
    expect(screen.queryByText('300,0 Ω')).toBeNull();
    await fireEvent.press(screen.getByText('Weerstand per lichaamsdeel'));
    expect(screen.getByText('20 kHz')).toBeTruthy();
    expect(screen.getByText('100 kHz')).toBeTruthy();
    expect(screen.getByText('300,0 Ω')).toBeTruthy();
    expect(screen.getByText('220,5 Ω')).toBeTruthy();
    await fireEvent.press(screen.getByText('Weerstand per lichaamsdeel'));
    expect(screen.queryByText('300,0 Ω')).toBeNull();
  });

  it('Samenstelling zonder ijking toont skeletspier en geen verdeling of lichaamsdelen', async () => {
    useBody.setState({
      weights: [{
        id: 'w', at: new Date(2026, 11, 3, 7, 5).toISOString(), weightKg: 82.4, source: 'weegschaal',
        fatPct: 22.4, skeletalKg: 32.4, waterPct: 56.1, bmrKcal: 1751, impedanceOhm: 500,
      }],
    });
    await open('/gewicht/lichaam');
    expect(screen.getByText('22,4%')).toBeTruthy();
    expect(screen.getByText('32,4 kg')).toBeTruthy();
    // Boven bij de kerncijfers en nog eens tegenover de norm.
    expect(screen.getAllByText('Skeletspier')).toHaveLength(2);
    expect(screen.queryByText('Spiermassa')).toBeNull();
    expect(screen.queryByText('Eiwit')).toBeNull();
    expect(screen.queryByLabelText(/per lichaamsdeel/)).toBeNull();
    expect(screen.queryByText('Weerstand per lichaamsdeel')).toBeNull();
  });

  it('Samenstelling toont alleen wat de laatste meting heeft', async () => {
    useBody.setState({
      weights: [{ id: 'w', at: new Date(2026, 11, 3, 7, 5).toISOString(), weightKg: 82.4, source: 'handmatig' }],
    });
    await open('/gewicht/lichaam');
    expect(screen.getByText('82,40 kg')).toBeTruthy();
    expect(screen.queryByText('Vet')).toBeNull();
    expect(screen.queryByText('Spiermassa')).toBeNull();
    expect(screen.queryByText('Lichaamswater')).toBeNull();
    expect(screen.queryByText('Water')).toBeNull();
    expect(screen.queryByLabelText(/per lichaamsdeel/)).toBeNull();
    expect(screen.queryByText('Weerstand per lichaamsdeel')).toBeNull();
    expect(screen.getByText(/alleen een gewicht/i)).toBeTruthy();
  });

  it('een vetpercentage buiten 3 tot 60 wordt niet getoond', async () => {
    useBody.setState({
      weights: [{ id: 'w', at: new Date(2026, 11, 3, 7, 5).toISOString(), weightKg: 82.4, fatPct: 75, source: 'weegschaal' }],
    });
    await open('/gewicht/lichaam');
    expect(screen.queryByText('75,0%')).toBeNull();
    expect(screen.queryByText('Vet')).toBeNull();
  });

  it('een vetpercentage buiten 3 tot 60 staat ook niet op het Gewicht-scherm', async () => {
    useBody.setState({
      weights: [{ id: 'w', at: new Date(2026, 11, 3, 7, 5).toISOString(), weightKg: 82.4, fatPct: 75, source: 'weegschaal' }],
    });
    await open('/gewicht');
    expect(screen.getByText('82,40')).toBeTruthy();
    expect(screen.queryByText('Vetpercentage')).toBeNull();
  });

  it('Progressie toont −3,7 kg, de krachttoename en de verlopen', async () => {
    await open('/progressie');
    expect(screen.getByText('−3,7')).toBeTruthy();
    expect(screen.getByText('kg gewicht')).toBeTruthy();
    expect(screen.getAllByText('+10')).toHaveLength(2);
    expect(screen.getByText('Deadlift')).toBeTruthy();
    expect(screen.getByText('110 naar 130 kg')).toBeTruthy();
    expect(screen.getByText('86,10 naar 82,40 kg')).toBeTruthy();
  });

  it('GewichtVerloop toont −3,7 en de verwachting voor 80 kg', async () => {
    await open('/progressie/gewicht');
    expect(screen.getByText('−3,7')).toBeTruthy();
    expect(screen.getByText(/^Bij dit tempo haal je 80 kg rond \d+ [a-z]+\.$/)).toBeTruthy();
    expect(screen.getByText('Tempo')).toBeTruthy();
    expect(screen.getByText('Laagste meting')).toBeTruthy();
  });

  it('GewichtVerloop toont het teken van het tempo: min bij afvallen, plus bij aankomen', async () => {
    await open('/progressie/gewicht');
    expect(screen.getByText(/^−\d,\d kg per week$/)).toBeTruthy();
  });

  it('GewichtVerloop toont +0,4 kg per week als je aankomt', async () => {
    const week = (n: number, kg: number) => ({
      id: `w${n}`, at: new Date(2026, 11, 3 - 7 * (4 - n), 7).toISOString(), weightKg: kg, source: 'handmatig' as const,
    });
    useBody.setState({ weights: [week(0, 80), week(1, 80.4), week(2, 80.8), week(3, 81.2), week(4, 81.6)] });
    await open('/progressie/gewicht');
    expect(screen.getByText('+0,4 kg per week')).toBeTruthy();
  });

  it('GewichtVerloop kent de periodes 4 weken, 12 weken en Jaar', async () => {
    await open('/progressie/gewicht');
    await fireEvent.press(screen.getByText('4 weken'));
    expect(screen.getByText('kg in 4 weken')).toBeTruthy();
    await fireEvent.press(screen.getByText('Jaar'));
    expect(screen.getByText('kg in een jaar')).toBeTruthy();
    noNaN();
  });

  it('GewichtVerloop zonder doel wijst naar Instellingen', async () => {
    useSettings.getState().update({ goalWeightKg: null });
    await open('/progressie/gewicht');
    expect(screen.getByText(/doelgewicht/i)).toBeTruthy();
    expect(screen.queryByText(/Bij dit tempo/)).toBeNull();
  });

  it('GewichtVerloop zegt het als het tempo van het doel af wijst', async () => {
    useSettings.getState().update({ goalWeightKg: 90 });
    await open('/progressie/gewicht');
    expect(screen.getByText(/van je doel af/)).toBeTruthy();
    expect(screen.queryByText(/Bij dit tempo/)).toBeNull();
  });
});

describe('Wegen', () => {
  const found = { id: 's1', name: 'Weegschaal' };

  const noop = () => undefined;
  const fakeScale = (result: { weightKg: number; impedanceOhm: number | null; impedancesOhm?: number[] }, frames: boolean = true): ScaleService => ({
    scan: (onDevice) => {
      onDevice(found);
      return () => undefined;
    },
    measure: (_id, onFrame) => {
      if (frames) {
        onFrame({ kind: 'live', weightKg: 82.1, stable: false });
        onFrame({ kind: 'live', weightKg: result.weightKg, stable: true });
      }
      return { result: Promise.resolve(result), cancel: noop };
    },
  });

  it('de terugval vindt niets en biedt na 20 s handmatig invoeren', async () => {
    expect(realScale).toBeDefined();
    await open('/gewicht/wegen');
    expect(screen.getByText('Weegschaal zoeken...')).toBeTruthy();
    expect(screen.queryByText('Geen weegschaal gevonden')).toBeNull();
    await tick(19000);
    expect(screen.queryByText('Geen weegschaal gevonden')).toBeNull();
    await tick(1500);
    expect(screen.getByText('Geen weegschaal gevonden')).toBeTruthy();
    expect(screen.getByLabelText('Gewicht in kg')).toBeTruthy();
  });

  it('na de timeout kan het gewicht met de hand worden opgeslagen', async () => {
    await open('/gewicht/wegen');
    await tick(21000);
    await fireEvent.changeText(screen.getByLabelText('Gewicht in kg'), '82,4');
    await fireEvent.press(screen.getByText('Opslaan'));
    expect(useBody.getState().weights[0]).toMatchObject({ weightKg: 82.4, source: 'handmatig' });

    // Na een handmatige weging blijft er niets over van het zoeken: geen stappen en geen voortgangsbalk.
    expect(screen.getByText('Opgeslagen')).toBeTruthy();
    expect(screen.queryByText('Weegschaal gevonden')).toBeNull();
    expect(screen.queryByText('Gewicht stabiel')).toBeNull();
    expect(screen.queryByText('Lichaamssamenstelling meten')).toBeNull();
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(screen.getByText('Klaar')).toBeTruthy();
  });

  describe('vetpercentage met de hand', () => {
    const MESSAGE = 'Vul een vetpercentage van 3 tot 60 in, bijvoorbeeld 18,6';
    const openForm = async () => {
      await open('/gewicht/wegen');
      await tick(21000);
    };

    it('alleen een gewicht bewaart geen vetpercentage', async () => {
      await openForm();
      expect(screen.getByLabelText('Vetpercentage').props.placeholder).toBe('18,6');
      await fireEvent.changeText(screen.getByLabelText('Gewicht in kg'), '82,4');
      await fireEvent.press(screen.getByText('Opslaan'));
      const [entry] = useBody.getState().weights;
      expect(entry).toMatchObject({ weightKg: 82.4, source: 'handmatig' });
      expect(entry).not.toHaveProperty('fatPct');
    });

    it.each([['18,6'], ['18.6']])('gewicht met vetpercentage %s wordt samen bewaard', async (fat) => {
      await openForm();
      await fireEvent.changeText(screen.getByLabelText('Gewicht in kg'), '82,4');
      await fireEvent.changeText(screen.getByLabelText('Vetpercentage'), fat);
      await fireEvent.press(screen.getByText('Opslaan'));
      expect(useBody.getState().weights[0]).toMatchObject({ weightKg: 82.4, fatPct: 18.6, source: 'handmatig' });
    });

    it.each([['2'], ['70'], ['abc']])('vetpercentage %s wordt geweigerd met een melding die het bereik noemt', async (fat) => {
      await openForm();
      await fireEvent.changeText(screen.getByLabelText('Gewicht in kg'), '82,4');
      await fireEvent.changeText(screen.getByLabelText('Vetpercentage'), fat);
      await fireEvent.press(screen.getByText('Opslaan'));
      expect(screen.getByText(MESSAGE)).toBeTruthy();
      expect(useBody.getState().weights).toHaveLength(0);
    });
  });

  it('na een handmatige weging bewaart een weegschaal die later opduikt geen tweede gewicht', async () => {
    let appear: () => void = () => undefined;
    const cancel = jest.fn();
    setScale({
      scan: (onDevice) => {
        appear = () => onDevice(found);
        return () => undefined;
      },
      measure: () => ({ result: Promise.resolve({ weightKg: 90, impedanceOhm: null }), cancel }),
    });
    await open('/gewicht/wegen');
    await tick(21000);
    await fireEvent.changeText(screen.getByLabelText('Gewicht in kg'), '82,4');
    await fireEvent.press(screen.getByText('Opslaan'));
    await act(async () => appear());
    await act(async () => undefined);
    expect(useBody.getState().weights).toHaveLength(1);
    expect(useBody.getState().weights[0]).toMatchObject({ weightKg: 82.4, source: 'handmatig' });
    expect(screen.queryByText('Weegschaal gevonden')).toBeNull();
  });

  it('met een volledig profiel krijgt de meting vet, water en rustverbruik', async () => {
    useSettings.getState().update({ profile: { heightCm: 180, birthYear: 1990, sex: 'm' } });
    setScale(fakeScale({ weightKg: 82.4, impedanceOhm: 500 }));
    await open('/gewicht/wegen');
    await act(async () => undefined);
    const [entry] = useBody.getState().weights;
    expect(entry.weightKg).toBe(82.4);
    expect(entry.source).toBe('weegschaal');
    expect(entry.fatPct).toBeGreaterThanOrEqual(3);
    expect(entry.fatPct).toBeLessThanOrEqual(60);
    expect(entry.waterPct).toBeGreaterThan(0);
    expect(entry.bmrKcal).toBeGreaterThan(0);
    expect(screen.getByText('Bekijk meting')).toBeTruthy();
    noNaN();
  });

  // Een verzonnen rapport, zie domain/__tests__/calibration.test.ts.
  const TEN = [25, 300, 295, 250, 245, 22, 270, 265.5, 225, 220.5];
  const code = (ffmKg: number) => `MM1;80;${TEN.join(',')};${ffmKg};3.4;44;36.8;3.6,3.7,28,10.4,10.6;0.9,0.9,8.4,2.7,2.7`;

  it('met de ingebouwde ijking krijgt een weging alles van het rapport, zonder dat er iets is ingesteld', async () => {
    setBuiltinReference(parseReference(code(64)));
    useSettings.getState().update({ profile: { heightCm: 180, birthYear: 1990, sex: 'm' } });
    setScale(fakeScale({ weightKg: 80, impedanceOhm: 537.3, impedancesOhm: TEN }));
    await open('/gewicht/wegen');
    await act(async () => undefined);
    const [entry] = useBody.getState().weights;
    expect(entry).toMatchObject({
      weightKg: 80,
      fatPct: 20,
      muscleKg: 60.6,
      skeletalKg: 36.8,
      boneKg: 3.4,
      segments: { armLeftKg: 3.6, armRightKg: 3.7, trunkKg: 28, legLeftKg: 10.4, legRightKg: 10.6 },
      fatSegments: { armLeftKg: 0.9, armRightKg: 0.9, trunkKg: 8.4, legLeftKg: 2.7, legRightKg: 2.7 },
    });
    expect(useSettings.getState().settings.scaleReference).toBeNull();
    noNaN();
  });

  it('een eigen ijkcode uit Instellingen gaat voor op de ingebouwde', async () => {
    setBuiltinReference(parseReference(code(64)));
    useSettings.getState().update({ profile: { heightCm: 180, birthYear: 1990, sex: 'm' }, scaleReference: parseReference(code(60)) });
    setScale(fakeScale({ weightKg: 80, impedanceOhm: 537.3, impedancesOhm: TEN }));
    await open('/gewicht/wegen');
    await act(async () => undefined);
    expect(useBody.getState().weights[0].fatPct).toBe(25);
  });

  it('zonder profiel wordt alleen het gewicht opgeslagen', async () => {
    setScale(fakeScale({ weightKg: 82.4, impedanceOhm: 500 }));
    await open('/gewicht/wegen');
    await act(async () => undefined);
    const [entry] = useBody.getState().weights;
    expect(entry).toMatchObject({ weightKg: 82.4, source: 'weegschaal' });
    expect(entry.fatPct).toBeUndefined();
    expect(entry.bmrKcal).toBeUndefined();
  });

  it('zonder impedantie wordt alleen het gewicht opgeslagen', async () => {
    useSettings.getState().update({ profile: { heightCm: 180, birthYear: 1990, sex: 'm' } });
    setScale(fakeScale({ weightKg: 82.4, impedanceOhm: null }));
    await open('/gewicht/wegen');
    await act(async () => undefined);
    const [entry] = useBody.getState().weights;
    expect(entry.fatPct).toBeUndefined();
  });

  it('een onbetrouwbaar vetpercentage (buiten 3 tot 60) wordt niet opgeslagen', async () => {
    useSettings.getState().update({ profile: { heightCm: 180, birthYear: 1990, sex: 'm' } });
    // Zeer lage impedantie geeft een vetvrije massa boven het lichaamsgewicht en dus een negatief vetpercentage.
    setScale(fakeScale({ weightKg: 60, impedanceOhm: 210 }));
    await open('/gewicht/wegen');
    await act(async () => undefined);
    const [entry] = useBody.getState().weights;
    expect(entry.weightKg).toBe(60);
    expect(entry.fatPct).toBeUndefined();
    expect(screen.getByText(/geen betrouwbare meting/i)).toBeTruthy();
  });

  it('toont het live gewicht uit de berichten van de weegschaal', async () => {
    let finish: (r: { weightKg: number; impedanceOhm: number | null }) => void = () => undefined;
    setScale({
      scan: (onDevice) => {
        onDevice(found);
        return () => undefined;
      },
      measure: (_id, onFrame) => ({
        result: new Promise((resolve) => {
          onFrame({ kind: 'live', weightKg: 82.1, stable: false });
          finish = resolve;
        }),
        cancel: noop,
      }),
    });
    await open('/gewicht/wegen');
    expect(screen.getByText('82,10')).toBeTruthy();
    expect(screen.getByText('Weegschaal gevonden')).toBeTruthy();
    expect(useBody.getState().weights).toHaveLength(0);
    await act(async () => finish({ weightKg: 82.4, impedanceOhm: null }));
    expect(screen.getByText('82,40')).toBeTruthy();
  });

  it('een mislukte meting toont de melding en biedt handmatig invoeren', async () => {
    setScale({
      scan: (onDevice) => {
        onDevice(found);
        return () => undefined;
      },
      measure: () => ({ result: Promise.reject(new Error('Verbinding verbroken')), cancel: noop }),
    });
    await open('/gewicht/wegen');
    await act(async () => undefined);
    expect(screen.getByText('Verbinding verbroken')).toBeTruthy();
    expect(screen.getByLabelText('Gewicht in kg')).toBeTruthy();
  });

  it('Opnieuw zoeken meet per poging precies één keer en niet met het oude apparaat', async () => {
    const calls: string[] = [];
    const cancelled: string[] = [];
    let scans = 0;
    setScale({
      scan: (onDevice) => {
        scans += 1;
        // Een echte Bluetooth-scan meldt het apparaat pas even later.
        const timer = setTimeout(() => onDevice(found), 100);
        return () => clearTimeout(timer);
      },
      measure: (id) => {
        const call = id + '#' + scans;
        calls.push(call);
        return { result: Promise.reject(new Error('Verbinding verbroken')), cancel: () => cancelled.push(call) };
      },
    });
    await open('/gewicht/wegen');
    await tick(200);
    expect(calls).toEqual(['s1#1']);
    expect(cancelled).toEqual([]);
    await fireEvent.press(screen.getByText('Opnieuw zoeken'));
    // De Bluetooth-sessie van de vorige poging wordt gestopt.
    expect(cancelled).toEqual(['s1#1']);
    await tick(200);
    expect(scans).toBe(2);
    expect(calls).toEqual(['s1#1', 's1#2']);
  });

  it('weggaan uit Wegen stopt de lopende meting en het zoeken', async () => {
    let cancels = 0;
    let scanStops = 0;
    setScale({
      scan: (onDevice) => {
        onDevice(found);
        return () => {
          scanStops += 1;
        };
      },
      measure: () => ({
        result: new Promise(() => undefined),
        cancel: () => {
          cancels += 1;
        },
      }),
    });
    await open('/gewicht');
    await fireEvent.press(screen.getByText('Nu wegen'));
    expect(screen).toHavePathname('/gewicht/wegen');
    expect(cancels).toBe(0);
    await fireEvent.press(screen.getByText('Annuleren'));
    expect(screen).toHavePathname('/gewicht');
    expect(cancels).toBe(1);
    expect(scanStops).toBe(1);
  });
});
