import {
  cardioAverage, cardioEntries, cardioKcal, cardioLabel, cardioMinutes, cardioWeek, genericCardioPerDay, isCardioItem, metFor, netShare,
} from '../cardio';
import type { CardioSession, Workout } from '../types';

// Donderdag 3 december 2026, 17:00.
const NOW = new Date(2026, 11, 3, 17);
const at = (daysAgo: number, hour = 12) => new Date(2026, 11, 3 - daysAgo, hour).toISOString();
const run = (when: string, minutes = 30, kcal = 392): CardioSession => ({
  id: when,
  at: when,
  kind: 'hardlopen',
  intensity: 'gemiddeld',
  minutes,
  kcal,
});

describe('cardioKcal', () => {
  it('is MET maal gewicht maal uren', () => {
    expect(metFor('hardlopen', 'gemiddeld')).toBe(9.8);
    expect(cardioKcal('hardlopen', 'gemiddeld', 30, 80)).toBe(392);
    expect(cardioKcal('wandelen', 'rustig', 60, 100)).toBe(280);
  });

  it('kent van elke soort de naam', () => {
    expect(cardioLabel('crosstrainer')).toBe('Crosstrainer');
  });
});

describe('netShare', () => {
  it('is het deel boven rust', () => {
    expect(netShare(7)).toBeCloseTo(6 / 7);
    expect(netShare(1)).toBe(0);
  });
});

describe('cardioWeek', () => {
  it('telt de week van maandag tot en met zondag en houdt korte ritten los van het weekdoel', () => {
    // Zondag 29 november valt in de week ervoor.
    const sessions = [run(at(4)), run(at(3), 45, 500), { ...run(at(0, 8)), counts: false }];
    expect(cardioWeek(cardioEntries([], sessions), NOW)).toEqual({ minutes: 45, otherMinutes: 30, kcal: 892 });
    expect(cardioWeek([], NOW)).toEqual({ minutes: 0, otherMinutes: 0, kcal: 0 });
  });
});

describe('cardio in een training', () => {
  const workout: Workout = {
    id: 'w',
    routineId: null,
    name: 'Borst en schouders',
    startedAt: at(1, 18),
    finishedAt: at(1, 19),
    sets: [
      { exerciseId: 'bankdrukken', weightKg: 70, reps: 8, doneAt: at(1, 18) },
      { exerciseId: 'cardio-loopband', weightKg: 0, reps: 0, doneAt: at(1, 19), cardio: { kind: 'wandelen', intensity: 'zwaar', minutes: 15, kcal: 100 } },
    ],
  };

  it('staat met de losse ritten op één rij, op volgorde van tijd', () => {
    const entries = cardioEntries([workout], [run(at(2)), { ...run(at(0)), counts: false }]);
    expect(entries.map((e) => [e.minutes, e.counts])).toEqual([[30, true], [15, true], [30, false]]);
  });

  it('telt mee in de week en in het gemiddelde van de calculator', () => {
    const entries = cardioEntries([workout], []);
    expect(cardioWeek(entries, NOW)).toEqual({ minutes: 15, otherMinutes: 0, kcal: 100 });
    // 100 kcal waarvan 4 / 5 boven rust, over een week.
    expect(cardioAverage(entries, NOW)).toEqual({ minutesPerWeek: 15, netKcalPerDay: 11 });
  });

  it('cardioMinutes telt alleen de cardioblokken', () => {
    expect(cardioMinutes(workout.sets)).toBe(15);
    expect(cardioMinutes([])).toBe(0);
  });

  it('een schemaregel met minuten is cardio', () => {
    expect(isCardioItem({ exerciseId: 'cardio-loopband', sets: 1, reps: 0, weightKg: 0, minutes: 15 })).toBe(true);
    expect(isCardioItem({ exerciseId: 'bankdrukken', sets: 4, reps: 8, weightKg: 70 })).toBe(false);
  });
});

describe('cardioAverage', () => {
  it('is null zonder sessies in de laatste vier weken', () => {
    expect(cardioAverage([], NOW)).toBeNull();
    expect(cardioAverage([run(at(40))], NOW)).toBeNull();
  });

  it('middelt een eerste sessie over een week, niet over vier', () => {
    // 392 kcal waarvan 8,8 / 9,8 boven rust: 352 kcal over 7 dagen.
    expect(cardioAverage([run(at(1))], NOW)).toEqual({ minutesPerWeek: 30, netKcalPerDay: 50 });
  });

  it('middelt over de tijd sinds de eerste sessie, hooguit vier weken', () => {
    const sessions = [run(at(27)), run(at(20)), run(at(13)), run(at(6))];
    expect(cardioAverage(sessions, NOW)).toEqual({ minutesPerWeek: 30, netKcalPerDay: 50 });
  });

  it('slaat een sessie in de toekomst over', () => {
    expect(cardioAverage([run(new Date(2026, 11, 5, 12).toISOString())], NOW)).toBeNull();
  });
});

describe('genericCardioPerDay', () => {
  it('rekent minuten per week om naar kcal per dag boven rust', () => {
    expect(genericCardioPerDay(120, 90)).toBe(154);
    expect(genericCardioPerDay(0, 90)).toBe(0);
  });
});
