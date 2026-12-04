import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { newId, useSettings, useTraining } from '@/data';
import { DEFAULT_CARDIO_MIN } from '@/domain/cardio';
import { bestSet } from '@/domain/strength';
import type { Equipment, Exercise, Muscle } from '@/domain/types';
import { colors, fonts, space } from '@/theme/tokens';
import { Button, EmptyState, Header, Screen, Tap, Toggle, Txt } from '@/ui';

import { previousSessionSets } from './session';
import { weightText } from './text';

const MUSCLES: { key: Muscle; label: string }[] = [
  { key: 'borst', label: 'Borst' },
  { key: 'rug', label: 'Rug' },
  { key: 'benen', label: 'Benen' },
  { key: 'schouders', label: 'Schouders' },
  { key: 'armen', label: 'Armen' },
  { key: 'core', label: 'Core' },
  { key: 'cardio', label: 'Cardio' },
];

const EQUIPMENT: { key: Equipment; label: string; incrementKg: number }[] = [
  { key: 'barbell', label: 'Stang', incrementKg: 2.5 },
  { key: 'dumbbell', label: 'Dumbbell', incrementKg: 2 },
  { key: 'machine', label: 'Machine', incrementKg: 2.5 },
  { key: 'lichaamsgewicht', label: 'Eigen gewicht', incrementKg: 0 },
];

/**
 * B-Oefeningen: oefening zoeken of per spiergroep kiezen. Geopend vanuit een schema (?schema=id) voegt + de
 * oefening aan dat schema toe; zoeken kijkt over alle spiergroepen.
 */
export function OefeningKiezen() {
  const { schema } = useLocalSearchParams<{ schema?: string }>();
  const exercises = useTraining((s) => s.exercises);
  const workouts = useTraining((s) => s.workouts);
  const routine = useTraining((s) => (schema ? s.routines.find((r) => r.id === schema) : undefined));
  const saveRoutine = useTraining((s) => s.saveRoutine);
  const addExercise = useTraining((s) => s.addExercise);
  const barKg = useSettings((s) => s.settings.barKg);
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState<Muscle>('borst');
  const [creating, setCreating] = useState(false);

  const q = query.trim().toLowerCase();
  const visible = q ? exercises.filter((e) => e.name.toLowerCase().includes(q)) : exercises.filter((e) => e.muscle === muscle);

  const back = () => {
    if (router.canGoBack()) router.back();
    else router.replace(routine ? { pathname: '/training/schema/[id]', params: { id: routine.id } } : '/training');
  };

  const addToRoutine = (exercise: Exercise) => {
    if (!routine) return;
    if (exercise.muscle === 'cardio') {
      // Cardio is één blok met een duur, zonder sets of gewicht.
      const item = { exerciseId: exercise.id, sets: 1, reps: 0, weightKg: 0, minutes: DEFAULT_CARDIO_MIN };
      saveRoutine({ ...routine, items: [...routine.items, item] });
      back();
      return;
    }
    const last = bestSet(previousSessionSets(workouts, exercise.id));
    const weightKg = last?.weightKg ?? (exercise.equipment === 'barbell' ? barKg : 0);
    saveRoutine({ ...routine, items: [...routine.items, { exerciseId: exercise.id, sets: 3, reps: last?.reps ?? 10, weightKg }] });
    back();
  };

  const lastText = (exercise: Exercise) => {
    if (exercise.muscle === 'cardio') {
      const block = previousSessionSets(workouts, exercise.id).find((s) => s.cardio)?.cardio;
      return block ? `laatst ${block.minutes} min` : 'nog niet gedaan';
    }
    const last = bestSet(previousSessionSets(workouts, exercise.id));
    if (!last) return 'nog niet gedaan';
    return last.weightKg === 0 ? `laatst ${last.reps} herhalingen` : `laatst ${weightText(last.weightKg)} × ${last.reps}`;
  };

  return (
    <Screen scroll>
      <Header close={routine ? `/training/schema/${routine.id}` : '/training'} title="Oefening kiezen" />

      <View style={styles.search}>
        <Svg width={22} height={22} viewBox="0 0 24 24">
          <Circle cx={11} cy={11} r={6.5} stroke={colors.muted} strokeWidth={2} fill="none" />
          <Path d="M16 16l4.5 4.5" stroke={colors.muted} strokeWidth={2} strokeLinecap="round" />
        </Svg>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Zoek oefening"
          placeholderTextColor={colors.muted}
          accessibilityLabel="Zoek oefening"
          inputMode="search"
          returnKeyType="search"
          style={styles.searchInput}
        />
      </View>

      <MuscleRow
        selected={q ? null : muscle}
        onSelect={(m) => {
          setMuscle(m);
          setQuery('');
        }}
      />

      <View style={styles.list}>
        {visible.length === 0 ? (
          <EmptyState
            title="Geen oefeningen gevonden"
            hint={q ? 'Probeer een andere zoekterm, of maak een eigen oefening.' : 'Er staan nog geen oefeningen in deze spiergroep.'}
          />
        ) : (
          visible.map((exercise) => (
            <View key={exercise.id} style={styles.row}>
              <Tap href={`/training/oefening/${exercise.id}`} style={styles.rowText}>
                <Txt style={styles.lh}>{exercise.name}</Txt>
                <Txt muted size={14}>
                  {lastText(exercise)}
                </Txt>
              </Tap>
              {routine ? (
                <Tap onPress={() => addToRoutine(exercise)} accessibilityLabel={`${exercise.name} toevoegen`} style={styles.add}>
                  <Svg width={20} height={20} viewBox="0 0 24 24">
                    <Path d="M12 5v14M5 12h14" stroke={colors.text} strokeWidth={2.2} strokeLinecap="round" />
                  </Svg>
                </Tap>
              ) : null}
            </View>
          ))
        )}
      </View>

      <View style={styles.fill} />
      {creating ? (
        <NewExercise
          initialMuscle={muscle}
          onCancel={() => setCreating(false)}
          onSave={(exercise) => {
            addExercise(exercise);
            setCreating(false);
            if (routine) addToRoutine(exercise);
            else {
              setMuscle(exercise.muscle);
              setQuery('');
            }
          }}
        />
      ) : (
        <View style={styles.footer}>
          <Button title="Eigen oefening maken" variant="secondary" onPress={() => setCreating(true)} />
        </View>
      )}
    </Screen>
  );
}

function MuscleRow({ selected, onSelect }: { selected: Muscle | null; onSelect: (m: Muscle) => void }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityLabel="Spiergroep"
      style={styles.musclesScroll}
      contentContainerStyle={styles.muscles}
    >
      {MUSCLES.map((m) => (
        <Toggle key={m.key} label={m.label} selected={selected === m.key} onPress={() => onSelect(m.key)} />
      ))}
    </ScrollView>
  );
}

function NewExercise({
  initialMuscle,
  onSave,
  onCancel,
}: {
  initialMuscle: Muscle;
  onSave: (e: Exercise) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState('');
  const [muscle, setMuscle] = useState<Muscle>(initialMuscle);
  const [equipment, setEquipment] = useState<Equipment>('dumbbell');
  const trimmed = name.trim();

  return (
    <View style={styles.form}>
      <Txt muted size={15} accessibilityRole="header">
        Eigen oefening
      </Txt>
      <TextInput
        value={name}
        onChangeText={setName}
        placeholder="Naam van de oefening"
        placeholderTextColor={colors.muted}
        accessibilityLabel="Naam van de oefening"
        autoFocus
        style={styles.nameInput}
      />
      <MuscleRow selected={muscle} onSelect={setMuscle} />
      {muscle !== 'cardio' ? (
        <View style={styles.wrap}>
          {EQUIPMENT.map((e) => (
            <Toggle key={e.key} label={e.label} selected={equipment === e.key} onPress={() => setEquipment(e.key)} />
          ))}
        </View>
      ) : null}
      <Button
        title="Oefening opslaan"
        disabled={!trimmed}
        onPress={() =>
          onSave(
            muscle === 'cardio'
              ? { id: `eigen-${newId()}`, name: trimmed, muscle, equipment: 'machine', incrementKg: 0, custom: true, cardioKind: 'anders' }
              : {
                  id: `eigen-${newId()}`,
                  name: trimmed,
                  muscle,
                  equipment,
                  incrementKg: EQUIPMENT.find((e) => e.key === equipment)!.incrementKg,
                  custom: true,
                },
          )
        }
      />
      <View style={styles.center}>
        <Button title="Annuleren" variant="text" onPress={onCancel} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  search: {
    marginTop: space.sm,
    height: 52,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: colors.raised,
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: 10,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    height: 52,
    padding: 0,
    color: colors.text,
    fontFamily: fonts.body[400],
    fontSize: 17,
  },
  musclesScroll: { marginTop: space.md, flexGrow: 0 },
  muscles: { columnGap: 6 },
  list: { paddingTop: space.md },
  row: {
    minHeight: 56,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: space.md,
  },
  rowText: { flexShrink: 1, minHeight: space.touch, justifyContent: 'center' },
  lh: { lineHeight: 22 },
  add: {
    width: space.touch,
    height: space.touch,
    borderRadius: 22,
    backgroundColor: colors.raised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fill: { flex: 1, minHeight: space.lg },
  footer: { paddingBottom: space.lg },
  form: { paddingBottom: space.lg, rowGap: space.md, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: space.md },
  nameInput: {
    height: 52,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: colors.raised,
    color: colors.text,
    fontFamily: fonts.body[400],
    fontSize: 17,
  },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  center: { alignItems: 'center' },
});
