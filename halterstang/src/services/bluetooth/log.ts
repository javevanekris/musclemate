import { timeHM } from '@/domain/dates';

/** Eén binnengekomen Bluetooth-bericht met het oordeel van de decoder. Blijft op het toestel. */
export interface LogEntry {
  at: Date;
  source: 'diagnose' | 'weegschaal' | 'keukenweegschaal';
  /** Naam of id van het apparaat. */
  device: string;
  characteristic: string;
  hex: string;
  verdict: string;
}

export interface FrameLog {
  append(entry: LogEntry): void;
  /** Oudste eerst; dezelfde lijst zolang er niets verandert (geschikt voor useSyncExternalStore). */
  entries(): readonly LogEntry[];
  clear(): void;
  subscribe(listener: () => void): () => void;
}

export const LOG_LIMIT = 500;

export function createFrameLog(limit = LOG_LIMIT): FrameLog {
  let list: readonly LogEntry[] = [];
  const listeners = new Set<() => void>();
  const changed = () => listeners.forEach((l) => l());
  return {
    append: (entry) => {
      const next = [...list, entry];
      list = next.length > limit ? next.slice(next.length - limit) : next;
      changed();
    },
    entries: () => list,
    clear: () => {
      list = [];
      changed();
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

/** Het log van de app: Diagnose, de weegschaal en de keukenweegschaal schrijven hierin. Alleen in het geheugen. */
export const frameLog = createFrameLog();

const stamp = (d: Date) => `${timeHM(d)}:${String(d.getSeconds()).padStart(2, '0')}.${String(d.getMilliseconds()).padStart(3, '0')}`;

/** Tekst om te delen: een kopregel en één regel per bericht. */
export function logText(entries: readonly LogEntry[]): string {
  const head = `Halterstang Bluetooth-log, ${entries.length} ${entries.length === 1 ? 'bericht' : 'berichten'}`;
  const lines = entries.map((e) => [stamp(e.at), e.source, e.device, e.characteristic, e.hex, e.verdict].join('  '));
  return [head, ...lines].join('\n');
}
