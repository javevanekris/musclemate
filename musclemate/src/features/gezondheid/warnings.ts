import { dayNl, toISODate } from '@/domain/dates';
import { hematocritAlert, overdueDraws } from '@/domain/labs';
import { ALERT_DAYS, HIGH_DIASTOLIC, HIGH_SYSTOLIC, pressureAlert } from '@/domain/pressure';
import type { LabDraw, PlannedDraw, Pressure } from '@/domain/types';

import { pressureText, rangeText, valueText, type Tab } from './text';

export type Warning = { key: string; title: string; text: string; tab: Tab };

const DOCTOR = 'Ga hiermee naar een arts.';

/** Wat nu je aandacht vraagt. De app stelt geen diagnose: bij een waarde boven de grens is het advies een arts. */
export function warnings(data: { labs: LabDraw[]; planned: PlannedDraw[]; pressures: Pressure[] }, now: Date): Warning[] {
  const list: Warning[] = [];

  const hematocrit = hematocritAlert(data.labs);
  if (hematocrit) {
    const range = rangeText(hematocrit.value);
    list.push({
      key: 'hematocriet',
      title: 'Hematocriet boven het bereik',
      text: `${valueText(hematocrit.value)} op ${dayNl(hematocrit.date, now)}${range ? `, het bereik is ${range}` : ''}. ${DOCTOR}`,
      tab: 'bloedwaarden',
    });
  }

  const pressure = pressureAlert(data.pressures, now);
  if (pressure) {
    list.push({
      key: 'bloeddruk',
      title: `Bloeddruk herhaaldelijk boven ${HIGH_SYSTOLIC}/${HIGH_DIASTOLIC}`,
      text: `Gemiddeld ${pressureText(pressure)} over ${pressure.count} metingen in ${ALERT_DAYS} dagen. ${DOCTOR}`,
      tab: 'bloeddruk',
    });
  }

  const overdue = overdueDraws(data.planned, toISODate(now));
  if (overdue.length === 1) {
    list.push({
      key: 'afname',
      title: 'Bloedafname verlopen',
      text: `${overdue[0].label} stond gepland op ${dayNl(overdue[0].date, now)}.`,
      tab: 'bloedwaarden',
    });
  } else if (overdue.length > 1) {
    list.push({
      key: 'afname',
      title: 'Bloedafnames verlopen',
      text: `${overdue.length} geplande afnames zijn voorbij, de oudste van ${dayNl(overdue[0].date, now)}.`,
      tab: 'bloedwaarden',
    });
  }
  return list;
}
