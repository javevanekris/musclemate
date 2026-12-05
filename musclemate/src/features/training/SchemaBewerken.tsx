import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useSettings, useTraining } from '@/data';
import { applyDays } from '@/domain/agenda';
import { DEFAULT_CARDIO_MIN, isCardioItem } from '@/domain/cardio';
import { decimal, parseDecimal } from '@/domain/format';
import type { Exercise, Routine, RoutineItem } from '@/domain/types';
import { colors, fonts, space } from '@/theme/tokens';
import { Button, Cond, EmptyState, Header, Row, Screen, Stepper, Tap, Toggle, Txt } from '@/ui';

import { restSecFor } from './session';
import { clock, routineDay, routineSummary } from './text';

type Field = 'sets' | 'reps' | 'weightKg' | 'minutes';
type Editing = { index: number; field: Field } | null;

const DAY_LABELS = ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'];
const REST_STEP = 15;
const REST_MIN = 15;
const REST_MAX = 600;
const CARDIO_STEP = 5;
const CARDIO_MAX = 240;
const STRENGTH_FIELDS: Field[] = ['sets', 'reps', 'weightKg'];
const CARDIO_FIELDS: Field[] = ['minutes'];
const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * B-SchemaDetail: naam, trainingsdag en oefeningen van een schema. Elke wijziging wordt meteen bewaard;
 * Klaar gaat alleen terug.
 */
export function SchemaBewerken() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const routine = useTraining((s) => s.routines.find((r) => r.id === id));
  const exercises = useTraining((s) => s.exercises);
  const saveRoutine = useTraining((s) => s.saveRoutine);
  const deleteRoutine = useTraining((s) => s.deleteRoutine);
  const settingsRestSec = useSettings((s) => s.settings.restSec);
  const [editing, setEditing] = useState<Editing>(null);
  const [editingRest, setEditingRest] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const back = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/training');
  };

  if (!routine) {
    return (
      <Screen>
        <Header back={{ label: 'Training', href: '/training' }} />
        <EmptyState
          title="Schema niet gevonden"
          hint="Dit schema bestaat niet (meer)."
          action={{ title: 'Naar training', href: '/training' }}
        />
      </Screen>
    );
  }

  const save = (patch: Partial<Routine>) => saveRoutine({ ...routine, ...patch });
  // Een dag heeft één schema: wie de gekozen dag had, verliest hem (dezelfde regel als bij de agenda).
  const chooseDay = (weekday: Routine['weekday']) => {
    if (weekday === null) return save({ weekday });
    const routines = useTraining.getState().routines;
    applyDays(routines, [{ routineId: routine.id, to: weekday }])
      .filter((r, i) => r.weekday !== routines[i].weekday)
      .forEach(saveRoutine);
  };
  const setItem = (index: number, patch: Partial<RoutineItem>) =>
    save({ items: routine.items.map((item, i) => (i === index ? { ...item, ...patch } : item)) });
  const moveUp = (index: number) => {
    if (index === 0) return;
    const items = [...routine.items];
    [items[index - 1], items[index]] = [items[index], items[index - 1]];
    setEditing(null);
    save({ items });
  };
  const remove = (index: number) => {
    setEditing(null);
    save({ items: routine.items.filter((_, i) => i !== index) });
  };

  const restSec = restSecFor(routine, settingsRestSec);
  const setRest = (sec: number) => save({ restSec: Math.min(REST_MAX, Math.max(REST_MIN, sec)) });

  return (
    <Screen scroll>
      <Header
        back={{ label: 'Training', href: '/training' }}
        right={
          <Tap onPress={back} style={styles.done}>
            <Txt weight={600}>Klaar</Txt>
          </Tap>
        }
      />
      <TextInput
        value={routine.name}
        onChangeText={(name) => save({ name })}
        onBlur={() => {
          if (!routine.name.trim()) save({ name: 'Nieuw schema' });
        }}
        accessibilityLabel="Naam van het schema"
        placeholder="Naam van het schema"
        placeholderTextColor={colors.muted}
        returnKeyType="done"
        style={styles.name}
      />
      <Txt muted size={16} style={styles.sub}>
        {routine.items.length ? routineSummary(routine, restSec) : 'Nog geen oefeningen'}
      </Txt>

      <View style={styles.days} accessibilityRole="radiogroup" accessibilityLabel="Trainingsdag">
        {DAY_LABELS.map((label, i) => {
          const day = (i + 1) as Routine['weekday'];
          const selected = routine.weekday === day;
          return (
            <View key={label} style={styles.day}>
              <Toggle
                label={label}
                accessibilityLabel={routineDay(i + 1)}
                selected={selected}
                onPress={() => chooseDay(selected ? null : day)}
              />
            </View>
          );
        })}
      </View>

      <View style={styles.items}>
        {routine.items.map((item, index) => (
          <ItemEditor
            key={`${item.exerciseId}-${index}`}
            item={item}
            exercise={exercises.find((e) => e.id === item.exerciseId)}
            editing={editing?.index === index ? editing.field : null}
            onSelect={(field) => {
              setEditingRest(false);
              setEditing(editing?.index === index && editing.field === field ? null : { index, field });
            }}
            onChange={(patch) => setItem(index, patch)}
            onMoveUp={index > 0 ? () => moveUp(index) : undefined}
            onRemove={() => remove(index)}
          />
        ))}
        <Row
          label="Rust tussen sets"
          value={clock(restSec)}
          onPress={() => {
            setEditing(null);
            setEditingRest((open) => !open);
          }}
        />
        {editingRest ? (
          <View style={styles.stepper}>
            <Stepper
              label="Rust"
              value={clock(restSec)}
              minusLabel={`−${REST_STEP} s`}
              plusLabel={`+${REST_STEP} s`}
              onMinus={() => setRest(restSec - REST_STEP)}
              onPlus={() => setRest(restSec + REST_STEP)}
              size={64}
            />
          </View>
        ) : null}
      </View>

      <View style={styles.actions}>
        <Button
          title="Oefening toevoegen"
          variant="secondary"
          onPress={() => router.push({ pathname: '/training/oefeningen', params: { schema: routine.id } })}
        />
        <View style={styles.center}>
          <Tap
            onPress={() => {
              if (!confirmDelete) {
                setConfirmDelete(true);
                return;
              }
              back();
              deleteRoutine(routine.id);
            }}
            style={styles.delete}
          >
            <Txt muted={!confirmDelete} size={15} style={styles.underline}>
              {confirmDelete ? 'Tik nogmaals om te verwijderen' : 'Schema verwijderen'}
            </Txt>
          </Tap>
        </View>
      </View>
    </Screen>
  );
}

const FIELD_LABEL: Record<Field, string> = { sets: 'Sets', reps: 'Herhalingen', weightKg: 'Gewicht', minutes: 'Minuten' };

function fieldText(field: Field, item: RoutineItem): string {
  if (field === 'minutes') return `${item.minutes ?? DEFAULT_CARDIO_MIN} min`;
  if (field === 'sets') return `${item.sets} ${item.sets === 1 ? 'set' : 'sets'}`;
  if (field === 'reps') return `${item.reps} herh.`;
  return item.weightKg === 0 ? 'eigen gewicht' : `${decimal(item.weightKg)} kg`;
}

function fieldSpoken(field: Field, item: RoutineItem): string {
  if (field === 'minutes') return `${item.minutes ?? DEFAULT_CARDIO_MIN} minuten`;
  if (field === 'reps') return `${item.reps} herhalingen`;
  return fieldText(field, item);
}

function ItemEditor({
  item,
  exercise,
  editing,
  onSelect,
  onChange,
  onMoveUp,
  onRemove,
}: {
  item: RoutineItem;
  exercise: Exercise | undefined;
  editing: Field | null;
  onSelect: (field: Field) => void;
  onChange: (patch: Partial<RoutineItem>) => void;
  onMoveUp?: () => void;
  onRemove: () => void;
}) {
  const name = exercise?.name ?? item.exerciseId;
  const step = exercise?.incrementKg || 2.5;

  const minutes = item.minutes ?? DEFAULT_CARDIO_MIN;

  const stepper = (() => {
    if (editing === 'minutes') {
      return (
        <Stepper
          label="Minuten"
          value={`${minutes} min`}
          minusLabel={`−${CARDIO_STEP}`}
          plusLabel={`+${CARDIO_STEP}`}
          onMinus={() => onChange({ minutes: Math.max(CARDIO_STEP, minutes - CARDIO_STEP) })}
          onPlus={() => onChange({ minutes: Math.min(CARDIO_MAX, minutes + CARDIO_STEP) })}
          onEdit={(t) => {
            const n = parseDecimal(t);
            if (n !== null && n >= 1 && n <= CARDIO_MAX) onChange({ minutes: Math.round(n) });
          }}
          inputMode="numeric"
          size={64}
        />
      );
    }
    if (editing === 'sets') {
      return (
        <Stepper
          label="Sets"
          value={`${item.sets} sets`}
          minusLabel="−1"
          plusLabel="+1"
          onMinus={() => onChange({ sets: Math.max(1, item.sets - 1) })}
          onPlus={() => onChange({ sets: Math.min(20, item.sets + 1) })}
          onEdit={(t) => {
            const n = parseDecimal(t);
            if (n !== null && n >= 1 && n <= 20) onChange({ sets: Math.round(n) });
          }}
          inputMode="numeric"
          size={64}
        />
      );
    }
    if (editing === 'reps') {
      return (
        <Stepper
          label="Herhalingen"
          value={`${item.reps} keer`}
          minusLabel="−1"
          plusLabel="+1"
          onMinus={() => onChange({ reps: Math.max(1, item.reps - 1) })}
          onPlus={() => onChange({ reps: Math.min(100, item.reps + 1) })}
          onEdit={(t) => {
            const n = parseDecimal(t);
            if (n !== null && n >= 1 && n <= 100) onChange({ reps: Math.round(n) });
          }}
          inputMode="numeric"
          size={64}
        />
      );
    }
    if (editing === 'weightKg') {
      return (
        <Stepper
          label="Gewicht"
          value={`${decimal(item.weightKg)} kg`}
          minusLabel={`−${decimal(step)}`}
          plusLabel={`+${decimal(step)}`}
          onMinus={() => onChange({ weightKg: Math.max(0, round2(item.weightKg - step)) })}
          onPlus={() => onChange({ weightKg: round2(item.weightKg + step) })}
          onEdit={(t) => {
            const n = parseDecimal(t);
            if (n !== null && n >= 0 && n < 1000) onChange({ weightKg: round2(n) });
          }}
          inputMode="decimal"
          size={64}
        />
      );
    }
    return null;
  })();

  return (
    <View style={styles.item}>
      <View style={styles.itemHead}>
        <Tap href={`/training/oefening/${item.exerciseId}`} style={styles.itemName}>
          <Txt weight={600} numberOfLines={1} style={styles.underline}>
            {name}
          </Txt>
        </Tap>
        <View style={styles.itemTools}>
          {onMoveUp ? (
            <IconButton label={`${name} omhoog`} path="M12 19V5M6 11l6-6 6 6" onPress={onMoveUp} />
          ) : null}
          <IconButton label={`${name} verwijderen`} path="M6 6l12 12M18 6L6 18" onPress={onRemove} />
        </View>
      </View>
      <View style={styles.fields}>
        {(isCardioItem(item) ? CARDIO_FIELDS : STRENGTH_FIELDS).map((field) => (
          <Tap
            key={field}
            onPress={() => onSelect(field)}
            accessibilityLabel={`${name}: ${fieldSpoken(field, item)}`}
            accessibilityHint={`${FIELD_LABEL[field]} aanpassen`}
            accessibilityState={{ selected: editing === field }}
            style={[styles.field, editing === field && styles.fieldSelected]}
          >
            <Cond size={22} weight={600} numberOfLines={1} style={editing === field ? styles.fieldSelectedLabel : null}>
              {fieldText(field, item)}
            </Cond>
          </Tap>
        ))}
      </View>
      {stepper ? <View style={styles.stepper}>{stepper}</View> : null}
    </View>
  );
}

function IconButton({ label, path, onPress }: { label: string; path: string; onPress: () => void }) {
  return (
    <Tap onPress={onPress} accessibilityLabel={label} style={styles.icon}>
      <Svg width={22} height={22} viewBox="0 0 24 24">
        <Path d={path} stroke={colors.muted} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </Svg>
    </Tap>
  );
}

const styles = StyleSheet.create({
  done: { height: space.touch, paddingHorizontal: space.md, justifyContent: 'center' },
  name: {
    marginTop: space.xs,
    padding: 0,
    color: colors.text,
    fontFamily: fonts.cond[700],
    fontSize: 64,
    letterSpacing: -0.5,
  },
  sub: { marginTop: space.xs },
  days: { paddingTop: 14, flexDirection: 'row', columnGap: 6 },
  day: { flex: 1, minWidth: 0 },
  items: { paddingTop: 14 },
  item: { borderTopWidth: 1, borderTopColor: colors.line, paddingBottom: space.md },
  itemHead: { minHeight: space.touch, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  itemName: { flexShrink: 1, minHeight: space.touch, justifyContent: 'center' },
  itemTools: { flexDirection: 'row' },
  icon: { width: space.touch, height: space.touch, alignItems: 'center', justifyContent: 'center' },
  fields: { flexDirection: 'row', columnGap: space.sm },
  field: {
    flex: 1,
    height: space.touch,
    borderRadius: 8,
    backgroundColor: colors.raised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fieldSelected: { backgroundColor: colors.text },
  fieldSelectedLabel: { color: colors.dark },
  stepper: { paddingTop: space.md },
  underline: { textDecorationLine: 'underline' },
  actions: { paddingTop: space.md },
  center: { alignItems: 'center', marginTop: space.xs },
  delete: { minHeight: space.touch, paddingHorizontal: space.md, justifyContent: 'center' },
});
