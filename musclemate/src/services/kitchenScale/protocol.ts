import { decimal } from '@/domain/format';

/*
 * Berichten van de keukenweegschaal KN2432LB (Fitdays+, adverteert als MY_SCALE). Ze deelt de dienst FFB0 met de
 * personenweegschalen en spreekt een eigen protocol. Elk bericht, in beide richtingen:
 *
 *   AC | 42 | lengte van de gegevens (2 bytes, hoogste eerst) | volgnummer | gegevens | opdracht | som
 *
 * 42 is het apparaattype keukenweegschaal. De som is alles vanaf de lengte tot en met de opdracht, modulo 256. Een
 * bericht dat niet precies klopt (begin, lengte, som) levert niets op en komt alleen ruw in Diagnose. Er wordt geen
 * layout verzonnen.
 *
 * Aanmelden: de weegschaal stuurt pas gewichten nadat de app het gebruikersbericht (DB) heeft geschreven en haar
 * functiebericht (A0) met D1 heeft beantwoord. Daarna komt één bericht AC (volgens de bron de opgeslagen wegingen) en
 * dan het gewicht (A6), ongeveer acht keer per seconde zolang de weegschaal aan staat.
 *
 * Gewichtsbericht A6, 14 bytes gegevens:
 *   0      vlaggen: 01 = stabiel (alleen bij een gewicht boven nul), 80 = onder nul
 *   1      eenheid op het scherm in de hoogste vier bits (0 gram, 1 milliliter, 5 milliliter melk)
 *   2..4   gewicht in milligram, hoogste byte eerst; altijd het gewicht, welke eenheid het scherm ook toont
 *   5..8   product dat op de weegschaal gekozen is (0 = geen)
 *   9..12  gebruiker uit het gebruikersbericht
 *   13     1 zolang de bevestigknop op de weegschaal is ingedrukt
 *
 * Bronnen en licenties:
 * - github.com/pantherale0/pyfitdaysplus (MIT): beschrijving van het zustermodel KG2458ULB-D. Daaruit komen de opbouw
 *   van een bericht, de nummers van de opdrachten en de indeling van het gebruikersbericht.
 * - github.com/eigger/hass-icscale (MIT): tweede beschrijving van dezelfde familie.
 * - Eigen opname van deze weegschaal op 2026-12-04: de aanmelding en elk veld van het gewichtsbericht zijn daarop
 *   nagemeten, naast het scherm van de weegschaal en Fitdays+.
 * Er is geen code overgenomen. De tests gebruiken zelf samengestelde berichten.
 */

const HEAD = 0xac;
/** Apparaattype in elk bericht en in de advertentie. */
const DEVICE_TYPE = 0x42;
/** Begin, type, lengte (2) en volgnummer vooraan; opdracht en som achteraan. */
const OVERHEAD = 7;

export const KITCHEN_CMD = {
  /** Weegschaal: wat ze kan. Herhaalt dit tot de app antwoordt. */
  funInfo: 0xa0,
  /** Weegschaal: antwoord op een opdracht van de app. */
  ack: 0xa1,
  /** Weegschaal: het gewicht. */
  weight: 0xa6,
  /** App: antwoord op een bericht van de weegschaal. */
  appReply: 0xd1,
  /** App: tijd, tijdzone en gebruiker. */
  userInfo: 0xdb,
} as const;

export interface KitchenFrame {
  cmd: number;
  data: Uint8Array;
}

export interface KitchenWeight {
  /** Grammen zoals de weegschaal ze meet; negatief als ze onder nul staat. */
  grams: number;
  stable: boolean;
}

function checksum(frame: Uint8Array): number {
  let sum = 0;
  for (let i = 2; i < frame.length - 1; i++) sum += frame[i];
  return sum & 0xff;
}

const u16 = (n: number) => [(n >> 8) & 0xff, n & 0xff];
const u32 = (n: number) => [(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff];
const hex2 = (n: number) => n.toString(16).toUpperCase().padStart(2, '0');

/** Bouwt een bericht met volgnummer 0 en de juiste som. */
export function encodeFrame(cmd: number, data: ArrayLike<number> = []): Uint8Array {
  const out = new Uint8Array(data.length + OVERHEAD);
  out[0] = HEAD;
  out[1] = DEVICE_TYPE;
  out[2] = (data.length >> 8) & 0xff;
  out[3] = data.length & 0xff;
  for (let i = 0; i < data.length; i++) out[5 + i] = data[i];
  out[5 + data.length] = cmd;
  out[6 + data.length] = checksum(out);
  return out;
}

/** Eén melding is één bericht. Geeft null als begin, lengte of som niet klopt. */
export function decodeFrame(bytes: Uint8Array): KitchenFrame | null {
  if (bytes.length < OVERHEAD || bytes[0] !== HEAD || bytes[1] !== DEVICE_TYPE) return null;
  const length = (bytes[2] << 8) | bytes[3];
  if (bytes.length !== length + OVERHEAD) return null;
  if (checksum(bytes) !== bytes[bytes.length - 1]) return null;
  return { cmd: bytes[bytes.length - 2], data: bytes.slice(5, 5 + length) };
}

const WEIGHT_LENGTH = 14;
const FLAG_STABLE = 0x01;
const FLAG_NEGATIVE = 0x80;

/** Het gewicht uit een A6-bericht; null bij een andere opdracht of een andere lengte. */
export function decodeWeight(frame: KitchenFrame): KitchenWeight | null {
  if (frame.cmd !== KITCHEN_CMD.weight || frame.data.length !== WEIGHT_LENGTH) return null;
  const d = frame.data;
  const milligrams = (d[2] << 16) | (d[3] << 8) | d[4];
  const negative = (d[0] & FLAG_NEGATIVE) !== 0 && milligrams > 0;
  return { grams: (negative ? -milligrams : milligrams) / 1000, stable: (d[0] & FLAG_STABLE) !== 0 };
}

/**
 * Gebruikersbericht (DB): tijd in seconden sinds 1970, tijdzone in minuten ten opzichte van UTC, gebruiker, en het
 * aantal voedingsdoelen (nul: de app stuurt er geen). Gemeten met +60 minuten. Een negatieve tijdzone gaat als
 * twee-complement mee en is niet nagemeten.
 */
export function userInfoFrame(at: Date, utcOffsetMinutes: number, userId: number): Uint8Array {
  const seconds = Math.floor(at.getTime() / 1000);
  return encodeFrame(KITCHEN_CMD.userInfo, [...u32(seconds), ...u16(utcOffsetMinutes), ...u32(userId), 0]);
}

/** Antwoord (D1) op een bericht van de weegschaal: de opdracht waarop het antwoordt, en status 0. */
export function appReplyFrame(cmd: number): Uint8Array {
  return encodeFrame(KITCHEN_CMD.appReply, [cmd, 0]);
}

/**
 * Meldt dit apparaat zich in de advertentie als keukenweegschaal? De fabrikantgegevens beginnen met AC en het
 * apparaattype. De personenweegschaal van hetzelfde merk heeft dezelfde dienst FFB0, kan dezelfde naam hebben en
 * heeft hier een ander type.
 */
export function isKitchenAdvert(manufacturerData: Uint8Array | null): boolean {
  const d = manufacturerData;
  return d !== null && d.length >= 2 && d[0] === HEAD && d[1] === DEVICE_TYPE;
}

/** Tekst voor Diagnose bij één melding van de keukenweegschaal. */
export function kitchenVerdict(frame: KitchenFrame | null): string {
  if (!frame) return 'Keukenweegschaal: geen geldig bericht';
  const weight = decodeWeight(frame);
  if (weight) return `Keukenweegschaal: ${decimal(weight.grams)} g, ${weight.stable ? 'stabiel' : 'nog niet stabiel'}`;
  if (frame.cmd === KITCHEN_CMD.funInfo) return 'Keukenweegschaal: meldt zich en wacht op antwoord';
  if (frame.cmd === KITCHEN_CMD.ack && frame.data.length === 2) {
    return `Keukenweegschaal: antwoord op opdracht ${hex2(frame.data[0])}, status ${frame.data[1]}`;
  }
  return `Keukenweegschaal: bericht ${hex2(frame.cmd)} niet gedecodeerd`;
}
