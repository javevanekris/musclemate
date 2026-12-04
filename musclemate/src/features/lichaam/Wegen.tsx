import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { activeReference, newId, useBody, useSettings } from '@/data';
import { decimal } from '@/domain/format';
import { artifactText, isArtifact } from '@/platform/target';
import { scale, type ScaleDevice } from '@/services/scale';
import { colors, space } from '@/theme/tokens';
import { BigNumber, Button, Header, ProgressBar, Screen, Txt, useContentWidth } from '@/ui';

import { shareWeight } from '../start/healthSync';
import { measurementEntry } from './body';
import { ManualWeightForm } from './ManualWeightForm';
import { ScaleFigure } from './ScaleFigure';

/** Zo lang zoeken naar een weegschaal voor "Geen weegschaal gevonden" verschijnt. */
export const SCAN_TIMEOUT_MS = 20000;

type Live = { weightKg: number; stable: boolean };
type Done = { weightKg: number; composed: boolean; note: string | null; manual?: boolean };

/** B-Wegen. Het artifact heeft geen Bluetooth en toont daarom meteen het formulier. */
export function Wegen() {
  return isArtifact() ? <ManualWegen /> : <ScaleWegen />;
}

/** Wegen zonder weegschaal (artifact): één regel waarom, het formulier, en na opslaan "Opgeslagen" en Klaar. */
function ManualWegen() {
  const width = useContentWidth();
  const [savedKg, setSavedKg] = useState<number | null>(null);
  const back = () => router.dismissTo('/gewicht');

  return (
    <Screen scroll>
      <Header close="/gewicht" title="Wegen" />
      <View style={styles.figure}>
        <ScaleFigure width={width} />
      </View>
      <View style={styles.reading}>
        <BigNumber value={savedKg === null ? '-' : decimal(savedKg, 1)} unit="kg" size={110} />
      </View>
      <View style={styles.block}>
        {savedKg === null ? (
          <>
            <Txt muted size={15}>
              {artifactText('scaleOnlyInApp')}
            </Txt>
            <ManualWeightForm onSaved={setSavedKg} />
          </>
        ) : (
          <Txt weight={600}>Opgeslagen</Txt>
        )}
      </View>
      <View style={styles.spacer} />
      <View style={styles.actions}>
        {savedKg === null ? (
          <Button title="Annuleren" variant="text" align="center" onPress={back} />
        ) : (
          <Button title="Klaar" onPress={back} />
        )}
      </View>
    </Screen>
  );
}

/**
 * Zoekt de weegschaal, toont het gewicht live en bewaart het eindresultaat. Met impedantie en een compleet
 * profiel komen vet, water en rustverbruik erbij. Zonder weegschaal blijft het gewicht met de hand in te voeren.
 */
function ScaleWegen() {
  const addWeight = useBody((s) => s.addWeight);
  const paired = useSettings((s) => s.settings.scale);
  const width = useContentWidth();
  const [attempt, setAttempt] = useState(0);
  const [device, setDevice] = useState<ScaleDevice | null>(null);
  const [timedOut, setTimedOut] = useState(false);
  const [live, setLive] = useState<Live | null>(null);
  const [measured, setMeasured] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const pairedId = paired?.id;
  const saved = useRef(false);

  useEffect(() => {
    setDevice(null);
    setTimedOut(false);
    setLive(null);
    setMeasured(false);
    setError(null);
    saved.current = false;
    const stop = scale.scan((d) => {
      if (saved.current || (pairedId && d.id !== pairedId)) return;
      setDevice((current) => current ?? d);
    });
    const timer = setTimeout(() => setTimedOut(true), SCAN_TIMEOUT_MS);
    return () => {
      stop();
      clearTimeout(timer);
    };
  }, [attempt, pairedId]);

  const deviceId = device?.id;
  useEffect(() => {
    if (!deviceId) return;
    let alive = true;
    const measurement = scale.measure(deviceId, (frame) => {
      if (!alive || !Number.isFinite(frame.weightKg)) return;
      setLive({ weightKg: frame.weightKg, stable: frame.kind === 'final' || frame.stable });
      if (frame.kind === 'final') setMeasured(true);
    });
    measurement.result
      .then((result) => {
        if (!alive || saved.current || !Number.isFinite(result.weightKg)) return;
        saved.current = true;
        // Profiel en ijking worden pas gelezen op het moment dat de meting klaar is.
        const settings = useSettings.getState().settings;
        const m = measurementEntry(result, settings.profile, new Date(), activeReference(settings));
        const entry = { ...m.entry, id: newId() };
        addWeight(entry);
        shareWeight(entry);
        setMeasured(true);
        setDone({ weightKg: m.entry.weightKg, composed: m.composed, note: m.note });
      })
      .catch((e: unknown) => {
        if (alive) setError(e instanceof Error && e.message ? e.message : 'De meting is mislukt');
      });
    // Weggaan of Opnieuw zoeken stopt de Bluetooth-sessie van deze poging.
    return () => {
      alive = false;
      measurement.cancel();
    };
  }, [deviceId, addWeight]);

  // Eerst het oude apparaat vergeten, anders start de meting-effect nog een keer op het apparaat van de vorige poging.
  const retry = () => {
    setDevice(null);
    setTimedOut(false);
    setLive(null);
    setMeasured(false);
    setError(null);
    setAttempt((a) => a + 1);
  };

  const lost = !device && timedOut && !done;
  const failed = error !== null && !done;
  const shown = done ? done.weightKg : live ? live.weightKg : null;
  const stable = !!live?.stable || !!done;
  const steps = (device ? 1 : 0) + (stable ? 1 : 0) + (measured || done ? 1 : 0);

  return (
    <Screen scroll>
      <Header close="/gewicht" title="Wegen" />
      <View style={styles.figure}>
        <ScaleFigure width={width} />
      </View>

      <View style={styles.reading}>
        <BigNumber value={shown === null ? '-' : decimal(shown, 1)} unit="kg" size={110} />
      </View>

      {lost || failed ? (
        <View style={styles.block}>
          <Txt weight={600}>{failed ? error : 'Geen weegschaal gevonden'}</Txt>
          <Txt muted size={15}>
            {failed
              ? 'Probeer het opnieuw of voer je gewicht zelf in.'
              : 'Zet de weegschaal aan en probeer het opnieuw, of voer je gewicht zelf in.'}
          </Txt>
          <Button title="Opnieuw zoeken" variant="secondary" onPress={retry} />
          <ManualWeightForm onSaved={(w) => {
              // Een weegschaal die nu nog opduikt mag geen tweede gewicht bewaren: de lopende meting stopt via de opruiming van het effect.
              saved.current = true;
              setDevice(null);
              setDone({ weightKg: w, composed: false, note: null, manual: true });
            }} />
        </View>
      ) : done?.manual ? null : (
        <View style={styles.block}>
          {!device && !done ? (
            <Txt muted size={15}>
              Weegschaal zoeken...
            </Txt>
          ) : null}
          <Step state={device ? 'done' : 'busy'} text="Weegschaal gevonden" />
          <Step state={stable ? 'done' : device ? 'busy' : 'todo'} text="Gewicht stabiel" />
          <Step
            state={measured || done ? 'done' : stable ? 'busy' : 'todo'}
            text="Lichaamssamenstelling meten"
            bold={!done && stable}
          />
          <View style={styles.progress}>
            <ProgressBar value={steps / 3} height={10} color={colors.yellow} />
          </View>
        </View>
      )}

      {done ? (
        <View style={styles.block}>
          <Txt weight={600}>Opgeslagen</Txt>
          {done.note ? (
            <Txt muted size={15}>
              {done.note}
            </Txt>
          ) : null}
        </View>
      ) : !lost && !failed ? (
        <Txt style={styles.hint}>Sta stil en houd de handgreep met beide handen vast.</Txt>
      ) : null}

      <View style={styles.spacer} />
      <View style={styles.actions}>
        {/* Weggaan haalt Wegen van de stapel, zodat zoeken en meten echt stoppen (zie de opruiming hierboven). */}
        {done ? (
          <Button
            title={done.composed ? 'Bekijk meting' : 'Klaar'}
            onPress={() => (done.composed ? router.replace('/gewicht/lichaam') : router.dismissTo('/gewicht'))}
          />
        ) : (
          <Button title="Annuleren" variant="text" align="center" onPress={() => router.dismissTo('/gewicht')} />
        )}
      </View>
    </Screen>
  );
}

function Step({ state, text, bold = false }: { state: 'done' | 'busy' | 'todo'; text: string; bold?: boolean }) {
  return (
    <View style={styles.step}>
      <Svg width={22} height={22} viewBox="0 0 24 24">
        {state === 'done' ? (
          <>
            <Circle cx={12} cy={12} r={11} fill={colors.text} />
            <Path d="M7 12.5l3.2 3.2L17 9" fill="none" stroke={colors.dark} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
          </>
        ) : (
          <Circle cx={12} cy={12} r={10} fill="none" stroke={state === 'busy' ? colors.yellow : colors.track} strokeWidth={2.4} />
        )}
      </Svg>
      <Txt weight={bold ? 600 : 400} muted={state === 'todo'}>
        {text}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  figure: { paddingTop: 4 },
  reading: { paddingTop: 10, alignItems: 'center' },
  block: { paddingTop: 14, rowGap: space.sm },
  step: { height: 40, flexDirection: 'row', alignItems: 'center', columnGap: space.md },
  progress: { paddingTop: 6 },
  hint: { paddingTop: space.lg, lineHeight: 24 },
  spacer: { flex: 1, minHeight: space.lg },
  actions: { alignItems: 'center', rowGap: space.sm },
});
