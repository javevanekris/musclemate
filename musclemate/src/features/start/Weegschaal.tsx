import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { builtinReference, useSettings } from '@/data';
import { parseReference } from '@/domain/calibration';
import { decimal, nl } from '@/domain/format';
import type { ScaleReference } from '@/domain/types';
import { scale, type ScaleDevice } from '@/services/scale';
import { colors, radius, space } from '@/theme/tokens';
import { Button, Cond, Field, Row, Tap, Toggle, Txt, useContentWidth } from '@/ui';

import { NumberRow } from '../instellingen/NumberRow';
import { parseWhole } from '../instellingen/numbers';
import { SCAN_TIMEOUT_MS } from '../lichaam/Wegen';
import { ScaleFigure } from '../lichaam/ScaleFigure';
import { enterApp, leaveToSettings, useFirstRun } from './flow';
import { StartFrame } from './StartFrame';

const MIN_HEIGHT_CM = 100;
const MAX_HEIGHT_CM = 250;
const MIN_YEAR = 1900;

/** B-Koppelen: stap 4 van 4. Weegschaal zoeken en koppelen, en het profiel voor vet en spier. */
export function Weegschaal() {
  const firstRun = useFirstRun();
  const settings = useSettings((s) => s.settings);
  const update = useSettings((s) => s.update);
  const width = useContentWidth();
  const [attempt, setAttempt] = useState(0);
  const [found, setFound] = useState<ScaleDevice[]>([]);
  const [timedOut, setTimedOut] = useState(false);
  const paired = settings.scale;
  const { profile } = settings;

  useEffect(() => {
    setFound([]);
    setTimedOut(false);
    const stop = scale.scan((d) => setFound((list) => (list.some((x) => x.id === d.id) ? list : [...list, d])));
    const timer = setTimeout(() => setTimedOut(true), SCAN_TIMEOUT_MS);
    return () => {
      stop();
      clearTimeout(timer);
    };
  }, [attempt]);

  const setProfile = (patch: Partial<typeof profile>) => update({ profile: { ...profile, ...patch } });
  const finish = () => {
    if (!firstRun) return leaveToSettings();
    update({ onboarded: true });
    enterApp();
  };

  // De gekoppelde weegschaal staat altijd bovenaan, ook als hij nu niet gevonden wordt.
  const others = found.filter((d) => d.id !== paired?.id);
  const searching = !paired && others.length === 0 && !timedOut;
  const lost = !paired && others.length === 0 && timedOut;

  return (
    <StartFrame
      step={4}
      title="Koppel je weegschaal"
      back={{ label: 'Terug', firstRunHref: '/start/health' }}
      footer={
        <>
          <Button title="Klaar" onPress={finish} />
          {firstRun ? (
            <View style={styles.center}>
              <Button title="Later koppelen" variant="text" onPress={finish} />
            </View>
          ) : null}
        </>
      }
    >
      <View style={styles.figure}>
        <ScaleFigure width={Math.min(292, width)} />
      </View>

      <View style={styles.cards}>
        {paired ? (
          <DeviceCard name={paired.name} sub="Gekoppeld" action={{ title: 'Ontkoppelen', onPress: () => update({ scale: null }) }} />
        ) : null}
        {others.map((d) => (
          <DeviceCard
            key={d.id}
            name={d.name}
            sub="Gevonden via Bluetooth"
            action={{ title: 'Koppelen', onPress: () => update({ scale: { id: d.id, name: d.name } }), primary: true }}
          />
        ))}
        {searching ? (
          <Txt muted size={15}>
            Weegschaal zoeken...
          </Txt>
        ) : null}
        {lost ? (
          <View style={styles.lost}>
            <Txt weight={600}>Geen weegschaal gevonden</Txt>
            <Txt muted size={15}>
              Zet de weegschaal aan en probeer het opnieuw. Je kunt ook later koppelen en je gewicht zelf invoeren.
            </Txt>
            <Button title="Opnieuw zoeken" variant="secondary" onPress={() => setAttempt((a) => a + 1)} />
          </View>
        ) : null}
      </View>

      <View style={styles.profile}>
        <Txt muted size={15} weight={500} accessibilityRole="header" style={styles.profileTitle}>
          Nodig om vet en spier te berekenen
        </Txt>
        <NumberRow
          mutedLabel
          label="Lengte"
          unit="cm"
          inputMode="numeric"
          value={profile.heightCm === null ? '' : String(profile.heightCm)}
          placeholder="Niet ingevuld"
          error="Vul je lengte in centimeters in, bijvoorbeeld 180"
          onCommit={(text) => {
            if (text.trim() === '') {
              setProfile({ heightCm: null });
              return true;
            }
            const cm = parseWhole(text);
            if (cm === null || cm < MIN_HEIGHT_CM || cm > MAX_HEIGHT_CM) return false;
            setProfile({ heightCm: cm });
            return true;
          }}
        />
        <NumberRow
          mutedLabel
          label="Geboortejaar"
          inputMode="numeric"
          value={profile.birthYear === null ? '' : String(profile.birthYear)}
          placeholder="Niet ingevuld"
          error="Vul een jaar van vier cijfers in, bijvoorbeeld 1990"
          onCommit={(text) => {
            if (text.trim() === '') {
              setProfile({ birthYear: null });
              return true;
            }
            const year = /^\d{4}$/.test(text.trim()) ? Number(text.trim()) : null;
            if (year === null || year < MIN_YEAR || year > new Date().getFullYear()) return false;
            setProfile({ birthYear: year });
            return true;
          }}
        />
        <View style={styles.sex}>
          <Txt muted style={styles.sexLabel}>
            Geslacht voor de berekening
          </Txt>
          <View style={styles.toggles}>
            <Toggle label="Man" selected={profile.sex === 'm'} onPress={() => setProfile({ sex: 'm' })} />
            <Toggle label="Vrouw" selected={profile.sex === 'v'} onPress={() => setProfile({ sex: 'v' })} />
          </View>
        </View>
        <Txt muted size={14} style={styles.note}>
          Alleen gebruikt voor de formule van de lichaamssamenstelling.
        </Txt>
      </View>

      {firstRun ? null : (
        <Calibration own={settings.scaleReference} builtin={builtinReference()} onChange={(scaleReference) => update({ scaleReference })} />
      )}
    </StartFrame>
  );
}

/**
 * IJken op een rapport van de app van de fabrikant, zie domain/calibration.ts. Zit de ijking in de app (bij het bouwen
 * meegegeven), dan staat hier alleen waarop geijkt is. Anders is er een veld om een ijkcode te plakken; die eigen code
 * gaat voor op de ingebouwde en is weer te wissen.
 */
function Calibration({
  own,
  builtin,
  onChange,
}: {
  own: ScaleReference | null;
  builtin: ScaleReference | null;
  onChange: (reference: ScaleReference | null) => void;
}) {
  const [code, setCode] = useState('');
  const [rejected, setRejected] = useState(false);
  const reference = own ?? builtin;

  const calibrate = () => {
    const parsed = parseReference(code);
    setRejected(parsed === null);
    if (!parsed) return;
    setCode('');
    onChange(parsed);
  };

  return (
    <View style={styles.calibration}>
      <Txt muted size={15} weight={500} accessibilityRole="header" style={styles.profileTitle}>
        IJken op je rapport uit Fitdays
      </Txt>
      {reference ? (
        <>
          <Row
            muted
            label="Geijkt op"
            value={`${decimal(reference.weightKg, 1)} kg met ${nl((1 - reference.ffmKg / reference.weightKg) * 100, 1)}% vet`}
          />
          {own ? <Button title="IJking wissen" variant="text" onPress={() => onChange(null)} /> : null}
        </>
      ) : (
        <View style={styles.code}>
          <Field
            code
            label="IJkcode"
            value={code}
            onChange={(text) => {
              setCode(text);
              setRejected(false);
            }}
            placeholder="MM1;..."
            keyboard="default"
          />
          {rejected ? (
            <Txt size={14} accessibilityRole="alert" style={styles.error}>
              Deze code klopt niet. Plak hem precies zoals je hem kreeg.
            </Txt>
          ) : null}
          <Button title="IJken" variant="secondary" onPress={calibrate} />
        </View>
      )}
      <Txt muted size={14} style={styles.note}>
        {own
          ? 'Nieuwe wegingen worden vanaf dit rapport berekend. Zonder ijking gebruikt de app een algemene formule.'
          : builtin
            ? 'De ijking zit in de app. Nieuwe wegingen worden vanaf dit rapport berekend, zonder Fitdays.'
            : 'Met een ijkcode rekent de app nieuwe wegingen vanaf jouw rapport uit Fitdays. Zonder code gebruikt hij een algemene formule.'}
      </Txt>
    </View>
  );
}

function DeviceCard({
  name,
  sub,
  action,
}: {
  name: string;
  sub: string;
  action: { title: string; onPress: () => void; primary?: boolean };
}) {
  return (
    <View style={styles.card}>
      <View style={styles.cardText}>
        <Txt weight={600} numberOfLines={1}>
          {name}
        </Txt>
        <Txt muted size={14}>
          {sub}
        </Txt>
      </View>
      <Tap
        onPress={action.onPress}
        style={action.primary ? styles.pair : styles.unpair}
      >
        <Cond size={22} style={action.primary ? styles.pairLabel : styles.unpairLabel}>
          {action.title}
        </Cond>
      </Tap>
    </View>
  );
}

const styles = StyleSheet.create({
  figure: { paddingTop: space.sm, alignItems: 'center' },
  cards: { paddingTop: space.md, rowGap: space.sm },
  card: {
    paddingVertical: 14,
    paddingHorizontal: space.lg,
    borderRadius: 12,
    backgroundColor: colors.panel,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: space.md,
  },
  cardText: { flex: 1, minWidth: 0, rowGap: 2 },
  pair: {
    height: space.touch,
    paddingHorizontal: space.lg,
    borderRadius: radius.button,
    backgroundColor: colors.text,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pairLabel: { color: colors.dark },
  unpair: { height: space.touch, paddingHorizontal: space.sm, justifyContent: 'center' },
  unpairLabel: { textDecorationLine: 'underline' },
  lost: { rowGap: space.sm },
  profile: { paddingTop: 14 },
  profileTitle: { height: 26 },
  sex: {
    minHeight: 48,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: space.md,
    paddingVertical: space.xs,
  },
  sexLabel: { flexShrink: 1 },
  toggles: { flexDirection: 'row', columnGap: space.sm },
  note: { paddingTop: space.sm, lineHeight: 20 },
  calibration: { paddingTop: space.xl },
  code: { rowGap: space.sm },
  error: { color: colors.yellow },
  center: { flexDirection: 'row', justifyContent: 'center' },
});
