import { toHex } from '@/services/bluetooth/bytes';
import { frameLog, type FrameLog } from '@/services/bluetooth/log';
import type { BluetoothService, LinkEvent, NearbyDevice } from '@/services/bluetooth/types';
import { sameUUID, shortUUID } from '@/services/bluetooth/uuid';

import { createFrameDecoder, frameVerdict, type FrameDecoder, type ScaleFrame } from './protocol';
import { sessionStep, startSession, type SessionResult } from './session';
import type { Measurement, ScaleReading, ScaleService } from './types';

/** Dienst van de Fitdays/Chipsea-weegschalen in alle drie de bronnen. */
export const SCALE_SERVICE = 'FFB0';
/** Na een stabiel gewicht zo lang wachten op het eindresultaat met impedantie; daarna telt alleen het gewicht. */
export const FINAL_WAIT_MS = 15000;
/** Zonder bruikbare meting stopt de sessie na deze tijd. */
export const MEASURE_TIMEOUT_MS = 60000;

/** Namen uit de bronnen: Lefu/JEETIF (fitdays-lefu-scale), MY_SCALE (openScale 1534), Taylor 5331891. */
const BODY_SCALE_NAMES = ['MY_SCALE', 'JEETI', '5331891'];

export function hasBodyScaleName(name: string | null): boolean {
  const upper = name?.trim().toUpperCase() ?? '';
  return BODY_SCALE_NAMES.some((n) => upper.startsWith(n));
}

/** Adverteert de dienst FFB0 of heeft een naam uit de bronnen. */
export function isBodyScale(device: NearbyDevice): boolean {
  return device.serviceUUIDs.some((u) => sameUUID(u, SCALE_SERVICE)) || hasBodyScaleName(device.name);
}

function reading(show: ScaleFrame, result: SessionResult | null): ScaleReading | null {
  if (show.kind === 'live') return show;
  if (show.kind === 'final') return { kind: 'final', weightKg: show.weightKg, impedanceOhm: result?.impedanceOhm ?? show.impedanceOhm };
  return null;
}

/**
 * Personenweegschaal over Bluetooth LE: alleen luisteren op FFB0. Elke melding gaat met het oordeel van de decoder in
 * het log (Diagnose), en alleen wat de sessieregels toelaten komt op het scherm.
 */
export function bleScale(bt: BluetoothService, log: FrameLog = frameLog): ScaleService {
  return {
    scan: (onDevice) => {
      const seen = new Set<string>();
      return bt.scan((d) => {
        if (seen.has(d.id) || !isBodyScale(d)) return;
        seen.add(d.id);
        onDevice({ id: d.id, name: d.name?.trim() || 'Weegschaal' });
      });
    },

    measure: (deviceId, onFrame): Measurement => {
      let state = startSession();
      let finished = false;
      let stop: () => void = () => undefined;
      let finalTimer: ReturnType<typeof setTimeout> | null = null;
      const decoders = new Map<string, FrameDecoder>();
      let settle: { resolve: (r: SessionResult) => void; reject: (e: Error) => void } | null = null;
      const result = new Promise<SessionResult>((resolve, reject) => {
        settle = { resolve, reject };
      });

      const finish = (outcome: { value: SessionResult } | { error: Error }) => {
        if (finished) return;
        finished = true;
        clearTimeout(timeout);
        if (finalTimer) clearTimeout(finalTimer);
        stop();
        if ('error' in outcome) settle?.reject(outcome.error);
        else settle?.resolve(outcome.value);
      };
      const stableOnly = (): SessionResult | null =>
        state.stableKg !== null ? { weightKg: state.stableKg, impedanceOhm: null } : null;

      const timeout = setTimeout(() => finish({ error: new Error('Geen meting ontvangen van de weegschaal') }), MEASURE_TIMEOUT_MS);

      const onEvent = (event: LinkEvent) => {
        if (finished) return;
        if (event.type === 'connected') {
          const listens = event.characteristics.some((c) => c.notifies && sameUUID(c.serviceUUID, SCALE_SERVICE));
          if (!listens) finish({ error: new Error('Deze weegschaal wordt nog niet herkend. Bekijk de berichten in Diagnose.') });
          return;
        }
        if (event.type === 'error') {
          finish({ error: new Error(event.message) });
          return;
        }
        if (event.type === 'disconnected') {
          const r = stableOnly();
          finish(r ? { value: r } : { error: new Error('De verbinding met de weegschaal is verbroken') });
          return;
        }
        const characteristic = shortUUID(event.characteristicUUID);
        let decode = decoders.get(characteristic);
        if (!decode) {
          decode = createFrameDecoder();
          decoders.set(characteristic, decode);
        }
        const decoded = decode(event.bytes);
        log.append({
          at: event.at,
          source: 'weegschaal',
          device: deviceId,
          characteristic,
          hex: toHex(event.bytes),
          verdict: frameVerdict(decoded),
        });
        if (!decoded.frame) return;
        const wasStable = state.stableKg !== null;
        const step = sessionStep(state, decoded.frame);
        state = step.state;
        const shown = step.show ? reading(step.show, step.result) : null;
        if (shown) onFrame(shown);
        if (step.result) {
          finish({ value: step.result });
        } else if (!wasStable && state.stableKg !== null) {
          finalTimer = setTimeout(() => {
            const r = stableOnly();
            if (r) finish({ value: r });
          }, FINAL_WAIT_MS);
        }
      };

      stop = bt.listen(deviceId, onEvent, [SCALE_SERVICE]);
      // Mocht de verbinding al tijdens listen() afgelopen zijn, dan alsnog netjes opruimen.
      if (finished) stop();
      return { result, cancel: () => finish({ error: new Error('Meting gestopt') }) };
    },
  };
}
