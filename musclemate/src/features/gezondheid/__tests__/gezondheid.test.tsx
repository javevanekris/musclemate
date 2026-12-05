import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { clearAllData, memoryStorage, setStorage, useMedical, useSettings } from '@/data';
import { SITES } from '@/domain/cycle';
import type { Compound, LabDraw, Pressure } from '@/domain/types';
import { lock } from '@/services/lock';

import { useLock } from '../lock';
import { overlayFor } from '../overlay';
import { parseTime, rangeText, whenText } from '../text';
import { warnings } from '../warnings';

// Donderdag 3 december 2026, 17:00.
const NOW = new Date(2026, 11, 3, 17);

jest.setTimeout(30000);

beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
  setStorage(memoryStorage());
  clearAllData();
  useSettings.getState().update({ onboarded: true });
  useLock.setState({ status: 'checking', busy: false });
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

const open = (url: string) => renderRouter('./app', { initialUrl: url });
const medical = () => useMedical.getState();

const hematocrit = (value: number): LabDraw => ({
  id: 'l1',
  date: '2026-11-30',
  values: [{ key: 'hematocriet', name: 'Hematocriet', value, unit: 'L/L', low: 0.4, high: 0.5 }],
});
const bp = (daysAgo: number, systolic: number, diastolic: number): Pressure => ({
  id: `p${daysAgo}`,
  at: new Date(2026, 11, 3 - daysAgo, 8).toISOString(),
  systolic,
  diastolic,
});
const compound: Compound = {
  id: 'c1', name: 'Middel A', dose: '1 ml', frequency: 'maandag', start: '2026-10-01', end: '2026-12-20', phase: 'kuur', injectable: true,
};

describe('teksten en waarschuwingen', () => {
  it('schrijft bereik, dagen en tijd', () => {
    expect(rangeText({ low: 0.4, high: 0.5 })).toBe('0,4 tot 0,5');
    expect(rangeText({ high: 45 })).toBe('tot 45');
    expect(rangeText({ low: 90 })).toBe('vanaf 90');
    expect(rangeText({})).toBeNull();
    expect(whenText('2026-12-03', '2026-12-03')).toBe('vandaag');
    expect(whenText('2026-12-08', '2026-12-03')).toBe('over 5 dagen');
    expect(whenText('2026-12-01', '2026-12-03')).toBe('2 dagen geleden');
    expect(parseTime('8:05')).toEqual({ hours: 8, minutes: 5 });
    expect(parseTime('0815')).toEqual({ hours: 8, minutes: 15 });
    expect(parseTime('25:00')).toBeNull();
  });

  it('meldt hematocriet, bloeddruk en een verlopen afname met het advies van een arts', () => {
    const list = warnings(
      {
        labs: [hematocrit(0.53)],
        pressures: [bp(0, 150, 95), bp(1, 146, 92), bp(2, 142, 89)],
        planned: [{ id: 'g', date: '2026-11-20', label: 'Nulmeting' }],
      },
      NOW,
    );
    expect(list.map((w) => w.key)).toEqual(['hematocriet', 'bloeddruk', 'afname']);
    expect(list[0].text).toBe('0,53 L/L op 30 nov, het bereik is 0,4 tot 0,5. Ga hiermee naar een arts.');
    expect(list[1].text).toBe('Gemiddeld 146/92 over 3 metingen in 7 dagen. Ga hiermee naar een arts.');
    expect(list[2].text).toBe('Nulmeting stond gepland op 20 nov.');
    expect(warnings({ labs: [hematocrit(0.47)], pressures: [bp(0, 128, 82)], planned: [] }, NOW)).toEqual([]);
  });

  it('geeft een grafiek alleen de periodes en afnames binnen zijn venster', () => {
    const from = new Date(2026, 10, 1).getTime();
    const to = new Date(2026, 11, 3).getTime();
    const overlay = overlayFor([compound], [hematocrit(0.5), { ...hematocrit(0.5), id: 'oud', date: '2026-08-01' }], from, to);
    expect(overlay?.bands).toHaveLength(1);
    expect(overlay?.marks).toEqual([new Date(2026, 10, 30).getTime()]);
    expect(overlay?.legend.map((l) => l.label)).toEqual(['Kuur']);
    expect(overlayFor([{ ...compound, start: '2027-01-01', end: undefined }], [], from, to)).toBeNull();
  });
});

describe('Gezondheid', () => {
  it('begint leeg, zonder slot in de testomgeving', async () => {
    await open('/gezondheid');
    expect(screen.getByText('Afname toevoegen')).toBeTruthy();
    expect(screen.getByText(/Labs verschillen/)).toBeTruthy();
    expect(screen.getByText(/er gaat niets naar Apple Health/)).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('bewaart een afname en zet een waarde buiten het bereik in het rood bovenaan', async () => {
    await open('/gezondheid/afname');
    await fireEvent.changeText(screen.getByLabelText('Datum'), '30-11-2026');
    await fireEvent.changeText(screen.getByLabelText('Waarde'), '0,53');
    await fireEvent.changeText(screen.getByLabelText('Bereik van'), '0,40');
    await fireEvent.changeText(screen.getByLabelText('Bereik tot'), '0,50');
    await fireEvent.press(screen.getByText('Afname opslaan'));
    expect(medical().labs).toHaveLength(1);
    expect(medical().labs[0]).toMatchObject({
      date: '2026-11-30',
      values: [{ key: 'hematocriet', name: 'Hematocriet', value: 0.53, unit: 'L/L', low: 0.4, high: 0.5 }],
    });
  });

  it('weigert een afname zonder waarde, met een datum in de toekomst of een omgekeerd bereik', async () => {
    await open('/gezondheid/afname');
    await fireEvent.press(screen.getByText('Afname opslaan'));
    expect(screen.getByText('Vul minstens één waarde in')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Waarde'), '0,47');
    await fireEvent.changeText(screen.getByLabelText('Bereik van'), '0,5');
    await fireEvent.changeText(screen.getByLabelText('Bereik tot'), '0,4');
    await fireEvent.press(screen.getByText('Afname opslaan'));
    expect(screen.getByText('Hematocriet: het bereik loopt van laag naar hoog')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Bereik tot'), '');
    await fireEvent.changeText(screen.getByLabelText('Datum'), '5-12-2026');
    await fireEvent.press(screen.getByText('Afname opslaan'));
    expect(screen.getByText('Die datum ligt in de toekomst')).toBeTruthy();
    expect(medical().labs).toHaveLength(0);
  });

  it('zet eenheid en bereik van de vorige uitslag klaar en haalt een geplande afname weg', async () => {
    useMedical.setState({ labs: [{ ...hematocrit(0.46), lab: 'Lab X' }], planned: [{ id: 'g1', date: '2026-12-01', label: 'Halverwege' }] });
    await open('/gezondheid/afname?gepland=g1');
    expect(screen.getByLabelText('Lab (mag leeg)').props.value).toBe('Lab X');
    expect(screen.getByLabelText('Bereik tot').props.value).toBe('0,5');
    await fireEvent.changeText(screen.getByLabelText('Waarde'), '0,48');
    await fireEvent.press(screen.getByText('Afname opslaan'));
    expect(medical().labs).toHaveLength(2);
    expect(medical().labs[1].values[0]).toMatchObject({ value: 0.48, low: 0.4, high: 0.5 });
    expect(medical().planned).toEqual([]);
  });

  it('toont waarschuwingen en het verloop van een waarde', async () => {
    useMedical.setState({ labs: [{ ...hematocrit(0.46), id: 'l0', date: '2026-08-01' }, hematocrit(0.53)] });
    await open('/gezondheid');
    expect(screen.getByText('Hematocriet boven het bereik')).toBeTruthy();
    expect(screen.getByText('30 nov, boven het bereik')).toBeTruthy();
    expect(screen.getByText('1 waarde, 1 buiten bereik')).toBeTruthy();
  });

  it('toont het verloop van één waarde', async () => {
    useMedical.setState({ labs: [{ ...hematocrit(0.46), id: 'l0', date: '2026-08-01' }, hematocrit(0.53)] });
    await open('/gezondheid/waarde?key=hematocriet');
    expect(screen.getByText('30 nov, boven het bereik (0,4 tot 0,5)')).toBeTruthy();
    expect(screen.getByLabelText('Hematocriet ging van 0,46 L/L naar 0,53 L/L')).toBeTruthy();
    expect(screen.getByText('binnen het bereik, 0,4 tot 0,5')).toBeTruthy();
  });

  it('twee afnames op dezelfde dag geven twee rijen zonder dubbele key', async () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    useMedical.setState({ labs: [{ ...hematocrit(0.46), id: 'l1' }, { ...hematocrit(0.48), id: 'l2' }] });
    await open('/gezondheid/waarde?key=hematocriet');
    expect(screen.getAllByText('binnen het bereik, 0,4 tot 0,5')).toHaveLength(2);
    const keyWarnings = error.mock.calls.filter((c) => String(c[0]).includes('same key'));
    expect(keyWarnings).toEqual([]);
  });

  it('logt een bloeddrukmeting en weigert onzin', async () => {
    await open('/gezondheid?tab=bloeddruk');
    await fireEvent.changeText(screen.getByLabelText('Bovendruk'), '82');
    await fireEvent.changeText(screen.getByLabelText('Onderdruk'), '128');
    await fireEvent.press(screen.getByText('Meting opslaan'));
    expect(screen.getByText('Vul de bovendruk en de onderdruk in, bijvoorbeeld 128 en 82')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Bovendruk'), '128');
    await fireEvent.changeText(screen.getByLabelText('Onderdruk'), '82');
    await fireEvent.changeText(screen.getByLabelText('Hartslag (mag leeg)'), '64');
    await fireEvent.changeText(screen.getByLabelText('Tijd'), '8:15');
    await fireEvent.press(screen.getByRole('button', { name: 'Arm links' }));
    await fireEvent.press(screen.getByText('Meting opslaan'));
    expect(medical().pressures).toHaveLength(1);
    expect(medical().pressures[0]).toMatchObject({ systolic: 128, diastolic: 82, pulse: 64, arm: 'links' });
    expect(new Date(medical().pressures[0].at).getHours()).toBe(8);
    expect(screen.getByLabelText('128/82 mmHg')).toBeTruthy();
    expect(screen.getByText('Gemiddeld over 7 dagen, 1 meting, hartslag 64')).toBeTruthy();
  });

  it('waarschuwt bij herhaaldelijk hoge bloeddruk, ook op Vandaag zonder details', async () => {
    useMedical.setState({ pressures: [bp(2, 142, 89), bp(1, 146, 92), bp(0, 150, 95)] });
    await open('/');
    expect(screen.getByText('Gezondheid vraagt je aandacht')).toBeTruthy();
    expect(screen.queryByText(/146\/92/)).toBeNull();
  });

  it('voegt een middel toe en logt een injectie op de voorgestelde plek', async () => {
    await open('/gezondheid/middel');
    await fireEvent.press(screen.getByText('Middel opslaan'));
    expect(screen.getByText('Geef het middel een naam')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Naam'), 'Middel A');
    await fireEvent.changeText(screen.getByLabelText('Startdatum'), '1-10-2026');
    await fireEvent.changeText(screen.getByLabelText('Einddatum'), '20-12-2026');
    await fireEvent.press(screen.getByText('Middel opslaan'));
    expect(medical().compounds).toHaveLength(1);
    expect(medical().compounds[0]).toMatchObject({ name: 'Middel A', start: '2026-10-01', end: '2026-12-20', phase: 'kuur', injectable: true });
  });

  it('roteert injectieplekken en maakt een log ongedaan', async () => {
    useMedical.setState({
      compounds: [compound],
      intakes: [{ id: 'i1', at: new Date(2026, 11, 1, 20).toISOString(), compoundId: 'c1', site: SITES[0] }],
    });
    await open('/gezondheid?tab=kuur');
    await fireEvent.press(screen.getByText('Log'));
    expect(screen.getByText(`Voorstel: ${SITES[1].toLowerCase()}, die plek is het langst niet gebruikt.`)).toBeTruthy();
    await fireEvent.press(screen.getByText('Log injectie'));
    expect(medical().intakes).toHaveLength(2);
    expect(medical().intakes[1]).toMatchObject({ compoundId: 'c1', site: SITES[1] });
    await fireEvent.press(screen.getByText('Ongedaan maken'));
    expect(medical().intakes).toHaveLength(1);
  });

  it('plant de afnames rond een kuur één keer', async () => {
    useMedical.setState({ compounds: [compound] });
    await open('/gezondheid?tab=kuur');
    await fireEvent.press(screen.getByText('Plan deze afnames'));
    expect(medical().planned.map((p) => [p.date, p.label])).toEqual([
      ['2026-09-24', 'Nulmeting'],
      ['2026-11-10', 'Halverwege de kuur'],
      ['2026-12-27', 'Na de kuur'],
    ]);
    await fireEvent.press(screen.getByText('Plan deze afnames'));
    expect(medical().planned).toHaveLength(3);
    expect(screen.getByText('Deze afnames stonden al gepland.')).toBeTruthy();
  });

  it('verwijdert een middel samen met zijn logboek', () => {
    useMedical.setState({ compounds: [compound], intakes: [{ id: 'i1', at: NOW.toISOString(), compoundId: 'c1' }] });
    medical().removeCompound('c1');
    expect(medical().compounds).toEqual([]);
    expect(medical().intakes).toEqual([]);
  });
});

describe('het slot', () => {
  it('blijft dicht als de toestelcontrole een fout geeft', async () => {
    jest.spyOn(lock, 'level').mockRejectedValue(new Error('native fout'));
    jest.spyOn(lock, 'authenticate').mockResolvedValue(false);
    useMedical.setState({ labs: [hematocrit(0.53)] });
    await open('/gezondheid');
    await act(async () => {});
    expect(useLock.getState().status).toBe('locked');
    expect(screen.queryByText('Hematocriet boven het bereik')).toBeNull();
  });

  it('houdt de inhoud verborgen tot Face ID lukt en gaat dicht op de achtergrond', async () => {
    jest.spyOn(lock, 'level').mockResolvedValue('biometrie');
    const authenticate = jest.spyOn(lock, 'authenticate').mockResolvedValue(false);
    useMedical.setState({ labs: [hematocrit(0.53)] });
    await open('/gezondheid');
    await act(async () => {});
    // De eerste vraag komt vanzelf en mislukt hier.
    expect(authenticate).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/Dit onderdeel zit op slot/)).toBeTruthy();
    expect(screen.queryByText('Hematocriet boven het bereik')).toBeNull();

    authenticate.mockResolvedValue(true);
    await fireEvent.press(screen.getByText('Ontgrendel'));
    await act(async () => {});
    expect(screen.getByText('Hematocriet boven het bereik')).toBeTruthy();

    // Op de achtergrond gaat het slot dicht; terug in de app vraagt het opnieuw om Face ID.
    authenticate.mockResolvedValue(false);
    await act(async () => useLock.getState().relock());
    expect(authenticate).toHaveBeenCalledTimes(3);
    expect(screen.queryByText('Hematocriet boven het bereik')).toBeNull();
  });
});
