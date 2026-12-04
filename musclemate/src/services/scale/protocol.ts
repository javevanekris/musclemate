import { kg } from '@/domain/format';

/*
 * Berichten van personenweegschalen met de Fitdays/Chipsea-dienst FFB0. Drie families, elk uit een openbare bron met
 * echte opnames; de tests gebruiken die opnames letterlijk. Een frame dat niet precies klopt (lengte, checksum,
 * type) levert geen gewicht op: het komt alleen ruw in Diagnose. Er wordt geen layout verzonnen.
 *
 * Bronnen en licenties:
 * - AC 27: openScale issue 1534 (github.com/oliexdev/openScale, GPL-3.0). Alleen de beschrijving in het issue is
 *   gevolgd (offsets, checksum); er is geen code overgenomen.
 * - Lefu: Dan Whelan, github.com/dandwhelan/fitdays-lefu-scale (MIT).
 * - Sacoma: Yunus Gungor, github.com/ynsgnr/sacoma-lib (MIT).
 * De layout van de Lefu- en Sacoma-decoders komt uit die twee projecten (Copyright (c) hun auteurs).
 */

/** Wat een frame betekent, los van de verbinding. */
export type ScaleFrame =
  | { kind: 'live'; weightKg: number; stable: boolean }
  | {
      kind: 'final';
      weightKg: number;
      /** Impedantie van het hele lichaam in ohm (4 elektrodes); null zonder contact of bij 8 elektrodes. */
      impedanceOhm: number | null;
      /** Acht elektrodes: tien segmentwaarden in ohm, zie session.ts voor de volgorde. */
      impedancesOhm?: number[];
    }
  | { kind: 'stored'; weightKg: number; at: Date };

export type Family = 'ac27' | 'lefu' | 'sacoma';

export interface Decoded {
  /** De herkende familie, of null als lengte of checksum bij geen enkele familie klopt. */
  family: Family | null;
  /** Berichttype (byte), null als dat niet te bepalen is. */
  type: number | null;
  /** Het gedecodeerde frame, of null als het type (nog) niet gedecodeerd wordt. */
  frame: ScaleFrame | null;
  /** Sacoma: eerste stuk van een bericht over meerdere frames; de rest komt nog. */
  partial?: true;
}

const NONE: Decoded = { family: null, type: null, frame: null };

const u16 = (b: Uint8Array, i: number) => (b[i] << 8) | b[i + 1];
const u24 = (b: Uint8Array, i: number) => (b[i] << 16) | (b[i + 1] << 8) | b[i + 2];
const u32 = (b: Uint8Array, i: number) => ((b[i] << 24) >>> 0) + u24(b, i + 1);
const sum = (b: Uint8Array, from: number, to: number) => {
  let s = 0;
  for (let i = from; i <= to; i++) s += b[i];
  return s;
};
/**
 * Gewicht in kg uit een big-endian u24 in grammen. Alleen de onderste 18 bits zijn gewicht (tot 262 kg); de zes bits
 * erboven zijn vlaggen. De bronnen voor Lefu en Sacoma noemen die vlaggen niet omdat ze in hun opnames nul zijn. De
 * Evolve EV10765 zet ze wel (0x60): zonder masker gaf 89,35 kg in de app 6380,8 kg.
 */
const weightKg = (b: Uint8Array, i: number) => (u24(b, i) & 0x3ffff) / 1000;

/** Tien impedanties van 0,1 ohm; alleen nullen betekent geen contact met de handgreep. */
function impedances(b: Uint8Array, offset: number): number[] | null {
  const list: number[] = [];
  for (let i = 0; i < 10; i++) list.push(u16(b, offset + 2 * i) / 10);
  return list.some((v) => v > 0) ? list : null;
}

function final(weightKg: number, segments: number[] | null): ScaleFrame {
  return segments ? { kind: 'final', weightKg, impedanceOhm: null, impedancesOhm: segments } : { kind: 'final', weightKg, impedanceOhm: null };
}

/*
 * AC 27. Bron: openScale issue 1534 (beschrijving), ALPHA Smart Scale PRO 3 en Taylor 5331891. Dienst FFB0, meldingen op FFB2.
 * 20 bytes: AC 27, inhoud op 2..17, type op 18, checksum op 19.
 * Checksum: som van bytes 2 tot en met 18, onderste vijf bits, gelijk aan byte 19 & 0x1F (Taylor zet daar ook 0x20).
 * Gewicht: onderste 18 bits van een big-endian u24, in grammen.
 * - D5 live: gewicht op byte 3 (de opnames geven op byte 8 bij D5 0,256 kg, de bron en
 *   de opnames zeggen byte 3). Stabiel als byte 2 bit 7 (0x80) heeft.
 * - D6 eindresultaat: impedantie u16 op byte 4 (0 is geen contact), gewicht op byte 8.
 * - D8 opgeslagen meting: Unix-tijd u32 op byte 3, gewicht op byte 8.
 */
function decodeAc27(b: Uint8Array): Decoded | null {
  if (b.length !== 20 || b[0] !== 0xac || b[1] !== 0x27) return null;
  if ((sum(b, 2, 18) & 0x1f) !== (b[19] & 0x1f)) return null;
  const type = b[18];
  const weight = (i: number) => weightKg(b, i);
  switch (type) {
    case 0xd5:
      return { family: 'ac27', type, frame: { kind: 'live', weightKg: weight(3), stable: (b[2] & 0x80) !== 0 } };
    case 0xd6: {
      const ohm = u16(b, 4);
      return { family: 'ac27', type, frame: { kind: 'final', weightKg: weight(8), impedanceOhm: ohm > 0 ? ohm : null } };
    }
    case 0xd8:
      return { family: 'ac27', type, frame: { kind: 'stored', weightKg: weight(8), at: new Date(u32(b, 3) * 1000) } };
    default:
      return { family: 'ac27', type, frame: null };
  }
}

/*
 * Lefu, 8 elektrodes. Bron: github.com/dandwhelan/fitdays-lefu-scale (MIT), docs en tests/test_protocol.py,
 * JEETIF2421. Dienst FFB0, A2 op FFB2 (notify), A7 op FFB3 (indicate).
 * Omslag: [volgnummer][lengte u16 BE][deel][type][inhoud][checksum]; totale lengte = lengte + 5.
 * Checksum: (type + som van de inhoud) & 0x1F. De JEETIF uit de bron zet er 0x20 bij behalve bij type A2; de Evolve
 * EV10765 doet dat nooit. Alleen de onderste vijf bits worden daarom vergeleken, net als bij AC 27.
 * - A2 live (12 bytes): status op byte 5 (01 meten, 03 vast, 00 uit), gewicht op byte 7 (u24, onderste 18 bits, grammen).
 * - A7 resultaat: gewicht u24 in grammen op byte 10, tien impedanties u16 van 0,1 ohm vanaf byte 15. 40 bytes bij de
 *   JEETIF, 43 bij de Evolve (drie bytes na het apparaatnummer, betekenis onbekend). Andere lengtes: niet gedecodeerd.
 * Andere typen (AA hallo, A0 bevestiging, A5 opgeslagen) worden herkend maar niet gedecodeerd: de layout van A5
 * staat niet in de bron. De JEETIF meet de impedanties pas na een handdruk (schrijven naar FFB1). De Evolve stuurt
 * A7 uit zichzelf, zo'n 13 seconden na het eerste A2 met status 03 (eigen opname, 2026-12-04). De app luistert alleen.
 */
const LEFU_RESULT_LENGTHS = [40, 43];

function decodeLefu(b: Uint8Array): Decoded | null {
  if (b.length < 6 || b.length !== u16(b, 1) + 5) return null;
  const type = b[4];
  if (((type + sum(b, 5, b.length - 2)) & 0x1f) !== (b[b.length - 1] & 0x1f)) return null;
  if (type === 0xa2 && b.length === 12) {
    return { family: 'lefu', type, frame: { kind: 'live', weightKg: weightKg(b, 7), stable: b[5] === 0x03 } };
  }
  if (type === 0xa7 && LEFU_RESULT_LENGTHS.includes(b.length)) {
    return { family: 'lefu', type, frame: final(weightKg(b, 10), impedances(b, 15)) };
  }
  return { family: 'lefu', type, frame: null };
}

/*
 * Sacoma. Bron: github.com/ynsgnr/sacoma-lib (MIT), protocol.py en tests/vectors.py, SACOMA Ultra.
 * Frames van 20 bytes: [volgnummer][berichtlengte][stuknummer][16 bytes inhoud][checksum].
 * Checksum: som van bytes 3 tot en met 18, & 0x1F, precies gelijk aan byte 19.
 * Een bericht langer dan 16 bytes loopt over meerdere frames; samenvoegen gaat op stuknummer.
 * - A2 live: [A2][status][19][gewicht u24 in grammen][00]; status 02 of 03 is stabiel.
 * - A3 resultaat (26 bytes): [A3][19][gewicht u24 in grammen][00][tien impedanties u16 van 0,1 ohm].
 * A0 en A1 (status) worden herkend maar niet gedecodeerd. De vetberekening in die bron (wla25) is een vertaling van
 * code van de fabrikant en wordt niet gebruikt.
 */
function sacomaFrame(b: Uint8Array): { total: number; part: number; payload: Uint8Array } | null {
  if (b.length !== 20 || b[1] === 0) return null;
  if ((sum(b, 3, 18) & 0x1f) !== b[19]) return null;
  return { total: b[1], part: b[2], payload: b.slice(3, 19) };
}

function decodeSacomaMessage(m: Uint8Array): Decoded {
  const type = m[0];
  if (type === 0xa2 && m.length >= 6) {
    return { family: 'sacoma', type, frame: { kind: 'live', weightKg: weightKg(m, 3), stable: m[1] === 0x02 || m[1] === 0x03 } };
  }
  if (type === 0xa3 && m.length >= 26) {
    return { family: 'sacoma', type, frame: final(weightKg(m, 2), impedances(m, 6)) };
  }
  return { family: 'sacoma', type, frame: null };
}

export type FrameDecoder = (bytes: Uint8Array) => Decoded;

/** Decoder met geheugen voor één kenmerk: voegt Sacoma-berichten over meerdere frames samen. */
export function createFrameDecoder(): FrameDecoder {
  let pending: { total: number; type: number; parts: Uint8Array[] } | null = null;
  return (bytes) => {
    const known = decodeAc27(bytes) ?? decodeLefu(bytes);
    if (known) return known;
    const f = sacomaFrame(bytes);
    if (!f) return NONE;
    if (f.part === 0) {
      // Een bericht in één frame laat een half samengevoegd bericht staan (status kan tussendoor komen).
      if (f.total <= 16) return decodeSacomaMessage(f.payload.slice(0, f.total));
      pending = { total: f.total, type: f.payload[0], parts: [f.payload] };
      return { family: 'sacoma', type: pending.type, frame: null, partial: true };
    }
    if (!pending || f.part !== pending.parts.length) {
      pending = null;
      return { family: 'sacoma', type: null, frame: null };
    }
    pending.parts.push(f.payload);
    const { total, type, parts } = pending;
    if (parts.length * 16 < total) return { family: 'sacoma', type, frame: null, partial: true };
    pending = null;
    const message = new Uint8Array(parts.length * 16);
    parts.forEach((p, i) => message.set(p, i * 16));
    return decodeSacomaMessage(message.slice(0, total));
  };
}

/** Eén frame zonder geheugen. */
export function decodeFrame(bytes: Uint8Array): Decoded {
  return createFrameDecoder()(bytes);
}

/** Alleen het frame, of null als het niet (volledig) gedecodeerd wordt. */
export function parseFrame(bytes: Uint8Array): ScaleFrame | null {
  return decodeFrame(bytes).frame;
}

const FAMILY_NAME: Record<Family, string> = { ac27: 'AC 27', lefu: 'Lefu', sacoma: 'Sacoma' };
const typeHex = (t: number) => t.toString(16).toUpperCase().padStart(2, '0');
const weightText = (w: number) => kg(w);

/** Korte Nederlandse uitleg voor het log in Diagnose. */
export function frameVerdict(d: Decoded): string {
  if (!d.family) return 'Onbekend bericht';
  const head = d.type === null ? FAMILY_NAME[d.family] : `${FAMILY_NAME[d.family]} ${typeHex(d.type)}`;
  if (d.partial) return `${head}: deel van een bericht, wacht op de rest`;
  const f = d.frame;
  if (!f) return d.type === null ? `${head}: vervolgstuk zonder begin` : `${head}: niet gedecodeerd`;
  switch (f.kind) {
    case 'live':
      return `${head}: live gewicht ${weightText(f.weightKg)}, ${f.stable ? 'stabiel' : 'nog niet stabiel'}`;
    case 'final': {
      const ohm = f.impedancesOhm
        ? `${f.impedancesOhm.length} impedanties`
        : f.impedanceOhm !== null
          ? `impedantie ${f.impedanceOhm} Ω`
          : 'geen impedantie';
      return `${head}: eindresultaat ${weightText(f.weightKg)}, ${ohm}`;
    }
    case 'stored':
      return `${head}: opgeslagen meting ${weightText(f.weightKg)}`;
  }
}
