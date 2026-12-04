import { EntityTypes, getCalendars, listEvents, requestCalendarPermissions } from 'expo-calendar';

import type { Agenda } from './index';

const iso = (d: string | Date) => new Date(d).toISOString();

export const agenda: Agenda = {
  available: true,
  events: async (from, to) => {
    try {
      const permission = await requestCalendarPermissions();
      if (!permission.granted) return { ok: false, reason: 'geweigerd' };
      const calendars = await getCalendars(EntityTypes.EVENT);
      if (calendars.length === 0) return { ok: true, events: [] };
      const found = await listEvents(calendars, from, to);
      return {
        ok: true,
        events: found.map((e) => ({ id: e.id, title: e.title ?? '', start: iso(e.startDate), end: iso(e.endDate), allDay: e.allDay === true })),
      };
    } catch {
      return { ok: false, reason: 'fout' };
    }
  },
};
