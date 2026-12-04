import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useBody, useSettings, useTraining } from '@/data';
import { AGENDA_DAYS, eventKey, eventMinutes, rideCandidates, type AgendaEvent } from '@/domain/agenda';
import { cardioKcal, FALLBACK_WEIGHT_KG } from '@/domain/cardio';
import { addDays, sinceNl } from '@/domain/dates';
import { latestEntry } from '@/domain/weight';
import { isArtifact } from '@/platform/target';
import { agenda } from '@/services/agenda';
import { colors, space } from '@/theme/tokens';
import { Button, Cond, Field, Tap, Txt, useFreshNow } from '@/ui';

type State = { status: 'idle' | 'loading' | 'denied' | 'failed' } | { status: 'loaded'; events: AgendaEvent[] };

/**
 * Ritjes uit de agenda van de iPhone. De app haalt de afspraken van de laatste twee weken op, toont die met het
 * zoekwoord in de titel, en jij tikt aan welke je logt: als korte fietsrit, met de dag en de duur van de afspraak.
 * Er wordt niets vanzelf gelogd, want een afspraak die niet doorging zou anders ook meetellen.
 */
export function AgendaRitten() {
  const sessions = useTraining((s) => s.cardio);
  const addCardio = useTraining((s) => s.addCardio);
  const keyword = useSettings((s) => s.settings.rideKeyword);
  const update = useSettings((s) => s.update);
  const weights = useBody((s) => s.weights);
  const now = useFreshNow();
  const [state, setState] = useState<State>({ status: 'idle' });

  if (!agenda.available || isArtifact()) return null;

  const load = async () => {
    setState({ status: 'loading' });
    const result = await agenda.events(addDays(new Date(), -AGENDA_DAYS), new Date());
    setState(result.ok ? { status: 'loaded', events: result.events } : { status: result.reason === 'geweigerd' ? 'denied' : 'failed' });
  };

  const weightKg = latestEntry(weights)?.weightKg ?? FALLBACK_WEIGHT_KG;
  const log = (e: AgendaEvent) => {
    const minutes = eventMinutes(e);
    addCardio({
      at: e.start,
      kind: 'fietsen',
      intensity: 'gemiddeld',
      minutes,
      kcal: cardioKcal('fietsen', 'gemiddeld', minutes, weightKg),
      ...(e.title.trim() ? { name: e.title.trim() } : {}),
      counts: false,
      sourceId: eventKey(e),
    });
  };

  const rides = state.status === 'loaded' ? rideCandidates(state.events, keyword, sessions, now) : [];
  const word = keyword.trim();

  return (
    <View style={styles.section}>
      <Txt muted size={15} accessibilityRole="header" style={styles.title}>
        Uit je agenda
      </Txt>
      {state.status === 'loaded' ? (
        <>
          <Field label="Zoekwoord in de titel (leeg toont alles)" value={keyword} onChange={(t) => update({ rideKeyword: t })} keyboard="default" />
          {rides.map((e) => (
            <View key={eventKey(e)} style={styles.entry}>
              <Tap onPress={() => log(e)} accessibilityLabel={`${e.title} loggen, ${eventMinutes(e)} minuten`} style={styles.row}>
                <View style={styles.text}>
                  <Txt numberOfLines={1}>{e.title.trim() || 'Afspraak zonder titel'}</Txt>
                  <Txt muted size={14} numberOfLines={1}>
                    {sinceNl(new Date(e.start), now)}
                  </Txt>
                </View>
                <Cond size={22} weight={600}>{`${eventMinutes(e)} min`}</Cond>
              </Tap>
            </View>
          ))}
          {rides.length === 0 ? (
            <Txt muted size={15} style={styles.note}>
              {word
                ? `Geen afspraken met "${word}" in de laatste ${AGENDA_DAYS} dagen die je nog niet hebt gelogd.`
                : `Geen afspraken in de laatste ${AGENDA_DAYS} dagen die je nog niet hebt gelogd.`}
            </Txt>
          ) : (
            <>
              <Txt muted size={14} style={styles.note}>
                Tik op een afspraak om hem als korte fietsrit te loggen. Hij staat daarna in het logboek.
              </Txt>
              {rides.length > 1 ? (
                <View style={styles.action}>
                  <Button title={`Log alle ${rides.length}`} variant="secondary" onPress={() => rides.forEach(log)} />
                </View>
              ) : null}
            </>
          )}
        </>
      ) : (
        <>
          {state.status === 'denied' ? (
            <Txt size={15} style={styles.error} accessibilityRole="alert">
              Geen toegang tot je agenda. Zet die aan bij Instellingen, Apps, MuscleMate, Agenda.
            </Txt>
          ) : null}
          {state.status === 'failed' ? (
            <Txt size={15} style={styles.error} accessibilityRole="alert">
              De agenda kon niet worden gelezen. Probeer het opnieuw.
            </Txt>
          ) : null}
          <View style={styles.action}>
            <Button
              title={state.status === 'loading' ? 'Agenda lezen...' : 'Ritjes uit agenda halen'}
              variant="secondary"
              disabled={state.status === 'loading'}
              onPress={load}
            />
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { paddingTop: space.lg, rowGap: space.sm },
  title: {},
  entry: { borderTopWidth: 1, borderTopColor: colors.line },
  row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', columnGap: space.md },
  text: { flex: 1, minWidth: 0 },
  note: { lineHeight: 20 },
  error: { color: colors.yellow },
  action: { alignSelf: 'flex-start' },
});
