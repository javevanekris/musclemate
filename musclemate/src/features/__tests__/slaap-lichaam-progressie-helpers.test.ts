import { seedExercises } from '@/data';
import type { Profile, ScaleReference, SleepNight, WeightEntry, Workout } from '@/domain/types';

import { bodyDetails, impedanceRows, measurementEntry, parseWeight, weekDelta } from '../lichaam/body';
import { forecastText } from '../progressie/GewichtVerloop';
import { change, strengthProgress, windowEntries } from '../progressie/progress';
import { nightFromTimes, parseClock } from '../slaap/clock';
import { clockText, dayBars, sleepStats, weekBars } from '../slaap/stats';

const NOW = new Date(2026, 11, 3, 17);

describe('parseClock en nightFromTimes', () => {
  it('leest uu:mm, uu.mm en drie of vier cijfers zonder scheiding', () => {
    expect(parseClock('23:38')).toBe(23 * 60 + 38);
    expect(parseClock('00:00')).toBe(0);
    expect(parseClock('23.38')).toBe(23 * 60 + 38);
    expect(parseClock('730')).toBe(7 * 60 + 30);
    expect(parseClock('2330')).toBe(23 * 60 + 30);
    expect(parseClock('0730')).toBe(7 * 60 + 30);
    expect(parseClock(' 2330 ')).toBe(23 * 60 + 30);
  });

  it('weigert al het andere', () => {
    for (const bad of ['7:05', '24:00', '23:60', '12:60', '2460', '2400', '99', '7', '', 'ab:cd', '23:38:00', '23:3', '23330', '23,30']) {
      expect(parseClock(bad)).toBeNull();
    }
  });

  it('naar bed 23:38 is gisteren, 01:00 is vandaag', () => {
    const a = nightFromTimes('23:38', '06:50', NOW);
    expect(a.ok && a.night).toMatchObject({ date: '2026-12-03', minutes: 432, source: 'handmatig' });
    const b = nightFromTimes('01:00', '07:00', NOW);
    expect(b.ok && b.night.minutes).toBe(360);
    expect(b.ok && new Date(b.night.bedAt).getDate()).toBe(3);
  });

  it('weigert slechte tijden en gelijke tijden', () => {
    expect(nightFromTimes('24:00', '06:50', NOW).ok).toBe(false);
    expect(nightFromTimes('07:00', '07:00', NOW).ok).toBe(false);
    expect(nightFromTimes('10:00', '07:00', NOW).ok).toBe(false); // 21 uur
  });
});

const night = (date: string, bed: Date, minutes: number): SleepNight => ({
  date, bedAt: bed.toISOString(), wakeAt: new Date(bed.getTime() + minutes * 60000).toISOString(), minutes, source: 'handmatig',
});

describe('sleepStats', () => {
  it('rekent bedtijden door middernacht heen', () => {
    const nights = [
      night('2026-12-02', new Date(2026, 11, 1, 23, 0), 480),
      night('2026-12-03', new Date(2026, 11, 3, 1, 0), 360),
    ];
    const s = sleepStats(nights, NOW, 28, '23:00', 480);
    expect(s).toMatchObject({
      count: 2, averageMin: 420, averageBed: '00:00', earliestBed: '23:00', latestBed: '01:00', goalNights: 1, lateNights: 1,
    });
    expect(s?.averageWake).toBe('07:00');
  });

  it('geeft null zonder nachten in de periode', () => {
    expect(sleepStats([], NOW, 28, '23:00', 480)).toBeNull();
    expect(sleepStats([night('2026-01-01', new Date(2025, 11, 31, 23), 400)], NOW, 28, '23:00', 480)).toBeNull();
  });

  it('clockText loopt rond', () => {
    expect(clockText(1440 + 12)).toBe('00:12');
    expect(clockText(-30)).toBe('23:30');
  });

  it('weekBars en dayBars laten ontbrekende dagen leeg', () => {
    const nights = [night('2026-12-03', new Date(2026, 11, 2, 23), 450)];
    const days = dayBars(nights, NOW);
    expect(days).toHaveLength(7);
    expect(days[6]).toEqual({ label: 'do', value: 450, highlight: true });
    expect(days[0].value).toBeNull();
    const weeks = weekBars(nights, NOW, 4);
    expect(weeks.map((w) => w.label)).toEqual(['week 46', 'week 47', 'week 48', 'week 49']);
    expect(weeks[3]).toMatchObject({ value: 450, highlight: true });
    expect(weeks[0].value).toBeNull();
  });
});

const entry = (daysAgo: number, weightKg: number, extra: Partial<WeightEntry> = {}): WeightEntry => ({
  id: `w${daysAgo}`, at: new Date(2026, 11, 3 - daysAgo, 7, 0).toISOString(), weightKg, source: 'weegschaal', ...extra,
});

describe('gewicht', () => {
  it('parseWeight leest komma en punt en houdt zich aan 20 tot 400 kg', () => {
    expect(parseWeight('82,4')).toBe(82.4);
    expect(parseWeight('82.4')).toBe(82.4);
    for (const bad of ['', 'abc', '5', '1000', '-80']) expect(parseWeight(bad)).toBeNull();
  });

  it('weekDelta telt alleen deze week', () => {
    expect(weekDelta([entry(10, 90), entry(2, 83), entry(0, 82.4)], NOW)).toBeCloseTo(-0.6);
    expect(weekDelta([entry(0, 82.4)], NOW)).toBeNull();
  });

  const profile: Profile = { heightCm: 180, birthYear: 1990, sex: 'm' };

  it('measurementEntry bewaart samenstelling met profiel en impedantie', () => {
    const m = measurementEntry({ weightKg: 82.4, impedanceOhm: 500 }, profile, NOW);
    expect(m.composed).toBe(true);
    expect(m.entry).toMatchObject({ weightKg: 82.4, source: 'weegschaal', impedanceOhm: 500 });
    expect(m.entry.fatPct).toBeGreaterThanOrEqual(3);
    // Janssen schat de skeletspier; alle spier samen ("Spiermassa") is zonder botmassa niet te geven.
    expect(m.entry.skeletalKg).toBe(32.4);
    expect(m.entry).not.toHaveProperty('muscleKg');
    expect(m.entry).not.toHaveProperty('impedancesOhm');
  });

  // Een verzonnen rapport, hetzelfde als in domain/__tests__/calibration.test.ts.
  const reference: ScaleReference = {
    weightKg: 80,
    impedancesOhm: [25, 300, 295, 250, 245, 22, 270, 265.5, 225, 220.5],
    ffmKg: 64,
    boneKg: 3.4,
    waterKg: 46.9,
    skeletalKg: 36.8,
    muscle: { armLeftKg: 3.6, armRightKg: 3.7, trunkKg: 28, legLeftKg: 10.4, legRightKg: 10.6 },
    fat: { armLeftKg: 0.9, armRightKg: 0.9, trunkKg: 8.4, legLeftKg: 2.7, legRightKg: 2.7 },
  };

  it('measurementEntry rekent met een ijking alles uit het rapport door', () => {
    const r = { weightKg: 80, impedanceOhm: 537.3, impedancesOhm: reference.impedancesOhm };
    const m = measurementEntry(r, profile, NOW, reference);
    expect(m.composed).toBe(true);
    expect(m.entry).toMatchObject({
      weightKg: 80,
      fatPct: 20,
      muscleKg: 60.6,
      skeletalKg: 36.8,
      boneKg: 3.4,
      bmrKcal: 1752,
      impedanceOhm: 537.3,
      segments: reference.muscle,
      fatSegments: reference.fat,
    });
    expect(m.entry.waterPct).toBeCloseTo(58.63, 1);
  });

  it('measurementEntry valt zonder tien weerstanden terug op de algemene formule, ook met een ijking', () => {
    const m = measurementEntry({ weightKg: 82.4, impedanceOhm: 500 }, profile, NOW, reference);
    expect(m.composed).toBe(true);
    expect(m.entry.skeletalKg).toBe(32.4);
    expect(m.entry).not.toHaveProperty('segments');
  });

  it('measurementEntry bewaart alleen het gewicht als de ijking een onmogelijke uitkomst geeft', () => {
    const m = measurementEntry({ weightKg: 40, impedanceOhm: 537.3, impedancesOhm: reference.impedancesOhm }, profile, NOW, reference);
    expect(m.composed).toBe(false);
    expect(m.note).toMatch(/geen betrouwbare meting/i);
    expect(m.entry).not.toHaveProperty('fatPct');
    expect(m.entry.impedancesOhm).toEqual(reference.impedancesOhm);
  });

  it('bodyDetails leidt massa, eiwit, BMI en spierindex af van wat de meting heeft', () => {
    const full = entry(0, 80, {
      fatPct: 20, waterPct: 58.63, boneKg: 3.4, muscleKg: 60.6, segments: reference.muscle,
    });
    const d = bodyDetails(full, 180);
    expect(d.fatKg).toBeCloseTo(16, 2);
    expect(d.ffmKg).toBeCloseTo(64, 2);
    expect(d.waterKg).toBeCloseTo(46.9, 2);
    expect(d.proteinKg).toBeCloseTo(64 - 46.9 - 3.4, 2);
    expect(d.bmi).toBeCloseTo(80 / 1.8 ** 2, 5);
    expect(d.smi).toBeCloseTo((3.6 + 3.7 + 10.4 + 10.6) / 1.8 ** 2, 5);
    // De vier delen van de balk tellen op tot het gewicht.
    expect(d.fatKg! + d.waterKg! + d.proteinKg! + full.boneKg!).toBeCloseTo(80, 5);
  });

  it('bodyDetails laat weg wat niet af te leiden is', () => {
    expect(bodyDetails(entry(0, 80), null)).toEqual({});
    expect(bodyDetails(entry(0, 80), 180)).toEqual({ bmi: 80 / 1.8 ** 2 });
    const fatOnly = bodyDetails(entry(0, 80, { fatPct: 20, waterPct: 58.6 }), null);
    expect(fatOnly).toEqual({ fatKg: 16, ffmKg: 64, waterKg: expect.closeTo(46.88, 2) });
    // Een onbruikbaar vetpercentage levert geen massa's op.
    expect(bodyDetails(entry(0, 80, { fatPct: 1 }), null)).toEqual({});
  });

  it('impedanceRows zet de tien weerstanden per lichaamsdeel naast elkaar', () => {
    expect(impedanceRows(reference.impedancesOhm)).toEqual([
      { label: 'Arm links', lowOhm: 300, highOhm: 270 },
      { label: 'Arm rechts', lowOhm: 295, highOhm: 265.5 },
      { label: 'Romp', lowOhm: 25, highOhm: 22 },
      { label: 'Been links', lowOhm: 250, highOhm: 225 },
      { label: 'Been rechts', lowOhm: 245, highOhm: 220.5 },
    ]);
    expect(impedanceRows(reference.impedancesOhm.slice(0, 5))).toBeNull();
    expect(impedanceRows(undefined)).toBeNull();
  });

  it('measurementEntry bewaart de tien segmentwaarden van de weegschaal, ook zonder profiel', () => {
    const segments = [25, 300, 295, 250, 245, 22, 270, 265.5, 225, 220.5];
    const r = { weightKg: 82.4, impedanceOhm: 570, impedancesOhm: segments };
    expect(measurementEntry(r, profile, NOW).entry.impedancesOhm).toEqual(segments);
    const zonder = measurementEntry(r, { heightCm: null, birthYear: null, sex: null }, NOW);
    expect(zonder.composed).toBe(false);
    expect(zonder.entry.impedancesOhm).toEqual(segments);
  });

  it('measurementEntry bewaart alleen het gewicht zonder profiel, impedantie of betrouwbaar vet', () => {
    const alone = (r: { weightKg: number; impedanceOhm: number | null }, p = profile) => measurementEntry(r, p, NOW);
    expect(alone({ weightKg: 82.4, impedanceOhm: null }).entry.fatPct).toBeUndefined();
    expect(alone({ weightKg: 82.4, impedanceOhm: 500 }, { heightCm: null, birthYear: 1990, sex: 'm' }).entry.fatPct).toBeUndefined();
    expect(alone({ weightKg: 82.4, impedanceOhm: 500 }, { heightCm: 180, birthYear: null, sex: 'm' }).composed).toBe(false);
    expect(alone({ weightKg: 82.4, impedanceOhm: 500 }, { heightCm: 180, birthYear: 1990, sex: null }).composed).toBe(false);
    // Buiten het meetbereik van estimateComposition, en een vetpercentage onder 3.
    expect(alone({ weightKg: 82.4, impedanceOhm: 50 }).composed).toBe(false);
    const low = alone({ weightKg: 60, impedanceOhm: 210 });
    expect(low.composed).toBe(false);
    expect(low.note).toMatch(/geen betrouwbare meting/i);
    expect(low.entry).not.toHaveProperty('fatPct');
  });
});

describe('progressie', () => {
  it('windowEntries en change', () => {
    const list = [entry(100, 90), entry(10, 85), entry(0, 82)];
    expect(windowEntries(list, NOW, 12).map((w) => w.weightKg)).toEqual([85, 82]);
    expect(change([85, 83, 82])).toBe(-3);
    expect(change([85])).toBeNull();
  });

  const workout = (daysAgo: number, sets: [string, number][]): Workout => {
    const start = new Date(2026, 11, 3 - daysAgo, 18);
    return {
      id: `t${daysAgo}`, routineId: null, name: 'T', startedAt: start.toISOString(), finishedAt: null,
      sets: sets.map(([exerciseId, weightKg], i) => ({ exerciseId, weightKg, reps: 5, doneAt: new Date(start.getTime() + i * 60000).toISOString() })),
    };
  };

  it('strengthProgress neemt het zwaarste gewicht van de eerste en de laatste training', () => {
    const w = [
      workout(60, [['bankdrukken', 50], ['bankdrukken', 60], ['squat', 100]]),
      workout(30, [['bankdrukken', 65], ['squat', 100]]),
      workout(1, [['bankdrukken', 70], ['deadlift', 120]]),
    ];
    const p = strengthProgress(w, seedExercises, NOW, 12);
    expect(p.rows).toEqual([{ exerciseId: 'bankdrukken', name: 'Bankdrukken', fromKg: 60, toKg: 70, deltaKg: 10 }]);
    expect(p.fromWeek).toBeLessThan(p.toWeek ?? 0);
  });

  it('strengthProgress slaat trainingen buiten de periode over', () => {
    const p = strengthProgress([workout(200, [['bankdrukken', 50]]), workout(1, [['bankdrukken', 70]])], seedExercises, NOW, 12);
    expect(p.rows).toEqual([]);
    expect(p.fromWeek).toBeNull();
  });
});

describe('forecastText', () => {
  it('geeft een datum als het tempo naar het doel wijst', () => {
    const f = forecastText(82.4, 80, -0.3, NOW);
    expect(f.text).toMatch(/^Bij dit tempo haal je 80 kg rond \d+ [a-z]+\.$/);
    expect(f.date).not.toBeNull();
  });

  it('zet het jaar erbij als de datum ver weg ligt', () => {
    expect(forecastText(100, 80, -0.1, NOW).text).toMatch(/ 20\d\d\.$/);
  });

  it('zegt het als het tempo van het doel af wijst', () => {
    const f = forecastText(82.4, 80, 0.3, NOW);
    expect(f.text).toMatch(/van je doel af/);
    expect(f.date).toBeNull();
  });

  it('kent de overige gevallen', () => {
    expect(forecastText(82.4, null, -0.3, NOW).text).toMatch(/doelgewicht.*Instellingen/);
    expect(forecastText(82.4, 80, null, NOW).text).toMatch(/te weinig metingen/);
    expect(forecastText(82.4, 80, 0.01, NOW).text).toMatch(/nauwelijks/);
    expect(forecastText(80, 80, -0.3, NOW).text).toMatch(/op je doel/);
  });
});
