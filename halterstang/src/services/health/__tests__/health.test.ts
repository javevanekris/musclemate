import { health, setHealth } from '..';
import type { HealthService } from '..';

afterEach(() => setHealth(null));

describe('terugval', () => {
  it('is niet beschikbaar en geeft "unavailable" bij toegang vragen', async () => {
    expect(await health.available()).toBe(false);
    expect(await health.requestAccess()).toBe('unavailable');
  });

  it('leest niets en schrijven slaagt zonder iets te doen', async () => {
    const day = new Date(2026, 11, 3);
    expect(await health.steps(day)).toBeNull();
    expect(await health.activeKcal(day)).toBeNull();
    expect(await health.sleep(day, day)).toEqual([]);
    expect(await health.weights(day, day)).toEqual([]);
    await expect(
      health.saveWorkout({ id: 'w', routineId: null, name: 'x', startedAt: '', finishedAt: null, sets: [] }),
    ).resolves.toBeUndefined();
    await expect(
      health.saveWeight({ id: 'w', at: '', weightKg: 80, source: 'handmatig' }),
    ).resolves.toBeUndefined();
  });
});

describe('setHealth', () => {
  it('vervangt de dienst en null zet de terugval terug', async () => {
    const fake: HealthService = { ...health, available: () => Promise.resolve(true), requestAccess: () => Promise.resolve('granted') };
    setHealth(fake);
    expect(await health.available()).toBe(true);
    expect(await health.requestAccess()).toBe('granted');
    setHealth(null);
    expect(await health.requestAccess()).toBe('unavailable');
  });
});
