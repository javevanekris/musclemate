import { toHex } from '@/services/bluetooth/bytes';
import { frameLog, type FrameLog } from '@/services/bluetooth/log';
import type { BluetoothService, NearbyDevice } from '@/services/bluetooth/types';
import { shortUUID } from '@/services/bluetooth/uuid';
import { SCALE_SERVICE } from '@/services/scale/ble';

import { decodeFrame, decodeWeight, isKitchenAdvert, kitchenVerdict } from './protocol';
import type { KitchenScaleService } from './types';

/**
 * De keukenweegschaal KN2432LB meldt zich in haar advertentie met apparaattype 42. Naam en dienst zeggen niets: ze
 * heet MY_SCALE en adverteert FFB0, net als personenweegschalen van hetzelfde merk.
 */
export function isKitchenScale(device: NearbyDevice): boolean {
  return isKitchenAdvert(device.manufacturerData);
}

/**
 * Keukenweegschaal over Bluetooth LE: luistert op de dienst FFB0 en meldt elk gewichtsbericht als grammen. De dienst
 * voor firmware-updates van de weegschaal blijft buiten de verbinding. Elke melding gaat met het oordeel van de
 * decoder in het log voor Diagnose. De weegschaal stuurt pas gewichten na een aanmelding (zie protocol.ts); die stuurt
 * de app nog niet, dus het paneel blijft bij "Wacht op de weegschaal..." en grammen intypen kan altijd.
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
    watch: (deviceId, onWeight) => {
      let lastHex = '';
      return bt.listen(
        deviceId,
        (event) => {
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
          const frame = decodeFrame(event.bytes);
          const hex = toHex(event.bytes);
          // De weegschaal herhaalt hetzelfde bericht meerdere keren per seconde: alleen een verandering komt in het log.
          if (hex !== lastHex) {
            lastHex = hex;
            log.append({
              at: event.at,
              source: 'keukenweegschaal',
              device: deviceId,
              characteristic: shortUUID(event.characteristicUUID),
              hex,
              verdict: kitchenVerdict(frame),
            });
          }
          const weight = frame && decodeWeight(frame);
          if (weight) onWeight(weight.grams, weight.stable);
        },
        [SCALE_SERVICE],
      );
    },
  };
}
