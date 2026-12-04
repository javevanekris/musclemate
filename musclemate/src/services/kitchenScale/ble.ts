import { toHex } from '@/services/bluetooth/bytes';
import { frameLog, type FrameLog } from '@/services/bluetooth/log';
import type { BluetoothService, NearbyDevice } from '@/services/bluetooth/types';
import { sameUUID, shortUUID } from '@/services/bluetooth/uuid';
import { SCALE_SERVICE } from '@/services/scale/ble';

import {
  KITCHEN_CMD,
  appReplyFrame,
  decodeFrame,
  decodeWeight,
  isKitchenAdvert,
  kitchenVerdict,
  userInfoFrame,
} from './protocol';
import type { KitchenScaleService } from './types';

/** Kenmerk voor berichten van de app. Het andere schrijfbare kenmerk van de dienst (FFB4) gebruikt de app niet. */
const WRITE_CHARACTERISTIC = 'FFB1';
/** Gebruiker in het gebruikersbericht. De weegschaal stuurt het nummer terug in elk gewichtsbericht; de app kent er één. */
export const KITCHEN_USER_ID = 1;
/** Blijft de weegschaal na de aanmelding zo lang stil, dan gaat de aanmelding nog één keer. */
export const SIGN_IN_RETRY_MS = 3000;
/** Blijft de weegschaal haar functiebericht herhalen, dan antwoordt de app hooguit één keer per zoveel tijd. */
export const REPLY_INTERVAL_MS = 1000;

/**
 * De keukenweegschaal KN2432LB meldt zich in haar advertentie met apparaattype 42. Naam en dienst zeggen niets: ze
 * heet MY_SCALE en adverteert FFB0, net als personenweegschalen van hetzelfde merk.
 */
export function isKitchenScale(device: NearbyDevice): boolean {
  return isKitchenAdvert(device.manufacturerData);
}

/**
 * Keukenweegschaal over Bluetooth LE. De verbinding blijft bij de dienst FFB0; de dienst voor firmware-updates van de
 * weegschaal blijft erbuiten. De weegschaal stuurt pas gewichten na een aanmelding (zie protocol.ts): de app schrijft
 * het gebruikersbericht zodra de verbinding staat en beantwoordt daarna haar functiebericht. Verder schrijft de app
 * niets. Elk bericht, in beide richtingen, gaat met een oordeel in het log voor Diagnose. Grammen intypen kan altijd.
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
      let stopped = false;
      let lastHex = '';
      let repliedAt: number | null = null;
      let retry: ReturnType<typeof setTimeout> | null = null;

      const note = (verdict: string, characteristic = '', hex = '') => {
        if (stopped) return;
        log.append({ at: new Date(), source: 'keukenweegschaal', device: deviceId, characteristic, hex, verdict });
      };
      const send = (bytes: Uint8Array, what: string) => {
        const hex = toHex(bytes);
        bt.write(deviceId, SCALE_SERVICE, WRITE_CHARACTERISTIC, bytes).then(
          () => note(`Keukenweegschaal: ${what} gestuurd`, WRITE_CHARACTERISTIC, hex),
          (e: unknown) => {
            const why = e instanceof Error ? e.message : 'onbekende fout';
            note(`Keukenweegschaal: ${what} niet gestuurd. ${why}`, WRITE_CHARACTERISTIC, hex);
          },
        );
      };
      const signIn = () => {
        const now = new Date();
        send(userInfoFrame(now, -now.getTimezoneOffset(), KITCHEN_USER_ID), 'aanmelding');
      };
      const cancelRetry = () => {
        if (retry) clearTimeout(retry);
        retry = null;
      };

      const unlisten = bt.listen(
        deviceId,
        (event) => {
          if (stopped) return;
          if (event.type === 'error') {
            note(event.message, event.characteristicUUID ?? '');
            return;
          }
          if (event.type === 'disconnected') {
            cancelRetry();
            note('Keukenweegschaal: verbinding verbroken');
            return;
          }
          if (event.type === 'connected') {
            lastHex = '';
            repliedAt = null;
            cancelRetry();
            if (!event.characteristics.some((c) => sameUUID(c.uuid, WRITE_CHARACTERISTIC) && c.writable)) {
              note('Keukenweegschaal: geen kenmerk FFB1 voor de aanmelding');
              return;
            }
            signIn();
            retry = setTimeout(signIn, SIGN_IN_RETRY_MS);
            return;
          }

          cancelRetry();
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
          if (frame?.cmd === KITCHEN_CMD.funInfo) {
            // De weegschaal herhaalt dit tot ze antwoord heeft; daarna begint ze met gewichten.
            const now = event.at.getTime();
            if (repliedAt === null || now - repliedAt >= REPLY_INTERVAL_MS) {
              repliedAt = now;
              send(appReplyFrame(KITCHEN_CMD.funInfo), 'antwoord');
            }
          }
          const weight = frame && decodeWeight(frame);
          if (weight) onWeight(weight.grams, weight.stable);
        },
        [SCALE_SERVICE],
      );

      return () => {
        stopped = true;
        cancelRetry();
        unlisten();
      };
    },
  };
}
