import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import {
  clearAllData, defaultSettings, memoryStorage, rehydrateAll, setStorage, useSettings,
  type KeyValueStorage,
} from '@/data';
import { useStorageFailure } from '@/features/start/Gate';

jest.setTimeout(30000);

const open = (url: string) => renderRouter('./app', { initialUrl: url });

/** Opslag waarvan lezen pas antwoordt na release(): zo staat het herstellen precies zo lang open als de test wil. */
function held(inner: KeyValueStorage) {
  let release!: () => void;
  const open = new Promise<void>((resolve) => {
    release = resolve;
  });
  const storage: KeyValueStorage = {
    getItem: async (k) => {
      await open;
      return inner.getItem(k);
    },
    setItem: (k, v) => inner.setItem(k, v),
    removeItem: (k) => inner.removeItem(k),
    getAllKeys: () => inner.getAllKeys(),
  };
  return { storage, release };
}

beforeEach(() => {
  setStorage(memoryStorage());
  clearAllData();
  useStorageFailure.setState({ failed: false });
});

describe('poort: onboarding', () => {
  it('stuurt elke route buiten start/* naar start/doel zolang onboarded onwaar is', async () => {
    await open('/');
    expect(screen).toHavePathname('/start/doel');
    expect(screen.getByText('Wat wil je bereiken?')).toBeTruthy();
  });

  it.each(['/training', '/voeding', '/slaap', '/gewicht', '/progressie', '/instellingen', '/training/sessie'])(
    '%s gaat naar start/doel',
    async (url) => {
      await open(url);
      expect(screen).toHavePathname('/start/doel');
    },
  );

  it.each(['/start/doel', '/start/health', '/start/weegschaal'])('%s blijft bereikbaar', async (url) => {
    await open(url);
    expect(screen).toHavePathname(url);
  });

  it('laat alles door als onboarded waar is, ook start/* (geen herstart van de flow)', async () => {
    useSettings.getState().update({ onboarded: true });
    await open('/');
    expect(screen).toHavePathname('/');
    await act(() => {
      require('expo-router').router.push('/start/health');
    });
    expect(screen).toHavePathname('/start/health');
    await act(async () => undefined);
    expect(screen).toHavePathname('/start/health');
  });
});

describe('poort: hydratie', () => {
  it('wacht met renderen en redirecten tot de stores hersteld zijn', async () => {
    const inner = memoryStorage();
    setStorage(inner);
    useSettings.getState().update({ onboarded: true });
    expect(inner.getItem('hs.settings')).toContain('"onboarded":true');

    // Een nieuwe start: trage opslag, de stores beginnen weer op hun standaardwaarden (onboarded onwaar).
    const { storage, release } = held(inner);
    setStorage(storage);
    const hydrating = rehydrateAll();
    useSettings.setState({ settings: defaultSettings });

    await open('/');
    // Tijdens het herstellen: alleen de donkere achtergrond, geen scherm en geen redirect.
    expect(screen.queryByText('Wat wil je bereiken?')).toBeNull();
    expect(screen.queryByText('Vandaag')).toBeNull();
    expect(inner.getItem('hs.settings')).toContain('"onboarded":true');

    await act(async () => {
      release();
      await hydrating;
    });
    // Na het herstellen is onboarded waar: Vandaag, niet start/doel.
    expect(useSettings.getState().settings.onboarded).toBe(true);
    expect(screen).toHavePathname('/');
    expect(screen.getAllByText('Vandaag').length).toBeGreaterThan(0);
  });

  it('stuurt een nieuwe gebruiker na het herstellen wel naar start/doel', async () => {
    const { storage, release } = held(memoryStorage());
    setStorage(storage);
    const hydrating = rehydrateAll();
    await open('/');
    expect(screen.queryByText('Wat wil je bereiken?')).toBeNull();
    await act(async () => {
      release();
      await hydrating;
    });
    expect(screen).toHavePathname('/start/doel');
  });
});

describe('poort: opslagfouten', () => {
  const failingWrites = (): KeyValueStorage => {
    const inner = memoryStorage();
    return {
      getItem: (k) => inner.getItem(k),
      setItem: async () => {
        throw new Error('schijf vol');
      },
      removeItem: (k) => inner.removeItem(k),
      getAllKeys: () => inner.getAllKeys(),
    };
  };

  it('toont een sluitbare Nederlandse melding na een schrijffout', async () => {
    useSettings.getState().update({ onboarded: true });
    await open('/');
    expect(screen.queryByText(/Opslaan is mislukt/)).toBeNull();
    setStorage(failingWrites());
    await act(async () => {
      useSettings.getState().update({ goalKcal: 2100 });
    });
    expect(
      screen.getByText('Opslaan is mislukt. Je laatste wijzigingen staan mogelijk niet op je iPhone.'),
    ).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Melding sluiten'));
    expect(screen.queryByText(/Opslaan is mislukt/)).toBeNull();
  });

  it('de melding komt terug bij een volgende fout', async () => {
    useSettings.getState().update({ onboarded: true });
    await open('/');
    setStorage(failingWrites());
    await act(async () => {
      useSettings.getState().update({ goalKcal: 2100 });
    });
    await fireEvent.press(screen.getByLabelText('Melding sluiten'));
    await act(async () => {
      useSettings.getState().update({ goalKcal: 2200 });
    });
    expect(screen.getByText(/Opslaan is mislukt/)).toBeTruthy();
  });
});
