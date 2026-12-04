/*
 * De agenda van het toestel, alleen lezen. Staat een Google-account in de Agenda van iOS, dan zitten die afspraken
 * erbij. Dit bestand is de variant zonder agenda (web, het artifact en de tests); de iPhone heeft index.ios.ts.
 */
import type { AgendaEvent } from '@/domain/agenda';

export type AgendaResult = { ok: true; events: AgendaEvent[] } | { ok: false; reason: 'geweigerd' | 'fout' };

export interface Agenda {
  available: boolean;
  /** Vraagt zo nodig om toestemming en geeft de afspraken tussen from en to. */
  events(from: Date, to: Date): Promise<AgendaResult>;
}

export const agenda: Agenda = {
  available: false,
  events: async () => ({ ok: true, events: [] }),
};
