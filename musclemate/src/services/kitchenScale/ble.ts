import { toHex } from '@/services/bluetooth/bytes';
import { frameLog, type FrameLog } from '@/services/bluetooth/log';
import type { BluetoothService, NearbyDevice } from '@/services/bluetooth/types';
import { sameUUID, shortUUID } from '@/services/bluetooth/uuid';
import { SCALE_SERVICE, hasBodyScaleName } from '@/services/scale/ble';

import type { KitchenScaleService } from './types';

export const UNKNOWN_PROTOCOL = 'Keukenweegschaal: protocol nog onbekend';

/**
 * Kandidaat voor de keukenweegschaal KN2432LB (Fitdays+): adverteert de Fitdays-dienst FFB0 en heeft geen naam van
 * een bekende personenweegschaal. Een aanname: er is geen openbare bron voor dit model.
 */
export function isKitchenScale(device: NearbyDevice): boolean {
  return device.serviceUUIDs.some((u) => sameUUID(u, SCALE_SERVICE)) && !hasBodyScaleName(device.name);
}

/**
 * Keukenweegschaal over Bluetooth LE. Er is geen bron voor het protocol, dus er wordt geen layout verzonnen: de dienst
 * verbindt, zet elke melding ruw in het log voor Diagnose en meldt nooit grammen. Het paneel blijft dan bij
 * "Wacht op de weegschaal..." en grammen intypen kan altijd.
 */
export function bleKitchenScale(bt: BluetoothService, log: FrameLog = frameLog): KitchenScaleService {
  return {
    scan: (onDevice) => {
      const seen = new Set<string>();
      return bt.scan((d) => {
        if (seen.has(d.id) || !isKitchenScale(d)) return;
        seen.add(d.id);
        onDevice({ id: d.id, name: d.name?.trim() || 'Keukenweegschaal' });
      });
    },
    // onWeight wordt bewust nooit aangeroepen zolang het protocol onbekend is. Fouten gaan in het log, zodat Diagnose
    // laat zien waarom er niets binnenkomt.
    watch: (deviceId) =>
      bt.listen(deviceId, (event) => {
        if (event.type === 'error') {
          log.append({
            at: new Date(),
            source: 'keukenweegschaal',
            device: deviceId,
            characteristic: event.characteristicUUID ?? '',
            hex: '',
            verdict: event.message,
          });
          return;
        }
        if (event.type !== 'notification') return;
        log.append({
          at: event.at,
          source: 'keukenweegschaal',
          device: deviceId,
          characteristic: shortUUID(event.characteristicUUID),
          hex: toHex(event.bytes),
          verdict: UNKNOWN_PROTOCOL,
        });
      }),
  };
}
