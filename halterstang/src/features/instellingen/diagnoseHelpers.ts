import { timeHM } from '@/domain/dates';
import { nl } from '@/domain/format';
import { toHex } from '@/services/bluetooth/bytes';
import type { FrameLog, LogEntry } from '@/services/bluetooth/log';
import type { BluetoothState, GattCharacteristic, LinkEvent, NearbyDevice } from '@/services/bluetooth/types';
import { shortUUID } from '@/services/bluetooth/uuid';
import type { HealthStatus, HealthWriteState } from '@/services/health';
import { createFrameDecoder, frameVerdict, type FrameDecoder } from '@/services/scale/protocol';

export const NO_BLUETOOTH = 'Bluetooth is alleen beschikbaar in de iPhone-app';

export const BLUETOOTH_STATE: Record<BluetoothState, string> = {
  on: 'Bluetooth staat aan',
  off: 'Bluetooth staat uit',
  unauthorized: 'Geen toestemming voor Bluetooth',
  unsupported: 'Bluetooth wordt op dit toestel niet ondersteund',
  unknown: 'Toestand van Bluetooth onbekend',
};

export const REQUEST_TEXT: Record<HealthStatus['request'], string> = {
  asked: 'Ja',
  needed: 'Nog niet',
  unknown: 'Onbekend',
};

export const WRITE_LABEL: Record<HealthStatus['write'][number]['kind'], string> = {
  workout: 'Trainingen schrijven',
  bodyMass: 'Gewicht schrijven',
  bodyFat: 'Vetpercentage schrijven',
};

export const WRITE_TEXT: Record<HealthWriteState, string> = {
  authorized: 'Toegestaan',
  denied: 'Geweigerd',
  notDetermined: 'Niet gevraagd',
};

/** Werkt een apparaat bij (signaal, naam) of voegt het achteraan toe; de volgorde blijft die van het eerste zien. */
export function upsertDevice(list: NearbyDevice[], device: NearbyDevice): NearbyDevice[] {
  const i = list.findIndex((d) => d.id === device.id);
  if (i < 0) return [...list, device];
  const merged = { ...device, name: device.name ?? list[i].name };
  return list.map((d, j) => (j === i ? merged : d));
}

export function deviceName(d: NearbyDevice): string {
  return d.name?.trim() || 'Zonder naam';
}

/** Regels onder de naam van een apparaat: signaal, diensten en fabrikantgegevens. */
export function deviceLines(d: NearbyDevice): string[] {
  const lines: string[] = [];
  if (d.rssi !== null) lines.push(`${nl(d.rssi)} dBm`);
  if (d.serviceUUIDs.length) lines.push(`Diensten: ${d.serviceUUIDs.join(', ')}`);
  if (d.manufacturerData?.length) lines.push(`Fabrikant: ${toHex(d.manufacturerData)}`);
  return lines;
}

export function characteristicText(c: GattCharacteristic): string {
  const props = [c.notifies && 'meldingen', c.readable && 'lezen', c.writable && 'schrijven'].filter(Boolean);
  return `${c.serviceUUID} / ${c.uuid}: ${props.length ? props.join(', ') : 'geen eigenschappen'}`;
}

/** Eén regel boven de bytes in het log: tijd, bron, apparaat en kenmerk. */
export function entryHead(e: LogEntry): string {
  const seconds = String(e.at.getSeconds()).padStart(2, '0');
  return `${timeHM(e.at)}:${seconds}  ${e.source}  ${e.device}  ${e.characteristic}`;
}

/**
 * Zet elke melding van een verbonden apparaat in het log met het oordeel van de decoder. Elk kenmerk krijgt een eigen
 * decoder, zodat berichten over meerdere frames per kenmerk worden samengevoegd. Een fout op één kenmerk komt er ook
 * in, zodat een gedeeld log laat zien waarom een kenmerk stil bleef.
 */
export function recordNotifications(log: FrameLog, device: string) {
  const decoders = new Map<string, FrameDecoder>();
  return (event: LinkEvent) => {
    if (event.type === 'error' && event.characteristicUUID) {
      log.append({
        at: new Date(),
        source: 'diagnose',
        device,
        characteristic: event.characteristicUUID,
        hex: '',
        verdict: event.message,
      });
      return;
    }
    if (event.type !== 'notification') return;
    const characteristic = shortUUID(event.characteristicUUID);
    let decode = decoders.get(characteristic);
    if (!decode) {
      decode = createFrameDecoder();
      decoders.set(characteristic, decode);
    }
    log.append({
      at: event.at,
      source: 'diagnose',
      device,
      characteristic,
      hex: toHex(event.bytes),
      verdict: frameVerdict(decode(event.bytes)),
    });
  };
}
