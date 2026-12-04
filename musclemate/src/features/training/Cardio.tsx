import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useBody, useTraining } from '@/data';
import { CARDIO, cardioKcal, cardioLabel, cardioWeek, FALLBACK_WEIGHT_KG, INTENSITIES } from '@/domain/cardio';
import { addDays, sinceNl } from '@/domain/dates';
import { kg, nl, parseDecimal } from '@/domain/format';
import type { CardioKind, CardioSession, Intensity } from '@/domain/types';
import { latestEntry } from '@/domain/weight';
import { colors, space } from '@/theme/tokens';
import { Button, Chip, Cond, Field, Header, Screen, Tap, Txt, useFreshNow } from '@/ui';

import { parseWhole } from '../instellingen/numbers';
import { KeyboardView } from '../voeding/KeyboardView';
import { cardioWeekText } from './cardioText';

const MAX_MINUTES = 600;
const MAX_KM = 500;
const MAX_KCAL = 10000;
const RECENT = 20;
const DAYS = ['Vandaag', 'Gisteren'];

/**
 * Cardio loggen: soort, intensiteit en duur. De app schat de kcal uit je gewicht; wie het van een hartslagmeter of het
 * apparaat weet vult ze zelf in. Daaronder het logboek, nieuwste eerst.
 */
export function Cardio() {
  const sessions = useTraining((s) => s.cardio);
  const addCardio = useTraining((s) => s.addCardio);
  const removeCardio = useTraining((s) => s.removeCardio);
  const weights = useBody((s) => s.weights);
  const now = useFreshNow();

  const [kind, setKind] = useState<CardioKind>(() => sessions[sessions.length - 1]?.kind ?? 'wandelen');
  const [intensity, setIntensity] = useState<Intensity>('gemiddeld');
  const [daysAgo, setDaysAgo] = useState(0);
  const [minutes, setMinutes] = useState('');
  const [distance, setDistance] = useState('');
  const [kcal, setKcal] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  const measured = latestEntry(weights)?.weightKg;
  const weightKg = measured ?? FALLBACK_WEIGHT_KG;
  const min = parseWhole(minutes);
  const estimate = min !== null && min >= 1 && min <= MAX_MINUTES ? cardioKcal(kind, intensity, min, weightKg) : null;
  const recent = [...sessions].reverse().slice(0, RECENT);

  // Een melding hoort bij de invoer van toen: na een aanpassing klopt ze niet meer.
  const edit =
    <T,>(set: (v: T) => void) =>
    (v: T) => {
      setError(null);
      set(v);
    };

  const save = () => {
    if (estimate === null || min === null) return setError(`Vul de duur in minuten in, van 1 tot ${MAX_MINUTES}`);
    const km = distance.trim() === '' ? undefined : parseDecimal(distance);
    if (km === null || (km !== undefined && (km <= 0 || km > MAX_KM))) {
      return setError('Vul de afstand in kilometers in, of laat het veld leeg');
    }
    const typed = kcal.trim() === '' ? undefined : parseWhole(kcal);
    if (typed === null || (typed !== undefined && (typed < 1 || typed > MAX_KCAL))) {
      return setError('Vul de kcal in als heel getal, of laat het veld leeg');
    }
    // Gisteren krijgt hetzelfde uur als nu: het gaat om de dag.
    const at = daysAgo === 0 ? new Date() : addDays(new Date(), -daysAgo);
    addCardio({ at: at.toISOString(), kind, intensity, minutes: min, ...(km !== undefined ? { distanceKm: km } : {}), kcal: typed ?? estimate });
    setMinutes('');
    setDistance('');
    setKcal('');
    setDaysAgo(0);
    setError(null);
  };

  return (
    <KeyboardView>
      <Screen scroll>
        <Header back={{ label: 'Training', href: '/training' }} />
        <View style={styles.title}>
          <Cond size={40} accessibilityRole="header">
            Cardio
          </Cond>
          <Txt muted size={16}>
            {cardioWeekText(cardioWeek(sessions, now))}
          </Txt>
        </View>

        <View style={styles.section}>
          <Txt muted size={15} accessibilityRole="header" style={styles.sectionTitle}>
            Soort
          </Txt>
          <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="Soort">
            {CARDIO.map((c) => (
              <Chip key={c.kind} label={c.label} selected={c.kind === kind} onPress={() => edit(setKind)(c.kind)} />
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <Txt muted size={15} accessibilityRole="header" style={styles.sectionTitle}>
            Intensiteit
          </Txt>
          <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="Intensiteit">
            {INTENSITIES.map((i) => (
              <Chip key={i.intensity} label={i.label} selected={i.intensity === intensity} onPress={() => edit(setIntensity)(i.intensity)} />
            ))}
          </View>
        </View>

        <View style={styles.form}>
          <Field label="Minuten" value={minutes} onChange={edit(setMinutes)} keyboard="number-pad" />
          <Field label="Afstand in km (mag leeg)" value={distance} onChange={edit(setDistance)} />
          <Field
            label="Kcal (mag leeg)"
            value={kcal}
            onChange={edit(setKcal)}
            keyboard="number-pad"
            placeholder={estimate !== null ? `Schatting ${nl(estimate)}` : 'De app schat ze'}
          />
          <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="Dag">
            {DAYS.map((label, i) => (
              <Chip key={label} label={label} selected={daysAgo === i} onPress={() => setDaysAgo(i)} />
            ))}
          </View>
          {error ? (
            <Txt size={15} style={styles.error} accessibilityRole="alert">
              {error}
            </Txt>
          ) : null}
          <Button title="Cardio opslaan" onPress={save} />
          <Txt muted size={14} style={styles.note}>
            {measured !== undefined
              ? `De schatting rekent met je laatste gewicht, ${kg(measured)}.`
              : `De schatting rekent met ${FALLBACK_WEIGHT_KG} kg tot je je gewicht hebt ingevoerd.`}
          </Txt>
        </View>

        {recent.length > 0 ? (
          <View style={styles.section}>
            <Txt muted size={15} accessibilityRole="header" style={styles.sectionTitle}>
              Logboek
            </Txt>
            {recent.map((s) => (
              <Entry
                key={s.id}
                session={s}
                now={now}
                open={openId === s.id}
                onToggle={() => setOpenId(openId === s.id ? null : s.id)}
                onRemove={() => removeCardio(s.id)}
              />
            ))}
          </View>
        ) : null}
      </Screen>
    </KeyboardView>
  );
}

function Entry({
  session,
  now,
  open,
  onToggle,
  onRemove,
}: {
  session: CardioSession;
  now: Date;
  open: boolean;
  onToggle: () => void;
  onRemove: () => void;
}) {
  const label = cardioLabel(session.kind);
  const intensity = INTENSITIES.find((i) => i.intensity === session.intensity)?.label ?? '';
  const detail = session.distanceKm !== undefined ? `${intensity}, ${nl(session.distanceKm, 1)} km` : intensity;
  return (
    <View style={styles.entry}>
      <Tap
        onPress={onToggle}
        accessibilityLabel={`${label}, ${session.minutes} minuten, ${nl(session.kcal)} kcal`}
        accessibilityState={{ expanded: open }}
        style={styles.entryRow}
      >
        <View style={styles.entryText}>
          <Txt numberOfLines={1}>{label}</Txt>
          <Txt muted size={14} numberOfLines={1}>
            {sinceNl(new Date(session.at), now)}
          </Txt>
        </View>
        <Txt muted>{`${session.minutes} min`}</Txt>
        <Cond size={22} weight={600} style={styles.kcal}>
          {nl(session.kcal)}
        </Cond>
      </Tap>
      {open ? (
        <View style={styles.detail}>
          <Txt muted size={14}>
            {detail}
          </Txt>
          <Button title="Verwijderen" variant="text" onPress={onRemove} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  title: { paddingTop: space.xs, rowGap: 2 },
  section: { paddingTop: space.lg },
  sectionTitle: { paddingBottom: space.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  form: { paddingTop: space.lg, rowGap: space.md },
  error: { color: colors.yellow },
  note: { lineHeight: 20 },
  entry: { borderTopWidth: 1, borderTopColor: colors.line },
  entryRow: { minHeight: 56, flexDirection: 'row', alignItems: 'center', columnGap: space.md },
  entryText: { flex: 1, minWidth: 0 },
  kcal: { minWidth: 48, textAlign: 'right' },
  detail: { paddingBottom: space.sm, alignItems: 'flex-start' },
});
