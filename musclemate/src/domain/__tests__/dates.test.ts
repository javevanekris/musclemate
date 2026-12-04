import {
  addDays, isoWeek, monthNl, shortDateNl, sinceNl, startOfWeek, timeHM, toISODate, weekdayLongNl, weekdayNl,
} from '../dates';

describe('dates', () => {
  const d = new Date(2026, 11, 3, 12); // donderdag, ISO-week 49
  it('basis', () => {
    expect(toISODate(d)).toBe('2026-12-03');
    expect(isoWeek(d)).toBe(49);
    expect(weekdayNl(d)).toBe('do');
    expect(toISODate(startOfWeek(d))).toBe('2026-11-30');
  });
  it('zondag hoort bij de week van de maandag ervoor', () => {
    expect(toISODate(startOfWeek(new Date(2026, 11, 6)))).toBe('2026-11-30');
    expect(weekdayNl(new Date(2026, 11, 6))).toBe('zo');
  });
  it('addDays over maandgrens', () => {
    expect(toISODate(addDays(d, 30))).toBe('2027-01-02');
  });
  it('isoWeek rond jaarwisseling', () => {
    expect(isoWeek(new Date(2026, 11, 31))).toBe(53);
    expect(isoWeek(new Date(2027, 0, 1))).toBe(53);
  });
  it('sinceNl noemt de dag erbij als het niet vandaag was', () => {
    const now = new Date(2026, 11, 3, 17);
    expect(sinceNl(new Date(2026, 11, 3, 7, 5), now)).toBe('07:05');
    expect(sinceNl(new Date(2026, 11, 2, 22, 10), now)).toBe('gisteren 22:10');
    expect(sinceNl(new Date(2026, 10, 26, 9, 0), now)).toBe('26 nov 09:00');
    // Net na middernacht is een training van 23:50 er een van gisteren.
    expect(sinceNl(new Date(2026, 11, 2, 23, 50), new Date(2026, 11, 3, 0, 5))).toBe('gisteren 23:50');
  });
  it('timeHM', () => {
    expect(timeHM(new Date(2026, 11, 3, 7, 5))).toBe('07:05');
  });
  it('namen van dagen en maanden', () => {
    expect(weekdayLongNl(d)).toBe('donderdag');
    expect(weekdayLongNl(new Date(2026, 11, 6))).toBe('zondag');
    expect(monthNl(d)).toBe('december');
    expect(monthNl(new Date(2026, 2, 1))).toBe('maart');
    expect(shortDateNl(new Date(2026, 10, 26))).toBe('26 nov');
    expect(shortDateNl(new Date(2026, 2, 5))).toBe('5 mrt');
  });
});
