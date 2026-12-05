import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Share, StyleSheet, View } from 'react-native';

import { buildLabel } from '@/platform/build';
import { copyText } from '@/platform/clipboard';
import { artifactText, isArtifact } from '@/platform/target';
import { bluetooth, type BluetoothState, type GattCharacteristic, type NearbyDevice } from '@/services/bluetooth';
import { frameLog, logText, type LogEntry } from '@/services/bluetooth/log';
import { health, type HealthStatus } from '@/services/health';
import { location, type LocationPermissionState } from '@/services/location';
import { colors, space } from '@/theme/tokens';
import { Button, Cond, Header, Row, Screen, Tap, Txt } from '@/ui';

import {
  BLUETOOTH_STATE, NO_BLUETOOTH, REQUEST_TEXT, WRITE_LABEL, WRITE_TEXT,
  characteristicText, deviceLines, deviceName, entryHead, recordAdvertisements, recordNotifications, upsertDevice,
} from './diagnoseHelpers';
import { HEALTH, PHONE } from '@/platform/names';

/** Zoveel berichten staan op het scherm (nieuwste eerst); het log zelf en "Deel log" bevatten er meer. */
const SHOWN_ENTRIES = 100;
/** Advertenties komen bij tientallen per seconde binnen; het scherm en het log krijgen ze ongeveer zo vaak gebundeld. */
const FLUSH_MS = 500;
const noop = () => undefined;

type Link = {
  name: string;
  status: 'connecting' | 'connected' | 'failed' | 'closed';
  characteristics: GattCharacteristic[];
  error: string | null;
};

const LINK_TEXT: Record<Link['status'], (name: string) => string> = {
  connecting: (n) => `Verbinden met ${n}...`,
  connected: (n) => `Verbonden met ${n}`,
  failed: (n) => `Verbinden met ${n} is mislukt`,
  closed: (n) => `Verbinding met ${n} is verbroken`,
};

/**
 * Diagnose: Apple Health-status, Bluetooth-apparaten in de buurt en een log van elk binnengekomen bericht met wat de
 * app ervan maakt. Bedoeld om een nieuwe weegschaal of keukenweegschaal uit te zoeken. Alles blijft op het toestel;
 * alleen "Deel log" geeft de tekst door, en dan kiest de gebruiker zelf waarheen.
 */
export function Diagnose() {
  const [status, setStatus] = useState<HealthStatus | null>(null);
  const [locationState, setLocationState] = useState<LocationPermissionState>('geen');
  const [btState, setBtState] = useState<BluetoothState | null>(null);
  const [devices, setDevices] = useState<NearbyDevice[]>([]);
  const [scanning, setScanning] = useState(false);
  const [link, setLink] = useState<Link | null>(null);
  // Artifact: of het kopiëren van het log lukte (null: nog niet geprobeerd).
  const [copied, setCopied] = useState<boolean | null>(null);
  const entries = useSyncExternalStore(frameLog.subscribe, frameLog.entries, frameLog.entries);
  const stopScan = useRef<(() => void) | null>(null);
  const stopLink = useRef<(() => void) | null>(null);
  // Scanresultaten wachten hier tot de volgende flush.
  const pendingDevices = useRef(new Map<string, NearbyDevice>());
  const pendingLog = useRef<LogEntry[]>([]);
  const flushTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const advertisement = useRef(recordAdvertisements());
  // Elke asynchrone zet na het verlaten van het scherm moet wegvallen.
  const alive = useRef(true);
  const build = buildLabel();

  useEffect(() => {
    alive.current = true;
    health
      .status()
      .then((s) => alive.current && setStatus(s))
      .catch(() => alive.current && setStatus({ available: false, request: 'unknown', write: [] }));
    location
      .permissionState()
      .then((s) => alive.current && setLocationState(s))
      .catch(noop);
    if (bluetooth.supported) {
      bluetooth
        .state()
        .then((s) => alive.current && setBtState(s))
        .catch(noop);
    }
    return () => {
      alive.current = false;
      stopScan.current?.();
      stopLink.current?.();
      if (flushTimer.current) clearInterval(flushTimer.current);
      flushTimer.current = null;
    };
  }, []);

  // Zet de gebundelde advertenties op het scherm en in het log.
  const flush = () => {
    if (!alive.current) return;
    const batch = pendingDevices.current;
    if (batch.size) {
      pendingDevices.current = new Map();
      setDevices((list) => [...batch.values()].reduce(upsertDevice, list));
    }
    const lines = pendingLog.current;
    if (lines.length) {
      pendingLog.current = [];
      lines.forEach((line) => frameLog.append(line));
    }
  };

  const endScan = () => {
    stopScan.current?.();
    stopScan.current = null;
    if (flushTimer.current) clearInterval(flushTimer.current);
    flushTimer.current = null;
    flush();
    setScanning(false);
  };

  const startScan = () => {
    endScan();
    setScanning(true);
    // De toestand is bij het openen vaak nog onbekend (iOS vraagt dan om toestemming); na de eerste advertentie weten we hem.
    let firstSeen = false;
    bluetooth.state().then((s) => alive.current && setBtState(s), noop);
    stopScan.current = bluetooth.scan((d) => {
      if (!firstSeen) {
        firstSeen = true;
        bluetooth.state().then((s) => alive.current && setBtState(s), noop);
      }
      // Een advertentie zonder naam behoudt de naam van een eerdere in dezelfde bundel.
      pendingDevices.current.set(d.id, { ...d, name: d.name ?? pendingDevices.current.get(d.id)?.name ?? null });
      const line = advertisement.current(d, new Date());
      if (line) pendingLog.current.push(line);
    });
    flushTimer.current = setInterval(flush, FLUSH_MS);
  };

  const disconnect = () => {
    stopLink.current?.();
    stopLink.current = null;
    setLink((l) => (l && l.status !== 'failed' ? { ...l, status: 'closed' } : l));
  };

  const connect = (d: NearbyDevice) => {
    endScan();
    stopLink.current?.();
    const name = deviceName(d);
    setLink({ name, status: 'connecting', characteristics: [], error: null });
    const record = recordNotifications(frameLog, name);
    stopLink.current = bluetooth.listen(d.id, (event) => {
      if (event.type === 'connected') setLink((l) => l && { ...l, status: 'connected', characteristics: event.characteristics });
      else if (event.type === 'error' && event.characteristicUUID) {
        // Eén kenmerk faalt; de verbinding blijft en de andere kenmerken kunnen nog melden.
        setLink((l) => l && { ...l, error: event.message });
        record(event);
      } else if (event.type === 'error') setLink((l) => l && { ...l, status: 'failed', error: event.message });
      else if (event.type === 'disconnected') setLink((l) => l && { ...l, status: 'closed' });
      else record(event);
    });
  };

  // Wis ook wat al gezien en wat nog gebundeld is, anders komt een eerder geziene advertentie nooit terug.
  const clearLog = () => {
    advertisement.current = recordAdvertisements();
    pendingLog.current = [];
    frameLog.clear();
  };

  const share = () => {
    flush();
    Share.share({ message: logText(frameLog.entries()) }).catch(noop);
  };

  // Het artifact mag niet delen; kopiëren mag alleen direct vanuit de tik, en de browser kan het weigeren.
  const copy = () => {
    flush();
    copyText(logText(frameLog.entries())).then((ok) => {
      if (alive.current) setCopied(ok);
    });
  };

  const shown = entries.slice(-SHOWN_ENTRIES).reverse();

  return (
    <Screen scroll>
      <Header back={{ label: 'Instellingen', href: '/instellingen' }} />
      <View style={styles.title}>
        <Cond size={52} accessibilityRole="header">
          Diagnose
        </Cond>
        <Txt muted size={15} style={styles.text}>
          Voor het uitzoeken van een weegschaal. Alles blijft op je {PHONE}, tenzij je zelf het log deelt.
        </Txt>
        {build ? (
          <Txt muted size={14} style={styles.note}>
            {`Build ${build}`}
          </Txt>
        ) : null}
      </View>

      <Section title={HEALTH}>
        <Row label={HEALTH} value={status ? (status.available ? 'Beschikbaar' : 'Niet beschikbaar') : undefined} muted />
        {status?.available ? (
          <>
            <Row label="Toegang gevraagd" value={REQUEST_TEXT[status.request]} muted />
            {status.write.map((w) => (
              <Row key={w.kind} label={WRITE_LABEL[w.kind]} value={WRITE_TEXT[w.state]} muted />
            ))}
            <Txt muted size={14} style={styles.note}>
              Of de app mag lezen houdt Apple geheim. Zonder toestemming blijft lezen leeg.
            </Txt>
          </>
        ) : null}
      </Section>

      {locationState !== 'geen' ? (
        <Section title="Locatie">
          <Txt style={styles.text}>{`Locatie: ${locationState}`}</Txt>
        </Section>
      ) : null}

      <Section title="Bluetooth">
        {!bluetooth.supported ? (
          <Txt muted style={styles.text}>
            {NO_BLUETOOTH}
          </Txt>
        ) : (
          <>
            {btState ? <Txt style={styles.text}>{BLUETOOTH_STATE[btState]}</Txt> : null}
            <Txt muted size={14} style={styles.note}>
              Tik een apparaat aan om te verbinden. Elk bericht komt in het log hieronder, met wat de app ervan maakt.
            </Txt>
            <View style={styles.actions}>
              <Button title={scanning ? 'Stop zoeken' : 'Zoeken'} variant="secondary" onPress={scanning ? endScan : startScan} />
            </View>
            {devices.map((d) => (
              <Tap key={d.id} onPress={() => connect(d)} style={styles.device}>
                <Txt weight={600}>{deviceName(d)}</Txt>
                {deviceLines(d).map((line) => (
                  <Txt key={line} muted size={14}>
                    {line}
                  </Txt>
                ))}
              </Tap>
            ))}
            {link ? (
              <View style={styles.link}>
                <Txt weight={600}>{LINK_TEXT[link.status](link.name)}</Txt>
                {link.error ? (
                  <Txt style={styles.error} accessibilityRole="alert">
                    {link.error}
                  </Txt>
                ) : null}
                {link.characteristics.map((c) => (
                  <Txt key={`${c.serviceUUID}/${c.uuid}`} muted size={14}>
                    {characteristicText(c)}
                  </Txt>
                ))}
                {link.status === 'connecting' || link.status === 'connected' ? (
                  <Button title="Verbreken" variant="text" onPress={disconnect} />
                ) : null}
              </View>
            ) : null}
          </>
        )}
      </Section>

      <Section title="Berichten">
        <View style={styles.actions}>
          {isArtifact() ? (
            <Button title={artifactText('copyLog')} variant="secondary" onPress={copy} />
          ) : (
            <Button title="Deel log" variant="secondary" onPress={share} />
          )}
          <Button title="Wis log" variant="text" onPress={clearLog} />
        </View>
        {copied !== null ? (
          <Txt muted size={14} style={styles.text} accessibilityRole="alert">
            {artifactText(copied ? 'logCopied' : 'copyFailed')}
          </Txt>
        ) : null}
        {shown.length === 0 ? (
          <Txt muted style={styles.text}>
            Nog geen berichten
          </Txt>
        ) : (
          shown.map((e, i) => (
            <View key={`${e.at.getTime()}-${shown.length - i}`} style={styles.entry}>
              <Txt muted size={13}>
                {entryHead(e)}
              </Txt>
              {e.hex ? <Txt size={14}>{e.hex}</Txt> : null}
              <Txt muted size={14}>
                {e.verdict}
              </Txt>
            </View>
          ))
        )}
      </Section>
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Txt muted size={15} accessibilityRole="header" style={styles.sectionTitle}>
        {title}
      </Txt>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  title: { paddingTop: space.xs, rowGap: space.sm },
  section: { paddingTop: space.lg },
  sectionTitle: { paddingBottom: 6 },
  text: { lineHeight: 22 },
  note: { paddingTop: space.sm, lineHeight: 20 },
  actions: { paddingTop: space.md, rowGap: space.sm },
  device: {
    minHeight: space.touch,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    rowGap: 2,
  },
  link: { paddingTop: space.md, rowGap: 4 },
  error: { color: colors.yellow, lineHeight: 22 },
  entry: { paddingVertical: space.sm, borderTopWidth: 1, borderTopColor: colors.line, rowGap: 2 },
});
