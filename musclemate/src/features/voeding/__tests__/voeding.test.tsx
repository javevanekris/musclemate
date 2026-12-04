import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import {
  clearAllData, loadDemoData, memoryStorage, setStorage, useNutrition, useSettings,
} from '@/data';
import type { Dish, Food } from '@/domain/types';
import type { KitchenScaleService } from '@/services/kitchenScale/types';
import { setKitchenScale } from '@/services/kitchenScale';

// Donderdag 3 december 2026, 17:00: de dag van de ontwerpen en de demodata.
const NOW = new Date(2026, 11, 3, 17);

// De eerste test laadt de hele routeboom; met een koude cache duurt dat langer dan 5 s.
jest.setTimeout(30000);

let fetchMock: jest.Mock;

beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
  setStorage(memoryStorage());
  clearAllData();
  useSettings.getState().update({ onboarded: true }); // de poort stuurt anders naar start/doel
  fetchMock = jest.fn();
  globalThis.fetch = fetchMock as unknown as typeof fetch;
});

afterEach(() => {
  jest.useRealTimers();
});

const open = (url: string) => renderRouter('./app', { initialUrl: url });
const noNaN = () => expect(JSON.stringify(screen.toJSON())).not.toContain('NaN');
const tick = (ms: number) => act(() => jest.advanceTimersByTime(ms));
const reply = (body: unknown, status = 200) =>
  Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) } as Response);

const kwark: Food = {
  id: 'kwark', name: 'Kwark mager', kcal100: 59, protein100: 10.4, carbs100: 3.6, fat100: 0.3, portionG: 250, source: 'eigen',
};
const havermout: Food = {
  id: 'havermout', name: 'Havermout', kcal100: 370, protein100: 13, carbs100: 60, fat100: 7, portionG: 60, source: 'eigen',
};
const bowl: Dish = {
  id: 'bowl', name: 'Kwark met muesli', favorite: true,
  ingredients: [{ food: kwark, grams: 250 }, { food: havermout, grams: 40 }],
};

const urls = ['/voeding', '/voeding/week', '/voeding/toevoegen', '/voeding/scan', '/voeding/gerecht/nieuw'];

describe('lege stores', () => {
  it.each(urls)('%s rendert zonder NaN', async (url) => {
    await open(url);
    expect(screen).toHavePathname(url);
    noNaN();
  });

  it('Dag toont "Nog niets gegeten vandaag" en het hele dagdoel als restant', async () => {
    await open('/voeding');
    expect(screen.getByText('Nog niets gegeten vandaag')).toBeTruthy();
    expect(screen.getByText('2.400')).toBeTruthy();
    expect(screen.getByText('0 gegeten van 2.400')).toBeTruthy();
    expect(screen.getByText('Donderdag 3 december')).toBeTruthy();
  });

  it('Week toont een hint zonder gemiddelde', async () => {
    await open('/voeding/week');
    expect(screen.getByText('Nog geen volledige dagen')).toBeTruthy();
  });

  it('Toevoegen toont "Handmatig invoeren" en een hint onder Recent', async () => {
    await open('/voeding/toevoegen');
    expect(screen.getByText('Handmatig invoeren')).toBeTruthy();
    expect(screen.getByText('Nog niets recent')).toBeTruthy();
  });

  it('een onbekend gerecht toont "Gerecht niet gevonden"', async () => {
    await open('/voeding/gerecht/bestaat-niet');
    expect(screen.getByText('Gerecht niet gevonden')).toBeTruthy();
  });

  it('Favorieten en Eigen gerechten tonen een lege staat', async () => {
    await open('/voeding/toevoegen');
    await fireEvent.press(screen.getByText('Favorieten'));
    expect(screen.getByText('Nog geen favorieten')).toBeTruthy();
    await fireEvent.press(screen.getByText('Eigen gerechten'));
    expect(screen.getByText('Nog geen gerechten')).toBeTruthy();
    noNaN();
  });
});

describe('met demodata', () => {
  beforeEach(() => loadDemoData(NOW));

  it.each(urls)('%s rendert zonder NaN', async (url) => {
    await open(url);
    expect(screen).toHavePathname(url);
    noNaN();
  });

  it('Dag toont het restant, de macro\'s en de maaltijden van de ontwerpen', async () => {
    await open('/voeding');
    expect(screen.getByText('760')).toBeTruthy();
    expect(screen.getByText('kcal over')).toBeTruthy();
    expect(screen.getByText('1.640 gegeten van 2.400')).toBeTruthy();
    expect(screen.getByText('Havermout met banaan')).toBeTruthy();
    expect(screen.getByText('07:30')).toBeTruthy();
    expect(screen.getByText('112')).toBeTruthy();
    expect(screen.getByText('/ 160 g')).toBeTruthy();
    expect(screen.getByLabelText('Vijf eetmomenten vullen samen 68 procent van het dagdoel')).toBeTruthy();
  });

  it('boven het doel staat er "kcal te veel"', async () => {
    useSettings.getState().update({ goalKcal: 1500 });
    await open('/voeding');
    expect(screen.getByText('140')).toBeTruthy();
    expect(screen.getByText('kcal te veel')).toBeTruthy();
  });

  it('een maaltijd kan verwijderd worden', async () => {
    await open('/voeding');
    await fireEvent.press(screen.getByText('Appel'));
    await fireEvent.press(screen.getByText('Verwijderen'));
    expect(useNutrition.getState().entries.some((e) => e.name === 'Appel')).toBe(false);
    expect(screen.queryByText('Appel')).toBeNull();
    expect(screen.getByText('855')).toBeTruthy();
  });

  it('Week toont het gemiddelde over de volledige dagen en de tabel', async () => {
    await open('/voeding/week');
    expect(screen.getByText('2.347')).toBeTruthy();
    expect(screen.getByText('kcal per dag')).toBeTruthy();
    expect(screen.getByText('Gemiddeld over maandag tot woensdag, doel 2.400')).toBeTruthy();
    expect(screen.getByText('Week 49')).toBeTruthy();
    expect(screen.getByText('2.310')).toBeTruthy();
    expect(screen.getByText('2.480')).toBeTruthy();
    expect(screen.getAllByText('1.640').length).toBeGreaterThan(0);
    expect(screen.getByText('tot nu toe')).toBeTruthy();
    // De demodata verdeelt eiwit als 20 procent van de kcal (115, 124 en 112 g), niet zoals de ontwerpen.
    expect(screen.getByText('115 g')).toBeTruthy();
    expect(screen.getAllByText('112 g')).toHaveLength(2);
    expect(screen.getByText('Gemiddeld eiwit')).toBeTruthy();
    expect(screen.getByText('117 g')).toBeTruthy();
  });

  it('de link Week opent het weekscherm', async () => {
    await open('/voeding');
    await fireEvent.press(screen.getByText('Week'));
    expect(screen).toHavePathname('/voeding/week');
  });
});

describe('Toevoegen', () => {
  it('een product uit Recent toevoegen met de portiestappen', async () => {
    useNutrition.setState({ foods: [kwark, havermout] });
    await open('/voeding/toevoegen');
    await fireEvent.press(screen.getByLabelText('Kwark mager toevoegen'));
    expect(screen.getByLabelText('Gewicht in gram').props.value).toBe('250');
    await fireEvent.press(screen.getByLabelText('50 gram meer'));
    await fireEvent.press(screen.getByText('Toevoegen aan vandaag'));
    const entry = useNutrition.getState().entries[0];
    expect(entry).toMatchObject({ name: 'Kwark mager', grams: 300, kcal: 177, foodId: 'kwark', date: '2026-12-03', time: '17:00' });
    expect(screen).toHavePathname('/voeding');
    expect(screen.queryByText('Nog niets gegeten vandaag')).toBeNull();
  });

  it('het gewicht kan getypt worden met een komma', async () => {
    useNutrition.setState({ foods: [kwark] });
    await open('/voeding/toevoegen');
    await fireEvent.press(screen.getByLabelText('Kwark mager toevoegen'));
    await fireEvent.changeText(screen.getByLabelText('Gewicht in gram'), '82,5');
    await fireEvent.press(screen.getByText('Toevoegen aan vandaag'));
    expect(useNutrition.getState().entries[0].grams).toBe(82.5);
  });

  it('handmatig invoeren: 82,5 in het gewichtsveld wordt 82.5 en het eten komt onder Recent', async () => {
    await open('/voeding/toevoegen');
    await fireEvent.press(screen.getByText('Handmatig invoeren'));
    await fireEvent.changeText(screen.getByLabelText('Naam'), 'Pindakaas');
    await fireEvent.changeText(screen.getByLabelText('Kcal per 100 g'), '600');
    await fireEvent.changeText(screen.getByLabelText('Eiwit per 100 g'), '25,5');
    await fireEvent.changeText(screen.getByLabelText('Gewicht in gram'), '82,5');
    await fireEvent.press(screen.getByText('Toevoegen aan vandaag'));
    const { entries, foods } = useNutrition.getState();
    expect(entries).toHaveLength(1);
    expect(entries[0].grams).toBe(82.5);
    expect(entries[0].kcal).toBe(495);
    expect(foods).toHaveLength(1);
    expect(foods[0]).toMatchObject({ name: 'Pindakaas', source: 'eigen', kcal100: 600, protein100: 25.5 });
    expect(entries[0].foodId).toBe(foods[0].id);
    expect(screen).toHavePathname('/voeding');
  });

  it('handmatig invoeren zonder naam of kcal geeft een melding en bewaart niets', async () => {
    await open('/voeding/toevoegen');
    await fireEvent.press(screen.getByText('Handmatig invoeren'));
    await fireEvent.press(screen.getByText('Toevoegen aan vandaag'));
    expect(screen.getByText('Vul een naam in')).toBeTruthy();
    expect(useNutrition.getState().entries).toHaveLength(0);
    await fireEvent.changeText(screen.getByLabelText('Naam'), 'Water');
    await fireEvent.press(screen.getByText('Toevoegen aan vandaag'));
    expect(screen.getByText('Vul de kcal per 100 g in')).toBeTruthy();
    expect(useNutrition.getState().foods).toHaveLength(0);
  });

  it('zoeken wacht 400 ms en begint pas bij 3 tekens', async () => {
    fetchMock.mockReturnValue(
      reply({ hits: [{ code: '8710398500434', product_name: 'Magere kwark', nutriments: { 'energy-kcal_100g': 59 } }] }),
    );
    await open('/voeding/toevoegen');
    await fireEvent.changeText(screen.getByLabelText('Zoek product of gerecht'), 'kw');
    await tick(1000);
    expect(fetchMock).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByLabelText('Zoek product of gerecht'), 'kwark');
    await tick(399);
    expect(fetchMock).not.toHaveBeenCalled();
    await tick(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toContain('q=kwark&');
    expect(await screen.findByText('Magere kwark, 100 g')).toBeTruthy();
    // Toevoegen bewaart het product ook als Food, zodat het onder Recent staat.
    await fireEvent.press(screen.getByLabelText('Magere kwark toevoegen'));
    await fireEvent.press(screen.getByText('Toevoegen aan vandaag'));
    expect(useNutrition.getState().foods[0]).toMatchObject({ name: 'Magere kwark', source: 'openfoodfacts', barcode: '8710398500434' });
    expect(useNutrition.getState().entries[0].kcal).toBe(59);
  });

  it('een zoekfout toont de melding en de handmatige invoer blijft', async () => {
    fetchMock.mockRejectedValue(new Error('offline'));
    await open('/voeding/toevoegen');
    await fireEvent.changeText(screen.getByLabelText('Zoek product of gerecht'), 'kwark');
    await tick(400);
    expect(await screen.findByText('Geen verbinding met Open Food Facts')).toBeTruthy();
    expect(screen.getByText('Handmatig invoeren')).toBeTruthy();
  });

  it('Eigen gerechten toont gerechten met een link naar de editor en voegt een portie toe', async () => {
    useNutrition.setState({ dishes: [bowl] });
    await open('/voeding/toevoegen');
    await fireEvent.press(screen.getByText('Eigen gerechten'));
    expect(screen.getByText('Nieuw gerecht')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Kwark met muesli toevoegen'));
    await fireEvent.press(screen.getByText('Toevoegen aan vandaag'));
    expect(useNutrition.getState().entries[0]).toMatchObject({ name: 'Kwark met muesli', dishId: 'bowl', grams: 290, kcal: 296 });
  });

  it('Favorieten toont alleen favoriete gerechten', async () => {
    useNutrition.setState({ dishes: [bowl, { ...bowl, id: 'ander', name: 'Soep', favorite: false }] });
    await open('/voeding/toevoegen');
    await fireEvent.press(screen.getByText('Favorieten'));
    expect(screen.getByText('Kwark met muesli')).toBeTruthy();
    expect(screen.queryByText('Soep')).toBeNull();
  });
});

describe('Scan', () => {
  it('zonder camera typ je de barcode in en kiest een portie', async () => {
    fetchMock.mockReturnValue(
      reply({
        status: 1,
        product: {
          code: '8710398500434', product_name: 'Magere kwark', serving_quantity: 250,
          nutriments: { 'energy-kcal_100g': 59, proteins_100g: 10.4, carbohydrates_100g: 3.6, fat_100g: 0.3 },
        },
      }),
    );
    await open('/voeding/scan');
    await fireEvent.changeText(screen.getByLabelText('Barcode intypen'), '8710398500434');
    await fireEvent.press(screen.getByText('Zoek barcode'));
    expect(await screen.findByText('Magere kwark')).toBeTruthy();
    expect(screen.getByText('Per 100 g: 59 kcal, 10,4 g eiwit, 3,6 g koolhydraten, 0,3 g vet')).toBeTruthy();
    expect(screen.getByText('148')).toBeTruthy();
    await fireEvent.press(screen.getByText('Toevoegen aan vandaag'));
    expect(useNutrition.getState().entries[0]).toMatchObject({ name: 'Magere kwark', grams: 250, kcal: 148 });
    expect(useNutrition.getState().foods[0].barcode).toBe('8710398500434');
    expect(screen).toHavePathname('/voeding');
  });

  it('een mislukte opzoeking toont de foutmelding en de handmatige invoer met de barcode', async () => {
    fetchMock.mockRejectedValue(new TypeError('Network request failed'));
    await open('/voeding/scan');
    await fireEvent.changeText(screen.getByLabelText('Barcode intypen'), '8710398500434');
    await fireEvent.press(screen.getByText('Zoek barcode'));
    expect(await screen.findByText('Geen verbinding met Open Food Facts')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Naam'), 'Kwark');
    await fireEvent.changeText(screen.getByLabelText('Kcal per 100 g'), '59');
    await fireEvent.press(screen.getByText('Toevoegen aan vandaag'));
    expect(useNutrition.getState().foods[0]).toMatchObject({ name: 'Kwark', source: 'eigen', barcode: '8710398500434' });
  });

  it('een onbekende barcode zegt dat het product niet gevonden is', async () => {
    fetchMock.mockReturnValue(reply({ status: 0 }, 404));
    await open('/voeding/scan');
    await fireEvent.changeText(screen.getByLabelText('Barcode intypen'), '0000');
    await fireEvent.press(screen.getByText('Zoek barcode'));
    expect(await screen.findByText('Product niet gevonden')).toBeTruthy();
    expect(screen.getByLabelText('Naam')).toBeTruthy();
  });
});

describe('Scan: bekende producten en opnieuw scannen', () => {
  const scan = async (code: string) => {
    await fireEvent.changeText(screen.getByLabelText('Barcode intypen'), code);
    await fireEvent.press(screen.getByText('Zoek barcode'));
  };

  it('een product dat je zelf met barcode bewaarde wordt lokaal gevonden, ook zonder verbinding', async () => {
    fetchMock.mockRejectedValue(new TypeError('Network request failed'));
    await open('/voeding/scan');
    await scan('8710398500434');
    expect(await screen.findByText('Geen verbinding met Open Food Facts')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Naam'), 'Kwark');
    await fireEvent.changeText(screen.getByLabelText('Kcal per 100 g'), '59');
    await fireEvent.press(screen.getByText('Toevoegen aan vandaag'));
    expect(useNutrition.getState().foods).toHaveLength(1);
    const stored = useNutrition.getState().foods[0];

    fetchMock.mockClear();
    await open('/voeding/scan');
    await scan('8710398500434');
    expect(await screen.findByText('Gevonden')).toBeTruthy();
    expect(screen.getByText('Kwark')).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByText('Toevoegen aan vandaag'));
    expect(useNutrition.getState().foods).toHaveLength(1);
    expect(useNutrition.getState().entries).toHaveLength(2);
    expect(useNutrition.getState().entries[1]).toMatchObject({ foodId: stored.id, name: 'Kwark' });
  });

  it('toevoegen van een bewaard product maakt geen tweede product', async () => {
    useNutrition.setState({ foods: [{ ...kwark, barcode: '8710398500434' }] });
    await open('/voeding/scan');
    await scan('8710398500434');
    expect(await screen.findByText('Gevonden')).toBeTruthy();
    await fireEvent.press(screen.getByText('Toevoegen aan vandaag'));
    expect(useNutrition.getState().foods).toHaveLength(1);
    expect(useNutrition.getState().entries[0]).toMatchObject({ foodId: 'kwark', grams: 250 });
  });

  it('Opnieuw scannen na een gevonden product brengt de camera terug en zet de portie op 100 g', async () => {
    fetchMock.mockReturnValue(
      reply({ status: 1, product: { code: '1', product_name: 'Magere kwark', serving_quantity: 250, nutriments: { 'energy-kcal_100g': 59 } } }),
    );
    await open('/voeding/scan');
    await scan('1');
    expect(await screen.findByText('Magere kwark')).toBeTruthy();
    expect(screen.getByText('148')).toBeTruthy();
    await fireEvent.press(screen.getByText('Opnieuw scannen'));
    expect(screen.queryByText('Magere kwark')).toBeNull();
    expect(screen.queryByText('Gevonden')).toBeNull();
    expect(screen.getByLabelText('Barcode intypen')).toBeTruthy();

    fetchMock.mockReturnValue(
      reply({ status: 1, product: { code: '2', product_name: 'Havermout', nutriments: { 'energy-kcal_100g': 370 } } }),
    );
    await scan('2');
    expect(await screen.findByText('Havermout')).toBeTruthy();
    expect(screen.getByText('370')).toBeTruthy();
  });

  it.each([
    ['onbekend product', () => fetchMock.mockReturnValue(reply({ status: 0 }, 404)), 'Product niet gevonden'],
    ['mislukte opzoeking', () => fetchMock.mockRejectedValue(new TypeError('Network request failed')), 'Geen verbinding met Open Food Facts'],
  ])('Opnieuw scannen na een %s brengt het scherm terug naar scannen', async (_name, setup, message) => {
    setup();
    await open('/voeding/scan');
    await scan('0000');
    expect(await screen.findByText(message)).toBeTruthy();
    await fireEvent.press(screen.getByText('Opnieuw scannen'));
    expect(screen.queryByText(message)).toBeNull();
    expect(screen.queryByLabelText('Naam')).toBeNull();
    expect(screen.getByLabelText('Barcode intypen')).toBeTruthy();
  });
});

describe('keukenweegschaal', () => {
  const fakeScale = (grams: number, stable: boolean, find = true): KitchenScaleService => ({
    scan: (onDevice) => {
      if (find) onDevice({ id: 'k1', name: 'KN2432LB' });
      return () => undefined;
    },
    watch: (_id, onWeight) => {
      onWeight(grams, stable);
      return () => undefined;
    },
  });

  afterEach(() => setKitchenScale(null));

  it('"Gebruik dit gewicht" zet de portie op 250 g', async () => {
    setKitchenScale(fakeScale(250, true));
    useNutrition.setState({ foods: [havermout] });
    await open('/voeding/toevoegen');
    await fireEvent.press(screen.getByLabelText('Havermout toevoegen'));
    expect(screen.getByLabelText('Gewicht in gram').props.value).toBe('60');
    await fireEvent.press(screen.getByText('Weeg met keukenweegschaal'));
    expect(screen.getByText('250 g')).toBeTruthy();
    await fireEvent.press(screen.getByText('Gebruik dit gewicht'));
    expect(screen.getByLabelText('Gewicht in gram').props.value).toBe('250');
    await fireEvent.press(screen.getByText('Toevoegen aan vandaag'));
    expect(useNutrition.getState().entries[0]).toMatchObject({ grams: 250, kcal: 925 });
  });

  it('Tarra onthoudt de huidige waarde als nul', async () => {
    let push: (g: number, s: boolean) => void = () => undefined;
    setKitchenScale({
      scan: (cb) => {
        cb({ id: 'k1', name: 'KN2432LB' });
        return () => undefined;
      },
      watch: (_id, onWeight) => {
        push = onWeight;
        onWeight(120, true);
        return () => undefined;
      },
    });
    useNutrition.setState({ foods: [havermout] });
    await open('/voeding/toevoegen');
    await fireEvent.press(screen.getByLabelText('Havermout toevoegen'));
    await fireEvent.press(screen.getByText('Weeg met keukenweegschaal'));
    await fireEvent.press(screen.getByText('Tarra'));
    expect(screen.getByText('0 g')).toBeTruthy();
    await act(() => push(195, true));
    expect(screen.getByText('75 g')).toBeTruthy();
    await fireEvent.press(screen.getByText('Gebruik dit gewicht'));
    expect(screen.getByLabelText('Gewicht in gram').props.value).toBe('75');
  });

  it('zonder weegschaal meldt het na 15 s "Geen keukenweegschaal gevonden" en blijft handmatig mogelijk', async () => {
    setKitchenScale(fakeScale(0, false, false));
    useNutrition.setState({ foods: [havermout] });
    await open('/voeding/toevoegen');
    await fireEvent.press(screen.getByLabelText('Havermout toevoegen'));
    await fireEvent.press(screen.getByText('Weeg met keukenweegschaal'));
    expect(screen.queryByText('Geen keukenweegschaal gevonden')).toBeNull();
    await tick(14999);
    expect(screen.queryByText('Geen keukenweegschaal gevonden')).toBeNull();
    await tick(1);
    expect(screen.getByText('Geen keukenweegschaal gevonden')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Gewicht in gram'), '45');
    await fireEvent.press(screen.getByText('Toevoegen aan vandaag'));
    expect(useNutrition.getState().entries[0].grams).toBe(45);
  });

  it('de standaardweegschaal vindt nooit iets', async () => {
    useNutrition.setState({ foods: [havermout] });
    await open('/voeding/toevoegen');
    await fireEvent.press(screen.getByLabelText('Havermout toevoegen'));
    await fireEvent.press(screen.getByText('Weeg met keukenweegschaal'));
    await tick(15000);
    expect(screen.getByText('Geen keukenweegschaal gevonden')).toBeTruthy();
  });
});

describe('Gerecht', () => {
  it('een nieuw gerecht samenstellen en opslaan', async () => {
    useNutrition.setState({ foods: [kwark, havermout] });
    await open('/voeding/gerecht/nieuw');
    expect(screen.getByText('Nog geen ingrediënten')).toBeTruthy();
    expect(screen.getByText('Opslaan')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Naam van het gerecht'), 'Ontbijt');
    await fireEvent.press(screen.getByText('Ingrediënt toevoegen'));
    await fireEvent.press(screen.getByLabelText('Kwark mager toevoegen'));
    expect(screen.getByText('148')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Kwark mager, 250 g aanpassen'));
    await fireEvent.changeText(screen.getByLabelText('Gewicht in gram'), '200');
    expect(screen.getByText('kcal per portie')).toBeTruthy();
    expect(screen.getByText('118')).toBeTruthy();
    await fireEvent.press(screen.getByText('Favoriet'));
    await fireEvent.press(screen.getByText('Opslaan'));
    const dish = useNutrition.getState().dishes[0];
    expect(dish).toMatchObject({ name: 'Ontbijt', favorite: true });
    expect(dish.ingredients).toEqual([{ food: expect.objectContaining({ id: 'kwark' }), grams: 200 }]);
  });

  it('een bestaand gerecht toont de totalen en ingrediënten uit het ontwerp', async () => {
    useNutrition.setState({ dishes: [bowl] });
    await open('/voeding/gerecht/bowl');
    expect(screen.getByText('296')).toBeTruthy();
    expect(screen.getByLabelText('Eiwit 31,2 gram, 43 procent van de calorieën')).toBeTruthy();
    expect(screen.getByLabelText('Koolhydraten 33,0 gram, 46 procent van de calorieën')).toBeTruthy();
    expect(screen.getByLabelText('Vet 3,6 gram, 11 procent van de calorieën')).toBeTruthy();
    expect(screen.getByText('Niet bekend: suikers, verzadigd vet, vezels, zout')).toBeTruthy();
    expect(screen.getByText('Kwark mager')).toBeTruthy();
    expect(screen.getByText('148 kcal · E 26 g · K 9 g · V 1 g')).toBeTruthy();
    expect(screen.getByText('148 kcal · E 5 g · K 24 g · V 3 g')).toBeTruthy();
    expect(screen.getByText('Aan')).toBeTruthy();
  });

  it('een gerecht met uitgebreide waarden toont suikers, verzadigd vet, vezels en zout', async () => {
    const kwarkPlus: Food = { ...kwark, sugar100: 3.6, satFat100: 0.2, fiber100: 0, salt100: 0.12 };
    const havermoutPlus: Food = { ...havermout, sugar100: 1, satFat100: 1.3, fiber100: 10 };
    useNutrition.setState({
      dishes: [{ ...bowl, ingredients: [{ food: kwarkPlus, grams: 250 }, { food: havermoutPlus, grams: 40 }] }],
    });
    await open('/voeding/gerecht/bowl');
    expect(screen.getByLabelText('Waarvan suikers 9,4 gram')).toBeTruthy();
    expect(screen.getByLabelText('Waarvan verzadigd 1,0 gram')).toBeTruthy();
    expect(screen.getByLabelText('Vezels 4,0 gram')).toBeTruthy();
    // De havermout kent hier geen zout, dus het totaal is een ondergrens.
    expect(screen.getByLabelText('Zout minstens 0,3 gram')).toBeTruthy();
    expect(screen.getByText('minstens 0,3 g')).toBeTruthy();
    expect(screen.queryByText(/Niet bekend/)).toBeNull();
    noNaN();
  });

  it('Opslaan kan niet zonder naam of ingrediënten', async () => {
    await open('/voeding/gerecht/nieuw');
    await fireEvent.press(screen.getByText('Opslaan'));
    expect(useNutrition.getState().dishes).toHaveLength(0);
  });
});

describe('gevonden bugs', () => {
  /** Twee tikken vlak na elkaar: de tweede valt nog op de knop, omdat het scherm pas daarna wegschuift. */
  const pressTwice = async (text: string) => {
    const button = screen.getByText(text);
    await act(async () => {
      fireEvent.press(button);
      fireEvent.press(button);
    });
  };

  it('twee keer snel tikken op "Toevoegen aan vandaag" logt één keer', async () => {
    useNutrition.setState({ foods: [kwark] });
    await open('/voeding/toevoegen');
    await fireEvent.press(screen.getByLabelText('Kwark mager toevoegen'));
    await pressTwice('Toevoegen aan vandaag');
    expect(useNutrition.getState().entries).toHaveLength(1);
  });

  it('twee keer snel tikken in de handmatige invoer bewaart één product en één maaltijd', async () => {
    await open('/voeding/toevoegen');
    await fireEvent.press(screen.getByText('Handmatig invoeren'));
    await fireEvent.changeText(screen.getByLabelText('Naam'), 'Pindakaas');
    await fireEvent.changeText(screen.getByLabelText('Kcal per 100 g'), '600');
    await pressTwice('Toevoegen aan vandaag');
    expect(useNutrition.getState().foods).toHaveLength(1);
    expect(useNutrition.getState().entries).toHaveLength(1);
  });

  it('twee keer snel tikken op Opslaan maakt één gerecht', async () => {
    useNutrition.setState({ foods: [kwark] });
    await open('/voeding/gerecht/nieuw');
    await fireEvent.changeText(screen.getByLabelText('Naam van het gerecht'), 'Ontbijt');
    await fireEvent.press(screen.getByText('Ingrediënt toevoegen'));
    await fireEvent.press(screen.getByLabelText('Kwark mager toevoegen'));
    await pressTwice('Opslaan');
    expect(useNutrition.getState().dishes).toHaveLength(1);
  });

  it('de foutmelding van de handmatige invoer verdwijnt zodra je iets aanpast', async () => {
    await open('/voeding/toevoegen');
    await fireEvent.press(screen.getByText('Handmatig invoeren'));
    await fireEvent.press(screen.getByText('Toevoegen aan vandaag'));
    expect(screen.getByText('Vul een naam in')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Naam'), 'Water');
    expect(screen.queryByText('Vul een naam in')).toBeNull();
  });

  it('een gekozen gerecht dat daarna is aangepast wordt met de nieuwe waarden gelogd', async () => {
    useNutrition.setState({ dishes: [bowl] });
    await open('/voeding/toevoegen');
    await fireEvent.press(screen.getByText('Eigen gerechten'));
    await fireEvent.press(screen.getByLabelText('Kwark met muesli toevoegen'));
    await act(async () => useNutrition.getState().saveDish({ ...bowl, ingredients: [{ food: kwark, grams: 100 }] }));
    expect(screen.getByText('1 portie, 100 g, 59 kcal, 10 g eiwit')).toBeTruthy();
    await fireEvent.press(screen.getByText('Toevoegen aan vandaag'));
    expect(useNutrition.getState().entries[0]).toMatchObject({ grams: 100, kcal: 59 });
  });

  it('tijdens het wachten op een nieuwe zoekopdracht staat er "Zoeken...", niet "Geen producten gevonden"', async () => {
    fetchMock.mockReturnValue(reply({ hits: [] }));
    await open('/voeding/toevoegen');
    await fireEvent.changeText(screen.getByLabelText('Zoek product of gerecht'), 'kwark');
    expect(screen.getByText('Zoeken...')).toBeTruthy();
    expect(screen.queryByText('Geen producten gevonden')).toBeNull();
    await tick(400);
    expect(await screen.findByText('Geen producten gevonden')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Zoek product of gerecht'), 'kwarkje');
    expect(screen.queryByText('Geen producten gevonden')).toBeNull();
    expect(screen.getByText('Zoeken...')).toBeTruthy();
  });

  it('een portie met een decimaal staat ook zo in de lijst en in het logboek', async () => {
    useNutrition.setState({ foods: [{ ...kwark, portionG: 82.5 }] });
    await open('/voeding/toevoegen');
    expect(screen.getByText('Kwark mager, 82,5 g')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Kwark mager toevoegen'));
    await fireEvent.press(screen.getByText('Toevoegen aan vandaag'));
    await fireEvent.press(screen.getByText('Kwark mager'));
    expect(screen.getByText('82,5 g')).toBeTruthy();
    expect(screen.getByLabelText('Eiwit 8,6 gram, 71 procent van de calorieën')).toBeTruthy();
  });
});

describe('uitgebreide voedingswaarden', () => {
  it('een portie in het logboek toont de extra waarden van het product', async () => {
    useNutrition.setState({ foods: [{ ...kwark, sugar100: 3.6, satFat100: 0.2 }] });
    await open('/voeding/toevoegen');
    await fireEvent.press(screen.getByLabelText('Kwark mager toevoegen'));
    await fireEvent.press(screen.getByText('Toevoegen aan vandaag'));
    expect(useNutrition.getState().entries[0]).toMatchObject({ sugar: 9, satFat: 0.5 });
    await fireEvent.press(screen.getByText('Kwark mager'));
    expect(screen.getByLabelText('Waarvan suikers 9,0 gram')).toBeTruthy();
    expect(screen.getByLabelText('Waarvan verzadigd 0,5 gram')).toBeTruthy();
    expect(screen.getByText('Niet bekend: vezels, zout')).toBeTruthy();
  });

  it('handmatig invoeren bewaart alleen de extra waarden die zijn ingevuld', async () => {
    await open('/voeding/toevoegen');
    await fireEvent.press(screen.getByText('Handmatig invoeren'));
    expect(screen.queryByLabelText('Vezels per 100 g')).toBeNull();
    await fireEvent.press(screen.getByText('Meer voedingswaarden'));
    await fireEvent.changeText(screen.getByLabelText('Naam'), 'Pindakaas');
    await fireEvent.changeText(screen.getByLabelText('Kcal per 100 g'), '600');
    await fireEvent.changeText(screen.getByLabelText('Waarvan suikers per 100 g'), '4,5');
    await fireEvent.changeText(screen.getByLabelText('Zout per 100 g'), '0');
    await fireEvent.changeText(screen.getByLabelText('Gewicht in gram'), '20');
    await fireEvent.press(screen.getByText('Toevoegen aan vandaag'));
    const food = useNutrition.getState().foods[0];
    expect(food).toMatchObject({ name: 'Pindakaas', sugar100: 4.5, salt100: 0 });
    expect(food).not.toHaveProperty('satFat100');
    expect(food).not.toHaveProperty('fiber100');
    expect(useNutrition.getState().entries[0]).toMatchObject({ sugar: 0.9, salt: 0 });
    expect(useNutrition.getState().entries[0]).not.toHaveProperty('fiber');
  });

  it('een extra waarde die geen getal is geeft een melding en bewaart niets', async () => {
    await open('/voeding/toevoegen');
    await fireEvent.press(screen.getByText('Handmatig invoeren'));
    await fireEvent.press(screen.getByText('Meer voedingswaarden'));
    await fireEvent.changeText(screen.getByLabelText('Naam'), 'Pindakaas');
    await fireEvent.changeText(screen.getByLabelText('Kcal per 100 g'), '600');
    await fireEvent.changeText(screen.getByLabelText('Vezels per 100 g'), 'veel');
    await fireEvent.press(screen.getByText('Toevoegen aan vandaag'));
    expect(screen.getByText('Vul suikers, verzadigd vet, vezels en zout in als getal per 100 g, of laat ze leeg')).toBeTruthy();
    expect(useNutrition.getState().foods).toHaveLength(0);
    expect(useNutrition.getState().entries).toHaveLength(0);
  });
});
