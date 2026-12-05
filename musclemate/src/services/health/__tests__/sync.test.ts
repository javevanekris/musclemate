import type { SleepNight, WeightEntry } from '@/domain/types';

import { health as fallback } from '..';
import type { HealthService } from '../types';
import { SYNC_DAYS, minuteKey, nightsToImport, readHealth, weightDaysFor, weightsToImport } from '../sync';

const night = (date: string, minutes: number, source: SleepNight['source'] = 'health'): SleepNight => ({
  date,
  bedAt: `${date}T00:00:00.000Z`,
  wakeAt: `${date}T07:00:00.000Z`,
  minutes,
  source,
});

const weight = (id: string, at: string, weightKg: number, source: WeightEntry['source'] = 'health'): WeightEntry => ({
  id,
  at,
  weightKg,
  source,
});

describe('nightsToImport', () => {
  it('neemt nieuwe nachten over en werkt Health-nachten bij', () => {
    const existing = [night('2026-12-01', 400), night('2026-12-02', 410)];
    const incoming = [night('2026-12-01', 400), night('2026-12-02', 420), night('2026-12-03', 430)];
    expect(nightsToImport(existing, incoming)).toEqual([night('2026-12-02', 420), night('2026-12-03', 430)]);
  });

  it('overschrijft nooit een handmatige nacht op dezelfde datum', () => {
    const existing = [night('2026-12-03', 300, 'handmatig')];
    expect(nightsToImport(existing, [night('2026-12-03', 430)])).toEqual([]);
  });
});

describe('weightsToImport', () => {
  const base = '2026-12-03T06:05';

  it('neemt nieuwe gewichten over, maar niet twee keer hetzelfde', () => {
    const existing = [weight('health-a', `${base}:10.000Z`, 82)];
    const incoming = [weight('health-a', `${base}:10.000Z`, 82), weight('health-b', '2026-12-04T06:00:00.000Z', 81.8)];
    expect(weightsToImport(existing, incoming)).toEqual([incoming[1]]);
  });

  it('slaat een gewicht over in dezelfde minuut als een eigen meting of handmatige invoer', () => {
    const existing = [
      weight('1', `${base}:10.000Z`, 82.4, 'weegschaal'),
      weight('2', '2026-12-04T06:00:30.000Z', 81.9, 'handmatig'),
    ];
    const incoming = [
      weight('health-a', `${base}:50.000Z`, 82.4),
      weight('health-b', '2026-12-04T06:00:00.000Z', 81.9),
      weight('health-c', '2026-12-04T06:01:00.000Z', 81.8),
    ];
    expect(weightsToImport(existing, incoming).map((w) => w.id)).toEqual(['health-c']);
  });

  it('neemt een verwijderde meting niet opnieuw over, op id of op minuut', () => {
    const incoming = [
      weight('health-a', `${base}:10.000Z`, 82.4),
      weight('health-b', '2026-12-04T06:00:00.000Z', 81.9),
      weight('health-c', '2026-12-05T06:00:00.000Z', 81.5),
    ];
    const removed = ['health-a', minuteKey('2026-12-04T06:00:30.000Z')];
    expect(weightsToImport([], incoming, removed).map((w) => w.id)).toEqual(['health-c']);
  });

  it('van twee bronnen in dezelfde minuut komt er één binnen', () => {
    const incoming = [weight('health-a', `${base}:10.000Z`, 82.4), weight('health-b', `${base}:20.000Z`, 82.4)];
    expect(weightsToImport([], incoming).map((w) => w.id)).toEqual(['health-a']);
  });
});

describe('readHealth', () => {
  const NOW = new Date(2026, 11, 4, 9, 30);

  it('vraagt 28 dagen slaap en gewicht op, plus stappen en energie van vandaag', async () => {
    const calls: unknown[][] = [];
    const service: HealthService = {
      ...fallback,
      sleep: (from, to) => (calls.push(['sleep', from, to]), Promise.resolve([night('2026-12-04', 430)])),
      weights: (from, to) => (calls.push(['weights', from, to]), Promise.resolve([])),
      steps: (d) => (calls.push(['steps', d]), Promise.resolve(4210)),
      activeKcal: (d) => (calls.push(['kcal', d]), Promise.resolve(312)),
    };
    expect(SYNC_DAYS).toBe(28);
    expect(await readHealth(service, NOW)).toEqual({
      nights: [night('2026-12-04', 430)],
      weights: [],
      steps: 4210,
      activeKcal: 312,
    });
    const from = new Date(2026, 10, 6);
    expect(calls).toEqual([
      ['sleep', from, NOW],
      ['weights', from, NOW],
      ['steps', NOW],
      ['kcal', NOW],
    ]);
  });

  it('een fout bij één soort gegevens laat de rest staan', async () => {
    const service: HealthService = {
      ...fallback,
      sleep: () => Promise.reject(new Error('kapot')),
      steps: () => Promise.reject(new Error('kapot')),
      weights: () => Promise.resolve([weight('health-a', '2026-12-04T06:00:00.000Z', 82)]),
      activeKcal: () => Promise.resolve(120),
    };
    expect(await readHealth(service, NOW)).toEqual({
      nights: [],
      weights: [weight('health-a', '2026-12-04T06:00:00.000Z', 82)],
      steps: null,
      activeKcal: 120,
    });
  });
});

describe('readHealth met een langere gewichtsgeschiedenis', () => {
  const NOW = new Date(2026, 11, 4, 9, 30);

  it('haalt gewichten weightDays terug op, slaap blijft op SYNC_DAYS', async () => {
    const calls: unknown[][] = [];
    const service: HealthService = {
      ...fallback,
      sleep: (from, to) => (calls.push(['sleep', from, to]), Promise.resolve([])),
      weights: (from, to) => (calls.push(['weights', from, to]), Promise.resolve([])),
    };
    await readHealth(service, NOW, 3650);
    expect(calls).toEqual([
      ['sleep', new Date(2026, 10, 6), NOW],
      ['weights', new Date(2016, 11, 6), NOW],
    ]);
  });

  it('een kortere weightDays dan SYNC_DAYS telt niet', async () => {
    const calls: unknown[][] = [];
    const service: HealthService = { ...fallback, weights: (from, to) => (calls.push([from, to]), Promise.resolve([])) };
    await readHealth(service, NOW, 7);
    expect(calls).toEqual([[new Date(2026, 10, 6), NOW]]);
  });
});

describe('weightDaysFor', () => {
  it('haalt de lange geschiedenis op zolang er nog geen gewicht uit Health is', () => {
    expect(weightDaysFor([], 3650)).toBe(3650);
    expect(weightDaysFor([weight('w1', '2026-12-01T07:00:00.000Z', 82, 'weegschaal')], 3650)).toBe(3650);
  });

  it('daarna alleen de gewone periode', () => {
    expect(weightDaysFor([weight('h1', '2026-12-01T07:00:00.000Z', 82)], 3650)).toBe(SYNC_DAYS);
  });

  it('nooit korter dan de gewone periode', () => {
    expect(weightDaysFor([], 7)).toBe(SYNC_DAYS);
  });
});
