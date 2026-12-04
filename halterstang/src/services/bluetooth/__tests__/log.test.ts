import { createFrameLog, logText, type LogEntry } from '../log';

const entry = (n: number, over: Partial<LogEntry> = {}): LogEntry => ({
  at: new Date(2026, 11, 4, 7, 5, 12, n),
  source: 'diagnose',
  device: 'MY_SCALE',
  characteristic: 'FFB2',
  hex: 'AC 27',
  verdict: 'Onbekend bericht',
  ...over,
});

describe('createFrameLog', () => {
  it('bewaart berichten in volgorde en meldt elke wijziging', () => {
    const log = createFrameLog();
    const seen: number[] = [];
    const off = log.subscribe(() => seen.push(log.entries().length));
    log.append(entry(1));
    log.append(entry(2));
    expect(log.entries().map((e) => e.at.getMilliseconds())).toEqual([1, 2]);
    log.clear();
    expect(log.entries()).toEqual([]);
    off();
    log.append(entry(3));
    expect(seen).toEqual([1, 2, 0]);
  });

  it('houdt alleen de laatste berichten tot de grens', () => {
    const log = createFrameLog(3);
    for (let i = 0; i < 5; i++) log.append(entry(i));
    expect(log.entries().map((e) => e.at.getMilliseconds())).toEqual([2, 3, 4]);
  });

  it('geeft dezelfde lijst terug zolang er niets verandert', () => {
    const log = createFrameLog();
    log.append(entry(1));
    expect(log.entries()).toBe(log.entries());
  });
});

describe('logText', () => {
  it('één regel per bericht met tijd, bron, apparaat, kenmerk, bytes en oordeel', () => {
    const text = logText([
      entry(45, { source: 'weegschaal', hex: 'AC 27 00 69', verdict: 'AC 27 D5: live gewicht 88,97 kg, nog niet stabiel' }),
    ]);
    expect(text).toBe(
      'Halterstang Bluetooth-log, 1 bericht\n' +
        '07:05:12.045  weegschaal  MY_SCALE  FFB2  AC 27 00 69  AC 27 D5: live gewicht 88,97 kg, nog niet stabiel',
    );
  });

  it('meervoud en een leeg log', () => {
    expect(logText([entry(1), entry(2)]).split('\n')[0]).toBe('Halterstang Bluetooth-log, 2 berichten');
    expect(logText([])).toBe('Halterstang Bluetooth-log, 0 berichten');
  });
});
