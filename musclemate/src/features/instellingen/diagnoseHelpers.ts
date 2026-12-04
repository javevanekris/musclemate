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

/** Apple-apparaten (bedrijfsnummer 0x004C, eerst de lage byte) in de buurt wisselen voortdurend van gegevens en vullen anders het log. */
const isApple = (data: Uint8Array) => data.length >= 2 && data[0] === 0x4c && data[1] === 0x00;

/**
 * Maakt van advertenties logregels. Veel weegschalen sturen hun gewicht alleen in de fabrikantgegevens van de
 * advertentie en melden niets via GATT; zonder deze regels is een gedeeld log dan leeg. Een regel komt er alleen als
 * dit apparaat die gegevens nog niet eerder liet zien, zodat een apparaat dat steeds hetzelfde adverteert één regel
 * geeft. Geeft null als er niets te loggen valt.
 */
export function recordAdvertisements() {
  const seen = new Set<string>();
  return (device: NearbyDevice, at: Date): LogEntry | null => {
    const data = device.manufacturerData;
    if (!data?.length || isApple(data)) return null;
    const hex = toHex(data);
    const key = `${device.id}|${hex}`;
    if (seen.has(key)) return null;
    seen.add(key);
    return {
      at,
      source: 'diagnose',
      device: device.name?.trim() || device.id,
      characteristic: 'advertentie',
      hex,
      verdict: 'advertentie',
    };
  };
}
