import { HC_STAGE, sleepSamplesFromSessions, stageValue } from '../connectMapping';
import { SLEEP, nightsFromSleep } from '../mapping';

const at = (day: number, h: number, m = 0) => new Date(2026, 11, day, h, m);
const iso = (day: number, h: number, m = 0) => at(day, h, m).toISOString();

describe('stageValue', () => {
  it('vertaalt de slaapfases van Health Connect naar HealthKit-waarden', () => {
    expect(stageValue(HC_STAGE.light)).toBe(SLEEP.asleepCore);
    expect(stageValue(HC_STAGE.deep)).toBe(SLEEP.asleepDeep);
    expect(stageValue(HC_STAGE.rem)).toBe(SLEEP.asleepREM);
    expect(stageValue(HC_STAGE.sleeping)).toBe(SLEEP.asleepUnspecified);
    expect(stageValue(HC_STAGE.awake)).toBe(SLEEP.awake);
  });

  it('uit bed en onbekend tellen niet mee', () => {
    expect(stageValue(HC_STAGE.outOfBed)).toBeNull();
    expect(stageValue(HC_STAGE.unknown)).toBeNull();
  });
});

describe('sleepSamplesFromSessions', () => {
  it('Galaxy Watch: sessie geeft de tijden, de fases (zonder wakker) de minuten', () => {
    const samples = sleepSamplesFromSessions([
      {
        startTime: iso(2, 23, 0),
        endTime: iso(3, 7, 0),
        stages: [
          { startTime: iso(2, 23, 20), endTime: iso(3, 2, 0), stage: HC_STAGE.light },
          { startTime: iso(3, 2, 0), endTime: iso(3, 2, 10), stage: HC_STAGE.awake },
          { startTime: iso(3, 2, 10), endTime: iso(3, 3, 0), stage: HC_STAGE.deep },
          { startTime: iso(3, 3, 0), endTime: iso(3, 6, 40), stage: HC_STAGE.rem },
        ],
      },
    ]);
    expect(nightsFromSleep(samples)).toEqual([
      { date: '2026-12-03', bedAt: iso(2, 23, 0), wakeAt: iso(3, 7, 0), minutes: 430, source: 'health' },
    ]);
  });

  it('zonder fases telt de hele sessie', () => {
    const samples = sleepSamplesFromSessions([{ startTime: iso(2, 23, 38), endTime: iso(3, 6, 50) }]);
    expect(nightsFromSleep(samples)).toEqual([
      { date: '2026-12-03', bedAt: iso(2, 23, 38), wakeAt: iso(3, 6, 50), minutes: 432, source: 'health' },
    ]);
  });

  it('slaat een sessie met een onleesbare tijd over', () => {
    expect(sleepSamplesFromSessions([{ startTime: 'x', endTime: iso(3, 7, 0) }])).toEqual([]);
  });
});
