import {
  addFix, distanceM, thinPoints, withTail, fastestSplit, gpsQuality, rideIntensity, rideMet, segments, summarize,
} from '../ride';
import type { RidePoint } from '../ride';
import type { Fix, RideKind } from '../types';

const T0 = Date.UTC(2026, 11, 5, 10, 0, 0);
const M_PER_DEG = 111194.9;

/** Rij punten naar het noorden: een beginpunt, daarna per been `sec` punten, één per seconde. */
function track(kind: RideKind, legs: { kmh: number; sec: number; ios?: boolean }[], start = T0): RidePoint[] {
  let lat = 52;
  let t = start;
  let points: RidePoint[] = addFix(kind, [], { lat, lon: 5, t, acc: 5, kmh: null });
  for (const leg of legs) {
    for (let i = 0; i < leg.sec; i++) {
      lat += leg.kmh / 3.6 / M_PER_DEG;
      t += 1000;
      const fix: Fix = { lat, lon: 5, t, acc: 5, kmh: leg.ios ? leg.kmh : null };
      points = addFix(kind, points, fix);
    }
  }
  return points;
}

describe('ride', () => {
  it('afstand tussen twee punten', () => {
    expect(distanceM({ lat: 52, lon: 5 }, { lat: 52.001, lon: 5 })).toBeCloseTo(111.19, 1);
  });
  it('MET per snelheid', () => {
    expect(rideMet('wandelen', 2)).toBe(2.0);
    expect(rideMet('wandelen', 3.2)).toBe(2.8);
    expect(rideMet('wandelen', 4.4)).toBeCloseTo(3.25, 5);
    expect(rideMet('wandelen', 5)).toBeCloseTo(3.7, 5);
    expect(rideMet('wandelen', 9)).toBe(8.3);
    expect(rideMet('fietsen', 15.9)).toBe(4.0);
    expect(rideMet('fietsen', 16)).toBe(6.8);
    expect(rideMet('fietsen', 24.9)).toBe(10.0);
    expect(rideMet('fietsen', 32)).toBe(12.0);
    expect(rideMet('fietsen', 32.1)).toBe(15.8);
  });
  it('intensiteit uit de gemiddelde snelheid', () => {
    expect(rideIntensity('wandelen', 3.9)).toBe('rustig');
    expect(rideIntensity('wandelen', 4)).toBe('gemiddeld');
    expect(rideIntensity('wandelen', 6)).toBe('zwaar');
    expect(rideIntensity('fietsen', 15.9)).toBe('rustig');
    expect(rideIntensity('fietsen', 21.9)).toBe('gemiddeld');
    expect(rideIntensity('fietsen', 22)).toBe('zwaar');
  });
  it('slechte nauwkeurigheid en sprongen tellen niet mee', () => {
    const p = track('fietsen', [{ kmh: 20, sec: 10 }]);
    const last = p[p.length - 1];
    expect(addFix('fietsen', p, { ...last, t: last.t + 1000, acc: 31 })).toBe(p);
    expect(addFix('fietsen', p, { ...last, lat: last.lat + 0.0002, t: last.t + 1000 })).toBe(p); // 22 m in 1 s = 80 km/u
    expect(addFix('wandelen', p, { ...last, lat: last.lat + 0.00005, t: last.t + 1000 })).toBe(p); // 5,6 m in 1 s = 20 km/u
  });
  it('na een gat telt een punt altijd mee, met markering', () => {
    const p = track('fietsen', [{ kmh: 20, sec: 10 }]);
    const last = p[p.length - 1];
    const next = addFix('fietsen', p, { ...last, lat: last.lat + 0.05, t: last.t + 16000 });
    expect(next[next.length - 1].brk).toBe('gat');
    expect(addFix('fietsen', p, { ...last, t: last.t + 1000 }, true).at(-1)?.brk).toBe('pauze');
  });
  it('fietsen op 20 km/u, 10 minuten, 80 kg', () => {
    const s = summarize('fietsen', track('fietsen', [{ kmh: 20, sec: 600 }]), 80);
    expect(s.distanceKm).toBeCloseTo(3.333, 2);
    expect(s.movingSec).toBeCloseTo(600, -1);
    expect(s.stoppedSec).toBe(0);
    expect(s.avgKmh).toBeCloseTo(20, 0);
    expect(s.maxKmh).toBeCloseTo(20, 0);
    expect(s.kcal).toBeGreaterThanOrEqual(105);
    expect(s.kcal).toBeLessThanOrEqual(107); // 8,0 × 80 × 1/6 = 106,7
    expect(s.splits.map((x) => x.km)).toEqual([1, 1, 1, expect.closeTo(0.333, 2)]);
    expect(s.splits[0].sec).toBeCloseTo(180, 0);
    expect(fastestSplit(s.splits)).not.toBeNull();
    expect(s.motion).toBe('rijdt');
  });
  it('wandelen op 5 km/u, 30 minuten, 80 kg', () => {
    const s = summarize('wandelen', track('wandelen', [{ kmh: 5, sec: 1800 }]), 80);
    expect(s.kcal).toBeGreaterThanOrEqual(146);
    expect(s.kcal).toBeLessThanOrEqual(149); // 3,7 × 80 × 0,5 = 148
    expect(s.intensity).toBe('gemiddeld');
  });
  it('auto-pauze bij een stoplicht', () => {
    const s = summarize('fietsen', track('fietsen', [{ kmh: 20, sec: 60 }, { kmh: 0, sec: 60 }, { kmh: 20, sec: 60 }]), 80);
    expect(s.stoppedSec).toBeGreaterThan(40);
    expect(s.stoppedSec).toBeLessThan(56);
    expect(s.movingSec + s.stoppedSec).toBeCloseTo(180, -1);
    expect(s.distanceKm).toBeCloseTo(0.667, 1);
  });
  it('auto-pauze met iOS-snelheid', () => {
    const p = track('fietsen', [{ kmh: 20, sec: 60, ios: true }, { kmh: 0, sec: 30, ios: true }]);
    const s = summarize('fietsen', p, 80);
    expect(s.motion).toBe('stil');
    expect(s.kmhNow).toBe(0);
    expect(s.stoppedSec).toBeGreaterThan(10);
  });
  it('kort onder de drempel telt als beweging', () => {
    const s = summarize('fietsen', track('fietsen', [{ kmh: 20, sec: 60 }, { kmh: 0, sec: 3 }, { kmh: 20, sec: 60 }]), 80);
    expect(s.stoppedSec).toBe(0);
  });
  it('een gat met fietssnelheid telt als beweging, een gat op de plek als stilstand', () => {
    const before = track('fietsen', [{ kmh: 20, sec: 30 }]);
    const last = before[before.length - 1];
    const moved = addFix('fietsen', before, { ...last, lat: last.lat + (20 / 3.6 * 40) / 111194.9, t: last.t + 40000 });
    expect(summarize('fietsen', moved, 80).movingSec).toBeCloseTo(70, -1);
    const stayed = addFix('fietsen', before, { ...last, t: last.t + 40000 });
    expect(summarize('fietsen', stayed, 80).stoppedSec).toBeCloseTo(40, -1);
  });
  it('een handmatige pauze telt nergens mee', () => {
    const p = track('fietsen', [{ kmh: 20, sec: 60 }]);
    const last = p[p.length - 1];
    const after = addFix('fietsen', p, { ...last, lat: last.lat + 0.01, t: last.t + 120000 }, true);
    const s = summarize('fietsen', after, 80);
    expect(s.movingSec).toBeCloseTo(60, -1);
    expect(s.stoppedSec).toBe(0);
    expect(s.distanceKm).toBeCloseTo(0.333, 1);
    expect(segments(after)).toHaveLength(2);
  });
  it('één uitschieter wordt geen record', () => {
    const p = track('fietsen', [{ kmh: 20, sec: 60 }]);
    const last = p[p.length - 1];
    const spike = addFix('fietsen', p, { ...last, lon: last.lon + 0.0002, t: last.t + 1000 }); // 14 m opzij
    expect(summarize('fietsen', spike, 80).maxKmh).toBeLessThan(25);
  });
  describe('uitschieter wordt geen record', () => {
    const M_LON = M_PER_DEG * Math.cos((52 * Math.PI) / 180);
    /** Rijdt 20 km/u naar het noorden vanaf het laatste punt, één punt per seconde; dlon schuift de hele rij opzij. */
    const ride = (p: RidePoint[], sec: number, dlon = 0): RidePoint[] => {
      let out = p;
      for (let i = 1; i <= sec; i++) {
        const { brk: _brk, ...last } = out[out.length - 1];
        out = addFix('fietsen', out, { ...last, lat: last.lat + 20 / 3.6 / M_PER_DEG, lon: last.lon + dlon, t: last.t + 1000 });
        dlon = 0;
      }
      return out;
    };
    it('op het eerste punt van de rit', () => {
      let p = addFix('fietsen', [], { lat: 52, lon: 5, t: T0, acc: 5, kmh: null });
      p = addFix('fietsen', p, { lat: 52 + 20 / 3.6 / M_PER_DEG, lon: 5 + 15 / M_LON, t: T0 + 1000, acc: 5, kmh: null }); // 15 m opzij
      expect(p).toHaveLength(2);
      expect(summarize('fietsen', ride(p, 60), 80).maxKmh).toBeLessThan(25);
    });
    it('op het eerste punt na een handmatige pauze', () => {
      const before = track('fietsen', [{ kmh: 20, sec: 60 }]);
      const last = before[before.length - 1];
      const p = addFix('fietsen', before, { ...last, lon: last.lon + 15 / M_LON, t: last.t + 120000, kmh: null }, true);
      expect(p.at(-1)?.brk).toBe('pauze');
      // de volgende punten liggen weer op de echte lijn: de eerste 15 m terug
      expect(summarize('fietsen', ride(p, 60, -15 / M_LON), 80).maxKmh).toBeLessThan(25);
    });
    it('op het eerste punt na een gat, en het gat zelf telt niet', () => {
      const before = track('fietsen', [{ kmh: 20, sec: 30 }]);
      const last = before[before.length - 1];
      // 16 s zonder punt: 88,9 m vooruit en 80 m opzij is 26,9 km/u rechte snelheid, hoger dan de echte 20.
      const p = addFix('fietsen', before, { ...last, lat: last.lat + (20 / 3.6 * 16) / M_PER_DEG, lon: last.lon + 80 / M_LON, t: last.t + 16000 });
      expect(p.at(-1)?.brk).toBe('gat');
      expect(summarize('fietsen', ride(p, 60), 80).maxKmh).toBeLessThan(25);
    });
  });
  it('lege rit', () => {
    expect(summarize('fietsen', [], 80)).toMatchObject({ distanceKm: 0, movingSec: 0, avgKmh: 0, kcal: 0, splits: [] });
  });
  it('gps-kwaliteit', () => {
    const p = track('fietsen', [{ kmh: 20, sec: 5 }]);
    const t = p[p.length - 1].t;
    expect(gpsQuality([], null, t, false)).toBe('zoeken');
    expect(gpsQuality(p, { ...p[4], acc: 5 }, t + 1000, false)).toBe('goed');
    expect(gpsQuality(p, { ...p[4], acc: 25 }, t + 1000, false)).toBe('zwak');
    expect(gpsQuality(p, p[4], t + 16000, false)).toBe('geen');
    expect(gpsQuality(p, p[4], t + 16000, true)).not.toBe('geen');
  });
});

describe('thinPoints', () => {
  const line = (n: number, stepM: number): RidePoint[] =>
    Array.from({ length: n }, (_, i) => ({ lat: 52 + (i * stepM) / M_PER_DEG, lon: 5, t: T0 + i * 1000, acc: 5, kmh: null }));

  it('laat punten dichter dan 5 m bij het vorige getekende punt weg', () => {
    const pts = line(21, 1); // 20 m, elke meter een punt
    const out = thinPoints(pts).kept;
    expect(out.length).toBeLessThan(6);
    expect(out[0]).toBe(pts[0]);
    for (let i = 1; i < out.length; i++) expect(distanceM(out[i - 1], out[i])).toBeGreaterThanOrEqual(5);
  });

  it('houdt alles bij punten die ver uit elkaar liggen', () => {
    expect(thinPoints(line(10, 10)).kept).toHaveLength(10);
  });

  it('gaat verder waar hij was en geeft hetzelfde als in een keer', () => {
    const pts = line(60, 1);
    const part = thinPoints(pts.slice(0, 25));
    const more = thinPoints(pts, 5, part);
    expect(more.seen).toBe(60);
    expect(more.kept).toEqual(thinPoints(pts).kept);
    expect(part.kept.length).toBeLessThan(more.kept.length); // de oude stand blijft ongemoeid
  });

  it('withTail zet het laatste punt erbij als dat wegviel', () => {
    const pts = line(8, 1);
    const thin = thinPoints(pts);
    expect(withTail(thin, pts).at(-1)).toBe(pts[7]);
    expect(withTail(thinPoints(line(1, 1)), line(0, 1))).toEqual(thinPoints(line(1, 1)).kept);
  });
});
