import { router } from 'expo-router';
import { act, renderRouter, screen } from 'expo-router/testing-library';

import { clearAllData, memoryStorage, setStorage, useSettings } from '@/data';

beforeEach(() => {
  setStorage(memoryStorage());
  clearAllData();
  // Zonder onboarding stuurt de poort elke route naar start/doel; dit bestand test de routes zelf.
  useSettings.getState().update({ onboarded: true });
});

// Gebouwde schermen tonen geen "Nog niet gebouwd" meer; hun eigen tests staan in src/features.
const built = new Set([
  '/',
  '/start/doel',
  '/start/health',
  '/start/weegschaal',
  '/instellingen',
  '/diagnose',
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
  '/voeding',
  '/voeding/week',
  '/voeding/planning',
  '/voeding/doelen',
  '/voeding/supplementen',
  '/voeding/toevoegen',
  '/voeding/scan',
  '/voeding/gerecht/nieuw',
  '/slaap',
  '/slaap/trend',
  '/gewicht',
  '/gewicht/wegen',
  '/gewicht/lichaam',
  '/progressie',
  '/progressie/gewicht',
]);

// Elke route uit de routetabel in ARCHITECTURE.md moet in jest renderen.
const routes: [url: string, title: string][] = [
  ['/', 'Vandaag'],
  ['/training', 'Training'],
  ['/voeding', 'Voeding'],
  ['/slaap', 'Nog geen slaap'],
  ['/gewicht', 'Nog geen gewicht'],
  ['/progressie', 'Nog geen voortgang'],
  ['/training/schema/push-a', 'Oefening toevoegen'],
  ['/training/oefeningen', 'Oefening kiezen'],
  ['/training/sessie', 'Geen training bezig'],
  ['/training/rust', 'Geen training bezig'],
  ['/training/klaar', 'Training klaar'],
  ['/training/oefening/bankdrukken', 'Bankdrukken'],
  ['/training/historie', 'Geschiedenis'],
  ['/training/records', 'Records'],
  ['/training/schijven', 'Schijven rekenen'],
  ['/voeding/toevoegen', 'Eten toevoegen'],
  ['/voeding/scan', 'Barcode scannen'],
  ['/voeding/gerecht/nieuw', 'Opslaan'],
  ['/voeding/week', 'Nog geen volledige dagen'],
  ['/voeding/planning', 'Weekplanning'],
  ['/voeding/doelen', 'Doelen'],
  ['/voeding/supplementen', 'Supplementen'],
  ['/slaap/trend', 'Nog geen nachten'],
  ['/gewicht/wegen', 'Wegen'],
  ['/gewicht/lichaam', 'Nog geen meting'],
  ['/progressie/gewicht', 'Nog geen gewicht'],
  ['/start/doel', 'Wat wil je bereiken?'],
  ['/start/health', 'Koppel Apple Health'],
  ['/start/weegschaal', 'Koppel je weegschaal'],
  ['/instellingen', 'Instellingen'],
  ['/diagnose', 'Diagnose'],
];

// Schermen binnen (tabs): de menubalk blijft staan en de tab van het onderdeel is actief.
const tabScreens: [url: string, tab: string][] = [
  ['/', 'index'],
  ['/training', 'training'],
  ['/training/historie', 'training'],
  ['/training/records', 'training'],
  ['/voeding', 'voeding'],
  ['/voeding/week', 'voeding'],
  ['/voeding/planning', 'voeding'],
  ['/slaap', 'slaap'],
  ['/slaap/trend', 'slaap'],
  ['/gewicht', 'gewicht'],
  ['/progressie', 'progressie'],
  ['/progressie/gewicht', 'progressie'],
];

// Focusschermen staan buiten (tabs), dus zonder menubalk.
const focusScreens = [
  '/training/schema/push-a',
  '/training/oefeningen',
  '/training/sessie',
  '/training/rust',
  '/training/klaar',
  '/training/oefening/bankdrukken',
  '/training/schijven',
  '/voeding/doelen',
  '/voeding/supplementen',
  '/voeding/toevoegen',
  '/voeding/scan',
  '/voeding/gerecht/nieuw',
  '/gewicht/wegen',
  '/gewicht/lichaam',
  '/start/doel',
  '/start/health',
  '/start/weegschaal',
  '/instellingen',
  '/diagnose',
];

describe('routes', () => {
  it.each(routes)('%s toont "%s"', async (url, title) => {
    await renderRouter('./app', { initialUrl: url });
    expect(screen).toHavePathname(url);
    expect(screen.getAllByText(title).length).toBeGreaterThan(0);
    if (built.has(url)) expect(screen.queryByText('Nog niet gebouwd')).toBeNull();
    else expect(screen.getByText('Nog niet gebouwd')).toBeTruthy();
  });

  it.each(tabScreens)('%s toont de menubalk met tab %s actief', async (url, tab) => {
    await renderRouter('./app', { initialUrl: url });
    expect(screen).toHavePathname(url);
    expect(screen.getByTestId(`tab-${tab}`)).toBeSelected();
    const others = screen.getAllByTestId(/^tab-/).filter((t) => t.props.testID !== `tab-${tab}`);
    expect(others).toHaveLength(6);
    for (const other of others) expect(other).not.toBeSelected();
  });

  it.each([
    ['/training/historie', '/training'],
    ['/voeding/week', '/voeding'],
    ['/voeding/planning', '/voeding'],
    ['/slaap/trend', '/slaap'],
    ['/progressie/gewicht', '/progressie'],
  ])('terug vanaf %s gaat naar %s, ook na openen via een link', async (url, parent) => {
    await renderRouter('./app', { initialUrl: url });
    await act(() => router.back());
    expect(screen).toHavePathname(parent);
  });

  it.each(focusScreens)('%s staat buiten de menubalk', async (url) => {
    await renderRouter('./app', { initialUrl: url });
    expect(screen).toHavePathname(url);
    expect(screen.queryAllByTestId(/^tab-/)).toHaveLength(0);
  });

  // Het vangnet voor een pagina die op een onbekend pad start (zoals een artifact in een frame): altijd naar Vandaag.
  it.each(['/bestaat-niet', '/nested/deep/path/index.html', '/training/bestaat-niet'])(
    'onbekend pad %s gaat naar Vandaag',
    async (url) => {
      await renderRouter('./app', { initialUrl: url });
      expect(screen).toHavePathname('/');
      expect(screen.getByTestId('tab-index')).toBeSelected();
      expect(screen.getByText('Vandaag')).toBeTruthy();
    },
  );

  it('/dev/ui toont elke bouwsteen', async () => {
    await renderRouter('./app', { initialUrl: '/dev/ui' });
    expect(screen.getByText('Bouwstenen')).toBeTruthy();
    expect(screen.getByText('Nog geen metingen')).toBeTruthy();
    expect(screen.getAllByTestId('plate')).toHaveLength(2 + 6);
    expect(JSON.stringify(screen.toJSON())).not.toContain('NaN');
  });
});
