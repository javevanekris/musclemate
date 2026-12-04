import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useSettings, useTraining } from '@/data';
import { applyDays, daysFromAgenda, PLAN_DAYS, type AgendaEvent } from '@/domain/agenda';
import { addDays } from '@/domain/dates';
import { isArtifact } from '@/platform/target';
import { agenda } from '@/services/agenda';
import { colors, space } from '@/theme/tokens';
import { Button, Field, Txt, useFreshNow } from '@/ui';

import { routineDay } from './text';

type State = { status: 'idle' | 'loading' | 'denied' | 'failed' } | { status: 'loaded'; events: AgendaEvent[] };

/**
 * Sportdagen uit de agenda van de iPhone: de app leest de komende week, laat zien welk schema naar welke dag gaat en
 * zet de schema's pas om als je dat bevestigt.
 */
export function AgendaSportdagen() {
  const routines = useTraining((s) => s.routines);
  const saveRoutine = useTraining((s) => s.saveRoutine);
  const keyword = useSettings((s) => s.settings.gymKeyword);
  const update = useSettings((s) => s.update);
  const now = useFreshNow();
  const [state, setState] = useState<State>({ status: 'idle' });
  const [applied, setApplied] = useState(false);

  if (!agenda.available || isArtifact() || routines.length === 0) return null;

  const load = async () => {
    setApplied(false);
    setState({ status: 'loading' });
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const result = await agenda.events(start, addDays(start, PLAN_DAYS));
    setState(result.ok ? { status: 'loaded', events: result.events } : { status: result.reason === 'geweigerd' ? 'denied' : 'failed' });
  };

  const moves = state.status === 'loaded' ? daysFromAgenda(state.events, routines, keyword, now) : [];
  const next = applyDays(routines, moves);
  const changed = next.filter((r, i) => r.weekday !== routines[i].weekday);
  const freed = changed.filter((r) => r.weekday === null);

  const apply = () => {
    changed.forEach(saveRoutine);
    setApplied(true);
  };

  return (
    <View style={styles.section}>
      <Txt muted size={15} accessibilityRole="header">
        Sportdagen uit je agenda
      </Txt>
      {state.status === 'loaded' ? (
        <>
          <Field label="Zoekwoord in de titel" value={keyword} onChange={(t) => update({ gymKeyword: t })} keyboard="default" />
          {moves.map((m) => (
            <View key={m.routineId} style={styles.row}>
              <View style={styles.text}>
                <Txt numberOfLines={1}>{m.name}</Txt>
                <Txt muted size={14} numberOfLines={1}>
                  {m.title.trim() || 'Afspraak zonder titel'}
                </Txt>
              </View>
              <Txt size={15} muted={m.from === m.to}>
                {m.from === m.to ? `blijft ${routineDay(m.to)}` : `${routineDay(m.from)} naar ${routineDay(m.to)}`}
              </Txt>
            </View>
          ))}
          {moves.length === 0 ? (
            <Txt muted size={15} style={styles.note}>
              {`Geen afspraken met de naam van een schema${keyword.trim() ? ` of "${keyword.trim()}"` : ''} in de komende ${PLAN_DAYS} dagen.`}
            </Txt>
          ) : null}
          {freed.length > 0 ? (
            <Txt muted size={14} style={styles.note}>
              {`Verliest zijn vaste dag omdat die bezet raakt: ${freed.map((r) => r.name).join(', ')}.`}
            </Txt>
          ) : null}
          {applied ? (
            <Txt size={15} accessibilityRole="alert">
              Dagen overgenomen
            </Txt>
          ) : changed.length > 0 ? (
            <View style={styles.action}>
              <Button title="Neem deze dagen over" variant="secondary" onPress={apply} />
            </View>
          ) : moves.length > 0 ? (
            <Txt muted size={15}>
              {"Je schema's staan al op deze dagen."}
            </Txt>
          ) : null}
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
              title={state.status === 'loading' ? 'Agenda lezen...' : 'Sportdagen ophalen'}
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
  row: { minHeight: 56, borderTopWidth: 1, borderTopColor: colors.line, flexDirection: 'row', alignItems: 'center', columnGap: space.md },
  text: { flex: 1, minWidth: 0 },
  note: { lineHeight: 20 },
  error: { color: colors.yellow },
  action: { alignSelf: 'flex-start' },
});
