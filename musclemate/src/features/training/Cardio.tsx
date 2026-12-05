import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { newId, useBody, useSettings, useTraining } from '@/data';
import { CARDIO, cardioEntries, cardioKcal, cardioLabel, cardioWeek, FALLBACK_WEIGHT_KG, INTENSITIES } from '@/domain/cardio';
import { addDays, sinceNl } from '@/domain/dates';
import { kg, nl, parseDecimal } from '@/domain/format';
import type { RidePoint } from '@/domain/ride';
import type { CardioKind, CardioSession, Intensity, Ride } from '@/domain/types';
import { latestEntry } from '@/domain/weight';
import { colors, space } from '@/theme/tokens';
import { Button, Chip, Cond, Field, Header, ProgressBar, Screen, Tap, Toggle, Txt, useFreshNow } from '@/ui';

import { NumberRow } from '../instellingen/NumberRow';
import { parseWhole } from '../instellingen/numbers';
import { KeyboardView } from '../voeding/KeyboardView';
import { RitWaarden } from '../rit/RitWaarden';
import { RouteMap } from '../rit/RouteMap';
import { Tussentijden } from '../rit/Tussentijden';
import { useRoute } from '../rit/useRoute';
import { AgendaRitten } from './AgendaRitten';
import { cardioGoalText } from './cardioText';

const MAX_MINUTES = 600;
const MAX_KM = 500;
const MAX_KCAL = 10000;
const MAX_GOAL_MIN = 2000;
const RECENT = 20;
const DAYS = ['Vandaag', 'Gisteren'];

/**
 * Cardio buiten een training: een rit naar je werk, een rondje hardlopen. Vaste ritten log je met één tik. Een korte
 * rit staat los van het weekdoel, maar telt wel mee in je verbruik. Cardio binnen een training log je in de training
 * zelf; die minuten staan hier al in de stand van de week.
 */
export function Cardio() {
  const sessions = useTraining((s) => s.cardio);
  const rides = useTraining((s) => s.rides);
  const workouts = useTraining((s) => s.workouts);
  const active = useTraining((s) => s.active);
  const addCardio = useTraining((s) => s.addCardio);
  const removeCardio = useTraining((s) => s.removeCardio);
  const saveRide = useTraining((s) => s.saveRide);
  const deleteRide = useTraining((s) => s.deleteRide);
  const goalMin = useSettings((s) => s.settings.cardioGoalMin);
  const update = useSettings((s) => s.update);
  const weights = useBody((s) => s.weights);
  const now = useFreshNow();

  const [kind, setKind] = useState<CardioKind>(() => sessions[sessions.length - 1]?.kind ?? 'fietsen');
  const [intensity, setIntensity] = useState<Intensity>('gemiddeld');
  const [daysAgo, setDaysAgo] = useState(0);
  const [minutes, setMinutes] = useState('');
  const [distance, setDistance] = useState('');
  const [kcal, setKcal] = useState('');
  const [name, setName] = useState('');
  const [counts, setCounts] = useState(true);
  const [keep, setKeep] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [managing, setManaging] = useState(false);
  // De rit die net met één tik is gelogd: die tik is terug te draaien.
  const [quick, setQuick] = useState<{ id: string; text: string } | null>(null);

  const measured = latestEntry(weights)?.weightKg;
  const weightKg = measured ?? FALLBACK_WEIGHT_KG;
  const min = parseWhole(minutes);
  const estimate = min !== null && min >= 1 && min <= MAX_MINUTES ? cardioKcal(kind, intensity, min, weightKg) : null;
  const recent = [...sessions].reverse().slice(0, RECENT);
  const week = cardioWeek(cardioEntries(active ? [...workouts, active] : workouts, sessions), now);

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
    const label = name.trim();
    if (keep && !label) return setError('Geef de vaste rit een naam');
    // Gisteren krijgt hetzelfde uur als nu: het gaat om de dag.
    const at = daysAgo === 0 ? new Date() : addDays(new Date(), -daysAgo);
    addCardio({
      at: at.toISOString(),
      kind,
      intensity,
      minutes: min,
      ...(km !== undefined ? { distanceKm: km } : {}),
      kcal: typed ?? estimate,
      ...(label ? { name: label } : {}),
      ...(counts ? {} : { counts: false }),
    });
    if (keep) saveRide({ id: newId(), name: label, kind, intensity, minutes: min, counts });
    setMinutes('');
    setDistance('');
    setKcal('');
    setName('');
    setKeep(false);
    setDaysAgo(0);
    setError(null);
    setQuick(null);
  };

  const logRide = (ride: Ride) => {
    const id = newId();
    addCardio({
      id,
      at: new Date().toISOString(),
      kind: ride.kind,
      intensity: ride.intensity,
      minutes: ride.minutes,
      kcal: cardioKcal(ride.kind, ride.intensity, ride.minutes, weightKg),
      name: ride.name,
      ...(ride.counts ? {} : { counts: false }),
    });
    setQuick({ id, text: `${ride.name} gelogd, ${ride.minutes} min` });
  };

  return (
    <KeyboardView>
      <Screen scroll>
        <Header back={{ label: 'Training', href: '/training' }} />
        <View style={styles.title}>
          <Cond size={40} accessibilityRole="header">
            Cardio
          </Cond>
          <Txt size={18}>{`${cardioGoalText(week, goalMin)} deze week`}</Txt>
          {goalMin > 0 ? <ProgressBar value={week.minutes / goalMin} /> : null}
          {week.otherMinutes > 0 ? (
            <Txt muted size={15}>
              {`Korte ritten: ${nl(week.otherMinutes)} min, los van je weekdoel`}
            </Txt>
          ) : null}
        </View>

        {rides.length > 0 ? (
          <View style={styles.section}>
            <View style={styles.sectionHead}>
              <Txt muted size={15} accessibilityRole="header">
                Vaste ritten
              </Txt>
              <Tap onPress={() => setManaging((m) => !m)} style={styles.link}>
                <Txt size={15} weight={500} style={styles.underline}>
                  {managing ? 'Klaar' : 'Beheer'}
                </Txt>
              </Tap>
            </View>
            {rides.map((ride) => (
              <RideRow key={ride.id} ride={ride} managing={managing} onLog={() => logRide(ride)} onRemove={() => deleteRide(ride.id)} />
            ))}
            {quick ? (
              <View style={styles.quick} accessibilityRole="alert">
                <Txt size={15} style={styles.shrink}>
                  {quick.text}
                </Txt>
                <Button
                  title="Ongedaan maken"
                  variant="text"
                  onPress={() => {
                    removeCardio(quick.id);
                    setQuick(null);
                  }}
                />
              </View>
            ) : null}
          </View>
        ) : null}

        <AgendaRitten />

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
          <Field label="Naam (mag leeg)" value={name} onChange={edit(setName)} keyboard="default" placeholder="Bijvoorbeeld Naar werk" />
          <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="Meetellen">
            <Chip label="Telt mee voor weekdoel" selected={counts} onPress={() => setCounts(true)} />
            <Chip label="Korte rit" selected={!counts} onPress={() => setCounts(false)} />
          </View>
          <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="Dag">
            {DAYS.map((label, i) => (
              <Chip key={label} label={label} selected={daysAgo === i} onPress={() => setDaysAgo(i)} />
            ))}
          </View>
          <View style={styles.keep}>
            <Toggle label="Bewaar als vaste rit" selected={keep} onPress={() => edit(setKeep)(!keep)} />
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

        <View style={styles.section}>
          <NumberRow
            mutedLabel
            label="Weekdoel"
            unit="min"
            inputMode="numeric"
            value={String(goalMin)}
            error={`Vul 0 tot ${nl(MAX_GOAL_MIN)} minuten in`}
            onCommit={(text) => {
              const n = parseWhole(text);
              if (n === null || n < 0 || n > MAX_GOAL_MIN) return false;
              update({ cardioGoalMin: n });
              return true;
            }}
          />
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
                onRemove={() => {
                  removeCardio(s.id);
                  if (quick?.id === s.id) setQuick(null);
                }}
              />
            ))}
          </View>
        ) : null}
      </Screen>
    </KeyboardView>
  );
}

function RideRow({ ride, managing, onLog, onRemove }: { ride: Ride; managing: boolean; onLog: () => void; onRemove: () => void }) {
  const detail = `${cardioLabel(ride.kind)}, ${ride.counts ? 'telt mee' : 'korte rit'}`;
  const text = (
    <View style={styles.entryText}>
      <Txt numberOfLines={1}>{ride.name}</Txt>
      <Txt muted size={14} numberOfLines={1}>
        {detail}
      </Txt>
    </View>
  );
  if (managing) {
    return (
      <View style={[styles.entry, styles.entryRow]}>
        {text}
        <Button title="Verwijderen" variant="text" onPress={onRemove} />
      </View>
    );
  }
  return (
    <View style={styles.entry}>
      <Tap onPress={onLog} accessibilityLabel={`${ride.name} loggen, ${ride.minutes} minuten`} style={styles.entryRow}>
        {text}
        <Cond size={22} weight={600}>{`${ride.minutes} min`}</Cond>
      </Tap>
    </View>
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
  const label = session.name ?? cardioLabel(session.kind);
  const intensity = INTENSITIES.find((i) => i.intensity === session.intensity)?.label ?? '';
  const detail = [
    ...(session.name ? [cardioLabel(session.kind)] : []),
    intensity,
    ...(session.distanceKm !== undefined ? [`${nl(session.distanceKm, 1)} km`] : []),
    ...(session.counts === false ? ['korte rit'] : []),
  ].join(', ');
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
          {session.routeId !== undefined ? <RitDetail session={session} /> : null}
          <Button title="Verwijderen" variant="text" onPress={onRemove} />
        </View>
      ) : null}
    </View>
  );
}

const EMPTY: RidePoint[] = [];

/** Kaart, waarden en tussentijden van een opgeslagen rit; van een oude sessie alleen wat er bewaard is. */
function RitDetail({ session }: { session: CardioSession }) {
  const route = useRoute(session.routeId);
  const { movingSec, distanceKm, splits } = session;
  const full = movingSec !== undefined && distanceKm !== undefined;
  const avgKmh = full && movingSec > 0 ? distanceKm / (movingSec / 3600) : 0;
  return (
    <View style={styles.ride}>
      {route === null ? null : <RouteMap points={route === 'laden' ? EMPTY : route} live={false} style={styles.map} />}
      {full ? (
        <RitWaarden
          distanceKm={distanceKm}
          movingSec={movingSec}
          stoppedSec={session.stoppedSec ?? 0}
          avgKmh={avgKmh}
          maxKmh={session.maxKmh ?? 0}
        />
      ) : null}
      {full && splits ? <Tussentijden splits={splits} avgKmh={avgKmh} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  title: { paddingTop: space.xs, rowGap: space.sm },
  section: { paddingTop: space.lg },
  sectionTitle: { paddingBottom: space.sm },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  link: { minHeight: space.touch, justifyContent: 'center' },
  underline: { textDecorationLine: 'underline' },
  shrink: { flexShrink: 1 },
  quick: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', columnGap: space.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  form: { paddingTop: space.lg, rowGap: space.md },
  keep: { alignSelf: 'flex-start' },
  error: { color: colors.yellow },
  note: { lineHeight: 20 },
  entry: { borderTopWidth: 1, borderTopColor: colors.line },
  entryRow: { minHeight: 56, flexDirection: 'row', alignItems: 'center', columnGap: space.md },
  entryText: { flex: 1, minWidth: 0 },
  kcal: { minWidth: 48, textAlign: 'right' },
  detail: { paddingBottom: space.sm, alignItems: 'flex-start' },
  ride: { alignSelf: 'stretch', rowGap: space.lg, paddingVertical: space.md },
  map: { height: 200, borderRadius: 10 },
});
