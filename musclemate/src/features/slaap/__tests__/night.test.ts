import { nightSpan } from '../NightTimeline';
import { bedLabel } from '../stats';

const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute).toISOString();

describe('nightSpan', () => {
  it('geeft begin en eind in minuten vanaf 22:00', () => {
    expect(nightSpan(at(2, 23, 30), at(3, 7))).toEqual({ from: 90, to: 540 });
  });

  it('wie na 10 uur opstaat houdt een balk tot het eind van de tijdlijn', () => {
    expect(nightSpan(at(2, 23, 30), at(3, 11))).toEqual({ from: 90, to: 600 });
  });

  it('naar bed voor 22:00 of na middernacht blijft binnen de tijdlijn', () => {
    expect(nightSpan(at(2, 21), at(3, 6))).toEqual({ from: 0, to: 480 });
    expect(nightSpan(at(3, 1), at(3, 9))).toEqual({ from: 180, to: 600 });
  });
});

describe('bedLabel', () => {
  const now = new Date(2026, 11, 3, 9);

  it('noemt de dag waarop je echt naar bed ging', () => {
    expect(bedLabel(at(2, 23, 38), now)).toBe('Naar bed, gisteren');
    // Na middernacht naar bed is niet gisteren.
    expect(bedLabel(at(3, 0, 30), now)).toBe('Naar bed, vannacht');
    expect(bedLabel(at(1, 23), now)).toBe('Naar bed, dinsdag');
  });
});
