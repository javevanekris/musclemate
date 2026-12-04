import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { newId, useMedical } from '@/data';
import { PHASES } from '@/domain/cycle';
import { dateNl, parseDateNl, toISODate } from '@/domain/dates';
import type { Phase } from '@/domain/types';
import { space } from '@/theme/tokens';
import { Button, Chip, Cond, Field, Header, Screen, Txt, useOnce } from '@/ui';

import { KeyboardView } from '../voeding/KeyboardView';
import { shared } from './styles';

const DATE_ERROR = 'Vul de datum in als dag-maand-jaar, bijvoorbeeld 3-12-2026';

/**
 * Een middel toevoegen of aanpassen. Naam, dosis en frequentie zijn vrije tekst: de app kent geen middelen en rekent
 * niets uit met de dosis.
 */
export function Middel() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const existing = useMedical((s) => s.compounds.find((c) => c.id === id));
  const saveCompound = useMedical((s) => s.saveCompound);
  const removeCompound = useMedical((s) => s.removeCompound);
  const once = useOnce();

  const [name, setName] = useState(existing?.name ?? '');
  const [dose, setDose] = useState(existing?.dose ?? '');
  const [frequency, setFrequency] = useState(existing?.frequency ?? '');
  const [phase, setPhase] = useState<Phase>(existing?.phase ?? 'kuur');
  const [injectable, setInjectable] = useState(existing?.injectable ?? true);
  const [start, setStart] = useState(() => dateNl(existing?.start ?? toISODate(new Date())));
  const [end, setEnd] = useState(() => (existing?.end ? dateNl(existing.end) : ''));
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  const edit = (set: (v: string) => void) => (v: string) => {
    setError(null);
    set(v);
  };

  const leave = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/gezondheid?tab=kuur');
  };

  const save = () => {
    const label = name.trim();
    if (!label) return setError('Geef het middel een naam');
    const from = parseDateNl(start);
    if (from === null) return setError(DATE_ERROR);
    const to = end.trim() === '' ? undefined : parseDateNl(end);
    if (to === null) return setError(DATE_ERROR);
    if (to !== undefined && to < from) return setError('De einddatum ligt voor de startdatum');
    once(() => {
      saveCompound({
        id: existing?.id ?? newId(),
        name: label,
        dose: dose.trim(),
        frequency: frequency.trim(),
        start: from,
        ...(to !== undefined ? { end: to } : {}),
        phase,
        injectable,
      });
      leave();
    });
  };

  return (
    <KeyboardView>
      <Screen tabBar scroll>
        <Header back={{ label: 'Gezondheid', href: '/gezondheid?tab=kuur' }} />
        <View style={styles.title}>
          <Cond size={40} accessibilityRole="header">
            {existing ? 'Middel aanpassen' : 'Middel toevoegen'}
          </Cond>
        </View>

        <View style={shared.form}>
          <Field label="Naam" value={name} onChange={edit(setName)} keyboard="default" />
          <Field label="Dosis (mag leeg)" value={dose} onChange={edit(setDose)} keyboard="default" placeholder="Zoals je hem zelf noteert" />
          <Field
            label="Frequentie (mag leeg)"
            value={frequency}
            onChange={edit(setFrequency)}
            keyboard="default"
            placeholder="Bijvoorbeeld elke maandag"
          />
        </View>

        <View style={shared.section}>
          <Txt muted size={15} accessibilityRole="header" style={shared.sectionTitle}>
            Fase
          </Txt>
          <View style={shared.chips} accessibilityRole="radiogroup" accessibilityLabel="Fase">
            {PHASES.map((p) => (
              <Chip key={p.phase} label={p.label} selected={p.phase === phase} onPress={() => setPhase(p.phase)} />
            ))}
          </View>
        </View>

        <View style={shared.section}>
          <Txt muted size={15} accessibilityRole="header" style={shared.sectionTitle}>
            Vorm
          </Txt>
          <View style={shared.chips} accessibilityRole="radiogroup" accessibilityLabel="Vorm">
            <Chip label="Injectie" selected={injectable} onPress={() => setInjectable(true)} />
            <Chip label="Oraal of anders" selected={!injectable} onPress={() => setInjectable(false)} />
          </View>
        </View>

        <View style={shared.form}>
          <View style={shared.pair}>
            <View style={shared.half}>
              <Field label="Startdatum" value={start} onChange={edit(setStart)} keyboard="numbers-and-punctuation" />
            </View>
            <View style={shared.half}>
              <Field label="Einddatum" value={end} onChange={edit(setEnd)} keyboard="numbers-and-punctuation" placeholder="mag leeg" />
            </View>
          </View>
          {error ? (
            <Txt size={15} style={shared.error} accessibilityRole="alert">
              {error}
            </Txt>
          ) : null}
          <Button title="Middel opslaan" onPress={save} />
          {existing ? (
            confirming ? (
              <View style={shared.actions}>
                <Button
                  title="Ja, verwijder met het logboek"
                  variant="text"
                  onPress={() =>
                    once(() => {
                      removeCompound(existing.id);
                      leave();
                    })
                  }
                />
                <Button title="Annuleren" variant="text" onPress={() => setConfirming(false)} />
              </View>
            ) : (
              <Button title="Middel verwijderen" variant="text" align="center" onPress={() => setConfirming(true)} />
            )
          ) : null}
        </View>
      </Screen>
    </KeyboardView>
  );
}

const styles = StyleSheet.create({
  title: { paddingTop: space.xs },
});
