import { energyPlan, rateFor, restingKcal, workoutMinutes, type Resting } from '../energy';
import type { Profile, Workout } from '../types';

const NOW = new Date(2026, 11, 3, 17);
const full: Profile = { heightCm: 180, birthYear: 1990, sex: 'm' };
const empty: Profile = { heightCm: null, birthYear: null, sex: null };

const workout = (startedAt: string, minutes: number | null): Workout => ({
  id: startedAt,
  routineId: null,
  name: 'Training',
  startedAt,
  finishedAt: minutes === null ? null : new Date(new Date(startedAt).getTime() + minutes * 60000).toISOString(),
  sets: [],
});

describe('restingKcal', () => {
  it('rekent met de vetvrije massa als het vetpercentage bekend is', () => {
    // 370 + 21,6 x 72 kg vetvrij
    expect(restingKcal({ weightKg: 90, fatPct: 20, profile: empty, now: NOW })).toEqual({ kcal: 1925, formula: 'katch' });
  });

  it('rekent zonder vetpercentage met gewicht, lengte, leeftijd en geslacht', () => {
    expect(restingKcal({ weightKg: 90, profile: full, now: NOW })).toEqual({ kcal: 1850, formula: 'mifflin' });
    expect(restingKcal({ weightKg: 90, profile: { ...full, sex: 'v' }, now: NOW })).toEqual({ kcal: 1684, formula: 'mifflin' });
  });

  it('negeert een vetpercentage dat niet kan kloppen', () => {
    expect(restingKcal({ weightKg: 90, fatPct: 80, profile: full, now: NOW })?.formula).toBe('mifflin');
    expect(restingKcal({ weightKg: 90, fatPct: 1, profile: empty, now: NOW })).toBeNull();
  });

  it('geeft null zonder gewicht of zonder volledig profiel', () => {
    expect(restingKcal({ weightKg: 0, fatPct: 20, profile: full, now: NOW })).toBeNull();
    expect(restingKcal({ weightKg: 90, profile: { ...full, heightCm: null }, now: NOW })).toBeNull();
    expect(restingKcal({ weightKg: 90, profile: { ...full, birthYear: null }, now: NOW })).toBeNull();
    expect(restingKcal({ weightKg: 90, profile: { ...full, sex: null }, now: NOW })).toBeNull();
  });
});

describe('workoutMinutes', () => {
  it('is 60 zonder afgeronde trainingen', () => {
    expect(workoutMinutes([])).toBe(60);
    expect(workoutMinutes([workout('2026-12-01T18:00:00.000Z', null)])).toBe(60);
  });

  it('middelt de laatste trainingen en slaat een onmogelijke duur over', () => {
    const list = [workout('2026-11-28T18:00:00.000Z', 50), workout('2026-11-30T18:00:00.000Z', 70), workout('2026-12-01T18:00:00.000Z', 3)];
    expect(workoutMinutes(list)).toBe(60);
  });

  it('trekt cardio binnen de training van de duur af', () => {
    const withCardio: Workout = {
      ...workout('2026-12-01T18:00:00.000Z', 80),
      sets: [{ exerciseId: 'cardio-fiets', weightKg: 0, reps: 0, doneAt: '2026-12-01T19:20:00.000Z', cardio: { kind: 'fietsen', intensity: 'gemiddeld', minutes: 20, kcal: 200 } }],
    };
    expect(workoutMinutes([withCardio])).toBe(60);
  });

  it('kijkt alleen naar de laatste vijf', () => {
    const old = workout('2026-11-01T18:00:00.000Z', 200);
    const recent = [2, 3, 4, 5, 6].map((d) => workout(`2026-12-0${d}T18:00:00.000Z`, 40));
    expect(workoutMinutes([old, ...recent])).toBe(40);
  });
});

describe('rateFor', () => {
  it('houdt het gekozen tempo als het doel dat aanbiedt', () => {
    expect(rateFor('afvallen', 0.75)).toBe(0.75);
    expect(rateFor('opbouwen', 0.25)).toBe(0.25);
  });

  it('kiest het dichtstbijzijnde tempo, en nul bij behouden', () => {
    expect(rateFor('opbouwen', 0.75)).toBe(0.5);
    expect(rateFor('afvallen', 2)).toBe(0.75);
    expect(rateFor('behouden', 0.5)).toBe(0);
  });
});

describe('energyPlan', () => {
  const resting: Resting = { kcal: 1925, formula: 'katch' };
  const base = {
    resting,
    weightKg: 90,
    activity: 'zittend' as const,
    workoutsPerWeek: 4,
    workoutMin: 60,
    cardioPerDay: 110,
    goalType: 'afvallen' as const,
    rateKg: 0.5,
  };

  it('telt rust, leven, kracht en cardio op en trekt het tekort eraf', () => {
    expect(energyPlan(base)).toEqual({
      resting,
      life: 385,
      strength: 154,
      cardio: 110,
      burn: 2574,
      adjust: -550,
      target: 2020,
      steep: false,
      proteinG: 200,
    });
  });

  it('houdt het verbruik aan bij behouden en telt een overschot op bij opbouwen', () => {
    expect(energyPlan({ ...base, goalType: 'behouden' })).toMatchObject({ adjust: 0, target: 2570, proteinG: 160 });
    expect(energyPlan({ ...base, goalType: 'opbouwen', rateKg: 0.25 })).toMatchObject({ adjust: 275, target: 2850, proteinG: 180 });
  });

  it('rekent een actiever leven mee', () => {
    expect(energyPlan({ ...base, activity: 'actief' })).toMatchObject({ life: 963, burn: 3152 });
  });

  it('meldt een tekort van meer dan een kwart van het verbruik', () => {
    const plan = energyPlan({ ...base, resting: { kcal: 2000, formula: 'mifflin' }, weightKg: 80, workoutsPerWeek: 0, cardioPerDay: 0, rateKg: 0.75 });
    expect(plan).toMatchObject({ burn: 2400, adjust: -825, target: 1580, steep: true });
    expect(energyPlan({ ...base, goalType: 'opbouwen' }).steep).toBe(false);
  });
});
