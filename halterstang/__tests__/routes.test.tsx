import { renderRouter, screen } from 'expo-router/testing-library';

// Elke route uit de routetabel in ARCHITECTURE.md moet in jest renderen.
const routes: [url: string, title: string][] = [
  ['/', 'Vandaag'],
  ['/training', 'Training'],
  ['/voeding', 'Voeding'],
  ['/slaap', 'Slaap'],
  ['/gewicht', 'Gewicht'],
  ['/progressie', 'Progressie'],
  ['/training/schema/push-a', 'Schema bewerken'],
  ['/training/oefeningen', 'Oefening kiezen'],
  ['/training/sessie', 'Set loggen'],
  ['/training/rust', 'Rust'],
  ['/training/klaar', 'Training klaar'],
  ['/training/oefening/bankdrukken', 'Oefening'],
  ['/training/historie', 'Geschiedenis'],
  ['/training/records', 'Records'],
  ['/training/schijven', 'Schijven rekenen'],
  ['/voeding/toevoegen', 'Eten toevoegen'],
  ['/voeding/scan', 'Barcode scannen'],
  ['/voeding/gerecht/kwark', 'Gerecht'],
  ['/voeding/week', 'Voeding per week'],
  ['/slaap/trend', 'Slaap per week'],
  ['/gewicht/wegen', 'Wegen'],
  ['/gewicht/lichaam', 'Lichaamssamenstelling'],
  ['/progressie/gewicht', 'Gewichtsverloop'],
  ['/start/doel', 'Doel kiezen'],
  ['/start/health', 'Apple Health koppelen'],
  ['/start/weegschaal', 'Weegschaal koppelen'],
  ['/instellingen', 'Instellingen'],
];

describe('routes', () => {
  it.each(routes)('%s toont "%s"', async (url, title) => {
    await renderRouter('./app', { initialUrl: url });
    expect(screen).toHavePathname(url);
    expect(screen.getAllByText(title).length).toBeGreaterThan(0);
    expect(screen.getByText('Nog niet gebouwd')).toBeTruthy();
  });

  it('/dev/ui toont elke bouwsteen', async () => {
    await renderRouter('./app', { initialUrl: '/dev/ui' });
    expect(screen.getByText('Bouwstenen')).toBeTruthy();
    expect(screen.getByText('Nog geen metingen')).toBeTruthy();
    expect(screen.getAllByTestId('plate')).toHaveLength(2 + 6);
    expect(JSON.stringify(screen.toJSON())).not.toContain('NaN');
  });
});
