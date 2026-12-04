import type { CardioKind, Equipment, Exercise, Muscle, Routine, Settings } from '../domain/types';

export const defaultSettings: Settings = {
  onboarded: false,
  goalType: 'behouden',
  goalKcal: 2400,
  goalProteinG: 160,
  goalCarbsG: 260,
  goalFatG: 75,
  goalWeightKg: null,
  goalSleepMin: 480,
  bedtimeGoal: '23:00',
  workoutsPerWeek: 4,
  activity: 'zittend',
  goalRateKg: 0.5,
  cardioMinPerWeek: 0,
  cardioGoalMin: 120,
  rideKeyword: 'fiets',
  gymKeyword: 'sport',
  barKg: 20,
  platesKg: [25, 20, 15, 10, 5, 2.5, 1.25],
  restSec: 120,
  healthEnabled: false,
  scale: null,
  profile: { heightCm: null, birthYear: null, sex: null },
  scaleReference: null,
};

const ex = (id: string, name: string, muscle: Muscle, equipment: Equipment, incrementKg: number): Exercise => ({
  id, name, muscle, equipment, incrementKg,
});

const cardio = (id: string, name: string, cardioKind: CardioKind): Exercise => ({
  id, name, muscle: 'cardio', equipment: 'machine', incrementKg: 0, cardioKind,
});

export const seedExercises: Exercise[] = [
  ex('bankdrukken', 'Bankdrukken', 'borst', 'barbell', 2.5),
  ex('incline-bankdrukken', 'Schuin bankdrukken', 'borst', 'barbell', 2.5),
  ex('incline-dumbbell-press', 'Schuine dumbbellpress', 'borst', 'dumbbell', 2),
  ex('dumbbell-fly', 'Dumbbell fly', 'borst', 'dumbbell', 1),
  ex('kabel-fly', 'Kabel fly', 'borst', 'machine', 2.5),
  ex('push-up', 'Push-up', 'borst', 'lichaamsgewicht', 0),
  ex('dips', 'Dips', 'borst', 'lichaamsgewicht', 2.5),
  ex('deadlift', 'Deadlift', 'rug', 'barbell', 5),
  ex('barbell-row', 'Roeien met stang', 'rug', 'barbell', 2.5),
  ex('pull-up', 'Optrekken', 'rug', 'lichaamsgewicht', 2.5),
  ex('lat-pulldown', 'Lat pulldown', 'rug', 'machine', 2.5),
  ex('zittend-roeien', 'Zittend roeien', 'rug', 'machine', 2.5),
  ex('dumbbell-row', 'Dumbbell roeien', 'rug', 'dumbbell', 2),
  ex('face-pull', 'Face pull', 'rug', 'machine', 2.5),
  ex('squat', 'Squat', 'benen', 'barbell', 2.5),
  ex('frontsquat', 'Frontsquat', 'benen', 'barbell', 2.5),
  ex('beenpers', 'Beenpers', 'benen', 'machine', 5),
  ex('romanian-deadlift', 'Roemeense deadlift', 'benen', 'barbell', 2.5),
  ex('lunges', 'Lunges', 'benen', 'dumbbell', 2),
  ex('beenstrekken', 'Beenstrekken', 'benen', 'machine', 2.5),
  ex('beencurl', 'Beencurl', 'benen', 'machine', 2.5),
  ex('kuitheffen', 'Kuitheffen', 'benen', 'machine', 5),
  ex('schouderdrukken', 'Schouderdrukken', 'schouders', 'dumbbell', 2),
  ex('military-press', 'Military press', 'schouders', 'barbell', 2.5),
  ex('zijwaarts-heffen', 'Zijwaarts heffen', 'schouders', 'dumbbell', 1),
  ex('achterste-schouder-fly', 'Achterste schouder fly', 'schouders', 'dumbbell', 1),
  ex('shrugs', 'Shrugs', 'schouders', 'dumbbell', 2),
  ex('barbell-curl', 'Curl met stang', 'armen', 'barbell', 2.5),
  ex('hammer-curl', 'Hammer curl', 'armen', 'dumbbell', 1),
  ex('triceps-pushdown', 'Triceps pushdown', 'armen', 'machine', 2.5),
  ex('skull-crusher', 'Skull crusher', 'armen', 'barbell', 2.5),
  ex('plank', 'Plank', 'core', 'lichaamsgewicht', 0),
  ex('beenheffen', 'Beenheffen', 'core', 'lichaamsgewicht', 0),
  ex('kabel-crunch', 'Kabel crunch', 'core', 'machine', 2.5),
  cardio('cardio-loopband', 'Loopband', 'wandelen'),
  cardio('cardio-hardlopen', 'Hardlopen', 'hardlopen'),
  cardio('cardio-fiets', 'Fiets', 'fietsen'),
  cardio('cardio-roeier', 'Roeier', 'roeien'),
  cardio('cardio-crosstrainer', 'Crosstrainer', 'crosstrainer'),
  cardio('cardio-stairmaster', 'Stairmaster', 'traplopen'),
  cardio('cardio-zwemmen', 'Zwemmen', 'zwemmen'),
];

const item = (exerciseId: string, sets: number, reps: number, weightKg: number) => ({ exerciseId, sets, reps, weightKg });

export const seedRoutines: Routine[] = [
  {
    id: 'push-a', name: 'Push A', weekday: 4, restSec: 120,
    items: [
      item('bankdrukken', 4, 8, 70),
      item('schouderdrukken', 3, 10, 40),
      item('incline-dumbbell-press', 3, 10, 24),
      item('triceps-pushdown', 3, 12, 25),
    ],
  },
  {
    id: 'push-b', name: 'Push B', weekday: 1, restSec: 120,
    items: [
      item('bankdrukken', 3, 6, 70),
      item('military-press', 3, 8, 45),
      item('dips', 3, 10, 0),
      item('zijwaarts-heffen', 3, 12, 10),
    ],
  },
  {
    id: 'pull-a', name: 'Pull A', weekday: 2, restSec: 120,
    items: [
      item('deadlift', 3, 5, 130),
      item('barbell-row', 3, 8, 70),
      item('lat-pulldown', 3, 10, 60),
      item('barbell-curl', 3, 10, 30),
    ],
  },
  {
    id: 'legs-a', name: 'Legs A', weekday: 3, restSec: 150,
    items: [
      item('squat', 3, 5, 100),
      item('romanian-deadlift', 3, 8, 80),
      item('beenpers', 3, 10, 160),
      item('kuitheffen', 3, 12, 60),
    ],
  },
];
