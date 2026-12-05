import { currentCycle, cycleBands, drawPlan, isActive, lastIntake, nextSite, SITES } from '../cycle';
import { dateNl, dayNl, daysBetween, parseDateNl } from '../dates';
import { customKey, hematocritAlert, markerSeries, markerSummaries, outOfRangeCount, overdueDraws, rangeState, upcomingDraw } from '../labs';
import { averagePressure, plausiblePressure, pressureAlert, recentAverage, weeklyPressure } from '../pressure';
import type { Compound, Intake, LabDraw, Pressure } from '../types';

const NOW = new Date(2026, 11, 3, 17);

describe('datums', () => {
  it('leest en toont een datum uit een invoerveld', () => {
    expect(parseDateNl('3-12-2026')).toBe('2026-12-03');
    expect(parseDateNl(' 03/12/2026 ')).toBe('2026-12-03');
    expect(parseDateNl('3.12.2026')).toBe('2026-12-03');
    expect(dateNl('2026-12-03')).toBe('3-12-2026');
  });

  it('weigert een datum die niet bestaat of half is', () => {
    expect(parseDateNl('31-2-2026')).toBeNull();
    expect(parseDateNl('3-12-26')).toBeNull();
    expect(parseDateNl('morgen')).toBeNull();
    expect(parseDateNl('')).toBeNull();
  });

  it('telt dagen en noemt het jaar alleen als het afwijkt', () => {
    expect(daysBetween('2026-11-26', '2026-12-03')).toBe(7);
    expect(daysBetween('2026-12-03', '2026-11-26')).toBe(-7);
    // Over de wissel naar wintertijd heen blijft het hele dagen.
    expect(daysBetween('2026-10-20', '2026-10-30')).toBe(10);
    expect(dayNl('2026-12-01', NOW)).toBe('1 dec');
    expect(dayNl('2025-12-01', NOW)).toBe('1 dec 2025');
  });
});

const value = (key: string, v: number, low?: number, high?: number) => ({
  key,
  name: key,
  value: v,
  unit: 'x',
  ...(low !== undefined ? { low } : {}),
  ...(high !== undefined ? { high } : {}),
});
const draw = (id: string, date: string, values: LabDraw['values']): LabDraw => ({ id, date, values });

describe('bloedwaarden', () => {
  it('vergelijkt een waarde met het bereik van zijn eigen uitslag', () => {
    expect(rangeState({ value: 0.47, low: 0.4, high: 0.5 })).toBe('binnen');
    expect(rangeState({ value: 0.5, low: 0.4, high: 0.5 })).toBe('binnen');
    expect(rangeState({ value: 0.51, low: 0.4, high: 0.5 })).toBe('hoog');
    expect(rangeState({ value: 0.39, low: 0.4, high: 0.5 })).toBe('laag');
    expect(rangeState({ value: 85, low: 90 })).toBe('laag');
    expect(rangeState({ value: 3, high: 4 })).toBe('binnen');
    expect(rangeState({ value: 3 })).toBe('onbekend');
  });

  const labs = [
    draw('b', '2026-11-20', [value('hematocriet', 0.53, 0.4, 0.5), value('eigen:vitamine-d', 80)]),
    draw('a', '2026-08-01', [value('hematocriet', 0.46, 0.4, 0.5), value('alt', 30, undefined, 45)]),
  ];

  it('geeft per waarde het verloop, oudste eerst', () => {
    expect(markerSeries(labs, 'hematocriet').map((p) => [p.date, p.value.value, p.state])).toEqual([
      ['2026-08-01', 0.46, 'binnen'],
      ['2026-11-20', 0.53, 'hoog'],
    ]);
    expect(markerSeries(labs, 'psa')).toEqual([]);
  });

  it('geeft elk punt het id van zijn afname, ook bij twee afnames op dezelfde dag', () => {
    const same = [draw('x', '2026-12-03', [value('hematocriet', 0.45)]), draw('y', '2026-12-03', [value('hematocriet', 0.47)])];
    const ids = markerSeries(same, 'hematocriet').map((p) => p.drawId);
    expect(new Set(ids)).toEqual(new Set(['x', 'y']));
    expect(ids).toHaveLength(2);
  });

  it('vat samen in de volgorde van de vaste lijst, eigen waarden achteraan', () => {
    const list = markerSummaries(labs);
    expect(list.map((m) => m.key)).toEqual(['hematocriet', 'alt', 'eigen:vitamine-d']);
    expect(list[0]).toMatchObject({ count: 2, latest: { date: '2026-11-20', state: 'hoog' } });
    expect(outOfRangeCount(labs[0])).toBe(1);
    expect(outOfRangeCount(labs[1])).toBe(0);
  });

  it('meldt hematocriet alleen als de laatste uitslag boven het bereik ligt', () => {
    expect(hematocritAlert(labs)).toMatchObject({ date: '2026-11-20', state: 'hoog' });
    expect(hematocritAlert([...labs, draw('c', '2026-12-01', [value('hematocriet', 0.49, 0.4, 0.5)])])).toBeNull();
    // Te laag is geen melding, en zonder bereik valt er niets te vergelijken.
    expect(hematocritAlert([draw('d', '2026-12-01', [value('hematocriet', 0.3, 0.4, 0.5)])])).toBeNull();
    expect(hematocritAlert([draw('e', '2026-12-01', [value('hematocriet', 0.6)])])).toBeNull();
    expect(hematocritAlert([])).toBeNull();
  });

  it('maakt een sleutel voor een eigen waarde', () => {
    expect(customKey(' Vitamine D ')).toBe('eigen:vitamine-d');
  });

  it('scheidt verlopen en komende afnames', () => {
    const planned = [
      { id: '2', date: '2026-12-03', label: 'Halverwege' },
      { id: '1', date: '2026-11-20', label: 'Nulmeting' },
      { id: '3', date: '2027-01-10', label: 'Na de kuur' },
    ];
    expect(overdueDraws(planned, '2026-12-03').map((p) => p.id)).toEqual(['1']);
    expect(upcomingDraw(planned, '2026-12-03')?.id).toBe('2');
    expect(upcomingDraw([], '2026-12-03')).toBeNull();
  });
});

const bp = (daysAgo: number, systolic: number, diastolic: number, pulse?: number): Pressure => ({
  id: `p${daysAgo}-${systolic}`,
  at: new Date(2026, 11, 3 - daysAgo, 8).toISOString(),
  systolic,
  diastolic,
  ...(pulse !== undefined ? { pulse } : {}),
});

describe('bloeddruk', () => {
  it('keurt alleen waarden goed die een meter kan geven', () => {
    expect(plausiblePressure(128, 82)).toBe(true);
    expect(plausiblePressure(82, 128)).toBe(false);
    expect(plausiblePressure(1280, 82)).toBe(false);
    expect(plausiblePressure(120, 20)).toBe(false);
  });

  it('middelt metingen en slaat een ontbrekende hartslag over', () => {
    expect(averagePressure([bp(0, 130, 80, 60), bp(1, 141, 91)])).toEqual({ systolic: 136, diastolic: 86, pulse: 60, count: 2 });
    expect(averagePressure([bp(0, 130, 80)])?.pulse).toBeNull();
    expect(averagePressure([])).toBeNull();
  });

  it('rekent het gemiddelde over de laatste zeven dagen', () => {
    const list = [bp(8, 180, 110), bp(6, 130, 80), bp(1, 140, 90)];
    expect(recentAverage(list, NOW)).toMatchObject({ systolic: 135, diastolic: 85, count: 2 });
    expect(recentAverage([bp(8, 180, 110)], NOW)).toBeNull();
  });

  it('groepeert per week van maandag tot en met zondag', () => {
    // 3 december 2026 is een donderdag; vier dagen eerder is de zondag van de week ervoor.
    const weeks = weeklyPressure([bp(0, 130, 80), bp(3, 140, 90), bp(4, 120, 70)]);
    expect(weeks).toHaveLength(2);
    expect(weeks[0]).toMatchObject({ systolic: 120, count: 1 });
    expect(weeks[1]).toMatchObject({ systolic: 135, diastolic: 85, count: 2 });
    expect(weeks[1].weekStart.getDate()).toBe(30);
  });

  it('meldt pas bij drie metingen in een week met een te hoog gemiddelde', () => {
    expect(pressureAlert([bp(0, 150, 95), bp(1, 150, 95)], NOW)).toBeNull();
    expect(pressureAlert([bp(0, 150, 95), bp(1, 146, 92), bp(2, 142, 89)], NOW)).toMatchObject({ systolic: 146, diastolic: 92, count: 3 });
    expect(pressureAlert([bp(0, 128, 82), bp(1, 131, 84), bp(2, 126, 80)], NOW)).toBeNull();
    // Alleen de onderdruk te hoog telt ook.
    expect(pressureAlert([bp(0, 130, 92), bp(1, 128, 90), bp(2, 132, 91)], NOW)).not.toBeNull();
    // Oude metingen tellen niet mee.
    expect(pressureAlert([bp(10, 160, 100), bp(11, 160, 100), bp(12, 160, 100)], NOW)).toBeNull();
  });
});

const compound = (id: string, phase: Compound['phase'], start: string, end?: string): Compound => ({
  id,
  name: id,
  dose: '',
  frequency: '',
  start,
  ...(end ? { end } : {}),
  phase,
  injectable: true,
});
const intake = (daysAgo: number, site?: string): Intake => ({
  id: `i${daysAgo}`,
  at: new Date(2026, 11, 3 - daysAgo, 20).toISOString(),
  compoundId: 'a',
  ...(site ? { site } : {}),
});

describe('kuur', () => {
  it('stelt de plek voor die het langst niet is gebruikt', () => {
    expect(nextSite([])).toBe(SITES[0]);
    expect(nextSite([intake(1, SITES[0])])).toBe(SITES[1]);
    const all = SITES.map((site, i) => intake(SITES.length - i, site));
    expect(nextSite(all)).toBe(SITES[0]);
    expect(nextSite([...all, intake(0, SITES[0])])).toBe(SITES[1]);
    // Een inname zonder plek (een tablet) verandert de rotatie niet.
    expect(nextSite([intake(1)])).toBe(SITES[0]);
  });

  it('vindt de laatste inname van een middel', () => {
    expect(lastIntake([intake(3), intake(1), intake(2)], 'a')?.id).toBe('i1');
    expect(lastIntake([intake(1)], 'b')).toBeNull();
  });

  it('weet of een middel op een dag loopt', () => {
    const c = compound('a', 'kuur', '2026-10-01', '2026-12-03');
    expect(isActive(c, '2026-12-03')).toBe(true);
    expect(isActive(c, '2026-12-04')).toBe(false);
    expect(isActive(c, '2026-09-30')).toBe(false);
    expect(isActive(compound('b', 'cruise', '2026-01-01'), '2030-01-01')).toBe(true);
  });

  it('voegt middelen van dezelfde fase samen tot één periode', () => {
    const bands = cycleBands([
      compound('a', 'kuur', '2026-09-01', '2026-10-31'),
      compound('b', 'kuur', '2026-09-15', '2026-11-30'),
      compound('c', 'pct', '2026-12-01', '2026-12-28'),
      compound('d', 'kuur', '2026-03-01', '2026-04-30'),
    ]);
    expect(bands).toEqual([
      { phase: 'kuur', from: '2026-03-01', to: '2026-04-30' },
      { phase: 'kuur', from: '2026-09-01', to: '2026-11-30' },
      { phase: 'pct', from: '2026-12-01', to: '2026-12-28' },
    ]);
  });

  it('laat een periode open zolang een middel geen einddatum heeft, en plakt aansluitende middelen aan elkaar', () => {
    expect(cycleBands([compound('a', 'cruise', '2026-01-01', '2026-03-31'), compound('b', 'cruise', '2026-04-01')])).toEqual([
      { phase: 'cruise', from: '2026-01-01', to: null },
    ]);
    expect(cycleBands([])).toEqual([]);
  });

  it('stelt drie afnames voor rond de laatste kuur', () => {
    const cycle = currentCycle([compound('a', 'kuur', '2026-03-01', '2026-04-30'), compound('b', 'kuur', '2026-10-01', '2026-12-10')]);
    expect(cycle).toEqual({ phase: 'kuur', from: '2026-10-01', to: '2026-12-10' });
    expect(drawPlan(cycle!)).toEqual([
      { date: '2026-09-24', label: 'Nulmeting' },
      { date: '2026-11-05', label: 'Halverwege de kuur' },
      { date: '2026-12-17', label: 'Na de kuur' },
    ]);
    expect(drawPlan({ phase: 'kuur', from: '2026-10-01', to: null })).toEqual([{ date: '2026-09-24', label: 'Nulmeting' }]);
    expect(currentCycle([compound('c', 'pct', '2026-12-01')])).toBeNull();
  });
});
