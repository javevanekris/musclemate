import { averageMinutes, sleepMinutes } from '../sleep';

const night = (minutes: number) => ({ date: '2026-12-03', bedAt: '', wakeAt: '', minutes, source: 'handmatig' as const });

describe('sleep', () => {
  it('sleepMinutes', () => {
    expect(sleepMinutes('2026-12-02T22:38:00.000Z', '2026-12-03T05:50:00.000Z')).toBe(432);
  });
  it('averageMinutes', () => {
    expect(averageMinutes([])).toBe(0);
    expect(averageMinutes([night(420), night(480)])).toBe(450);
  });
});
