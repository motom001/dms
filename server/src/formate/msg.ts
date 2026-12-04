/**
 * Outlook-Nachricht (.msg, #1884): Kopf, Text und Anhänge einer Datei im Compound-File-Format (OLE/CFB) mit msgreader
 * (@kenjiuno/msgreader, Apache-2.0). So kommt es z. B. an, wenn man eine Mail aus Outlook ins Ablago zieht.
 *
 * Fremdes Binärformat: Gelesen wird nur im Arbeiter-Faden (`arbeit/`, Zeitgrenze und Speichergrenze), nie im
 * Hauptfaden. Ausgeführt oder nachgeladen wird nichts – HTML bleibt Text, Bilder aus dem Netz gibt es hier nicht.
 */
import msgreaderModul from '@kenjiuno/msgreader';
import { MAIL_INLINE_BILD_MAX } from '../grundlagen/grenzen';

// CommonJS mit `exports.default`: Je nach Lader (tsx, Node-ESM) liegt die Klasse direkt oder unter `default`.
const MsgReader = ((msgreaderModul as unknown as { default?: typeof msgreaderModul }).default ?? msgreaderModul) as typeof msgreaderModul;

/** So viele Anhänge nimmt Ablago aus einer .msg höchstens (weitere fallen mit Hinweis weg). */
export const MSG_ANHAENGE_MAX = 200;

export interface MsgInhalt {
  messageId?: string;
  betreff: string;
  /** ISO-Zeitpunkt (zugestellt, sonst gesendet, sonst erstellt) oder null. */
  datum: string | null;
  absenderName: string;
  absenderAdresse: string;
  /** „Name <adresse>“ bzw. nur Adresse oder Name. */
  an: string[];
  cc: string[];
  /** Der Textteil der Mail (ohne Umwandlung); leer, wenn es nur HTML gibt. */
  text: string;
  /** HTML-Teil als Zeichenkette, falls vorhanden – den Text daraus macht der Aufrufer (mailparser). */
  html: string | null;
  anhaenge: Array<{ name: string; mime: string; groesse: number; inhalt: Buffer; eingebettet: boolean }>;
  /** Anhänge, die über {@link MSG_ANHAENGE_MAX} hinaus wegfielen. */
  weggelassen: number;
}

/** Kennung einer Compound-File-Datei (OLE/CFB) – .msg, aber auch alte .doc/.xls. */
const CFB = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];
const istCfb = (b: Uint8Array) => b.length >= 8 && CFB.every((x, i) => b[i] === x);

const ENDUNG_MIME: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.tif': 'image/tiff',
  '.tiff': 'image/tiff',
  '.xml': 'application/xml',
  '.txt': 'text/plain',
  '.eml': 'message/rfc822',
  '.msg': 'application/vnd.ms-outlook',
  '.zip': 'application/zip',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};
const mimeAusName = (name: string) => {
  const p = name.lastIndexOf('.');
  return (p >= 0 && ENDUNG_MIME[name.slice(p).toLowerCase()]) || 'application/octet-stream';
};
/** Steuerzeichen (auch NUL am Ende von MAPI-Zeichenketten) – ohne Regex mit Steuerzeichen. */
const steuer = (c: string) => c.charCodeAt(0) < 0x20;
const sauberName = (s: string) =>
  [...s]
    .map((c) => (steuer(c) || '\\/:*?"<>|'.includes(c) ? ' ' : c))
    .join('')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 200);
const zeichen = (x: unknown) => {
  if (typeof x !== 'string') return '';
  let e = x.length;
  while (e > 0 && x.charCodeAt(e - 1) === 0) e--;
  return x.slice(0, e);
};
const zeitpunkt = (...x: unknown[]) => {
  for (const s of x) {
    if (typeof s !== 'string' || !s) continue;
    const d = new Date(s);
    if (!Number.isNaN(d.getTime())) return d.toISOString();
  }
  return null;
};
const adresse = (name: string, mail: string) => (name && mail && name !== mail ? `${name} <${mail}>` : mail || name);
/** Eine Adresse, die Menschen lesen: SMTP vor Exchange-Adresse („/O=…“). */
const smtpAus = (...x: unknown[]) => x.map(zeichen).find((a) => a.includes('@')) ?? '';

type Leser = InstanceType<typeof MsgReader>;
type Felder = ReturnType<Leser['getFileData']>;

function empfaenger(f: Felder, art: 'to' | 'cc'): string[] {
  return (f.recipients ?? [])
    .filter((r) => r.recipType === art)
    .map((r) => adresse(zeichen(r.name), smtpAus(r.smtpAddress, r.email)))
    .filter(Boolean);
}

function htmlAus(f: Felder): string | null {
  const h = zeichen(f.bodyHtml);
  if (h) return h;
  return f.html instanceof Uint8Array && f.html.length ? new TextDecoder('utf-8').decode(f.html) : null;
}

/**
 * Obergrenze für die Bytes, die beim Lesen der Anhänge entstehen dürfen: Eine echte Datei enthält ihre Anhänge, mehr
 * als ihre eigene Größe (Spielraum für eingebettete Nachrichten, die neu zusammengesetzt werden) ist nie nötig.
 */
const MSG_AUSGABE_FAKTOR = 2;

class Budget {
  private rest: number;
  constructor(dateigroesse: number) {
    this.rest = MSG_AUSGABE_FAKTOR * dateigroesse;
  }
  nimm(n: number) {
    this.rest -= n;
    if (this.rest < 0) throw new Error('Outlook-Nachricht nicht lesbar: Anhänge größer als die Datei');
  }
}

/** Name einer eingebetteten Nachricht: ihr Anzeigename mit `.msg`. */
function msgName(a: Felder): string {
  const basis = zeichen(a.name) || zeichen(a.fileName);
  return basis && (basis.toLowerCase().endsWith('.msg') ? basis : `${basis}.msg`);
}

function anhang(leser: Leser, a: Felder, i: number, mitInhalt: boolean, budget: Budget): MsgInhalt['anhaenge'][number] {
  const eingebettetMsg = a.innerMsgContent === true;
  // Ohne Inhalt (Lese-Ansicht) wird eine eingebettete Nachricht nicht zusammengesetzt: Name genügt, Größe bleibt offen.
  const datei = mitInhalt ? leser.getAttachment(a) : null;
  if (datei) budget.nimm(datei.content.length);
  const roh = eingebettetMsg ? msgName(a) : zeichen(a.fileName) || zeichen(a.fileNameShort) || zeichen(a.name);
  const name = sauberName(roh) || `Anhang ${i + 1}${eingebettetMsg ? '.msg' : ''}`;
  const mime = eingebettetMsg ? 'application/vnd.ms-outlook' : zeichen(a.attachMimeTag).toLowerCase() || mimeAusName(name);
  const groesse = datei ? datei.content.length : (a.contentLength ?? 0);
  // Wie beim Postfach: versteckte Bilder und kleine Bilder mit Content-ID (Logos, Signaturen) gehören zum Text.
  const eingebettet =
    mime.startsWith('image/') && (a.attachmentHidden === true || (!!zeichen(a.pidContentId) && groesse < MAIL_INLINE_BILD_MAX));
  const inhalt =
    mitInhalt && datei ? Buffer.from(datei.content.buffer, datei.content.byteOffset, datei.content.byteLength) : Buffer.alloc(0);
  return { name, mime, groesse, inhalt, eingebettet };
}

const ENDE = 0xfffffffa;
const kaputt = () => new Error('Outlook-Nachricht nicht lesbar: Inhalt größer als die Datei');

/**
 * Vor dem Lesen: das Verzeichnis der Compound-Datei selbst durchgehen und die Größen aller Ströme zusammenzählen. Mehr
 * als die doppelte Dateigröße (große Ströme ≤ Datei, kleine im Mini-Strom ≤ Datei) ist nur möglich, wenn Einträge auf
 * dieselben Daten zeigen – msgreader läse sie dann vielfach in den Speicher (Anhänge, eingebettete Nachrichten,
 * Eigenschaften). Eigener kleiner Durchlauf, unabhängig vom Innenleben der Bibliothek.
 */
function pruefeVerzeichnis(b: Uint8Array): void {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (b.byteLength < 512) throw kaputt();
  const shift = dv.getUint16(0x1e, true);
  if (shift !== 9 && shift !== 12) throw kaputt();
  const sek = 1 << shift;
  const sektoren = Math.floor((b.byteLength - sek) / sek);
  const je = sek / 4;
  const versatz = (s: number) => (s + 1) * sek;
  const anzFat = dv.getUint32(0x2c, true);
  const fatSek: number[] = [];
  for (let i = 0; i < 109 && fatSek.length < anzFat; i++) fatSek.push(dv.getUint32(0x4c + 4 * i, true));
  let d = dv.getUint32(0x44, true);
  for (let n = 0; fatSek.length < anzFat && d < sektoren && n <= sektoren; n++) {
    for (let j = 0; j < je - 1 && fatSek.length < anzFat; j++) fatSek.push(dv.getUint32(versatz(d) + 4 * j, true));
    d = dv.getUint32(versatz(d) + sek - 4, true);
  }
  const naechster = (s: number) => {
    const f = fatSek[Math.floor(s / je)];
    return f === undefined || f >= sektoren ? ENDE : dv.getUint32(versatz(f) + 4 * (s % je), true);
  };
  const grenze = 2 * b.byteLength;
  const gesehen = new Set<number>();
  let summe = 0;
  for (let s = dv.getUint32(0x30, true); s < sektoren; s = naechster(s)) {
    if (gesehen.has(s)) throw kaputt();
    gesehen.add(s);
    for (let o = versatz(s); o + 128 <= versatz(s) + sek; o += 128) {
      if (b[o + 66] !== 2) continue;
      summe += dv.getUint32(o + 120, true) + (shift === 12 ? dv.getUint32(o + 124, true) * 2 ** 32 : 0);
      if (summe > grenze) throw kaputt();
    }
  }
}

/**
 * Eine .msg lesen. `mitInhalt` = false: Anhänge ohne ihre Bytes (Lese-Ansicht). Wirft bei kaputter oder fremder Datei.
 */
export function liesMsg(quelle: Uint8Array, mitInhalt = true): MsgInhalt {
  if (!istCfb(quelle)) throw new Error('Keine Outlook-Nachricht (.msg)');
  // Eigene Kopie, wenn die Bytes in einem größeren Speicher liegen (Buffer-Pool): msgreader liest den ganzen Speicher.
  const b = quelle.byteOffset === 0 && quelle.byteLength === quelle.buffer.byteLength ? quelle : Uint8Array.from(quelle);
  pruefeVerzeichnis(b);
  const leser = new MsgReader(new DataView(b.buffer, b.byteOffset, b.byteLength));
  const f = leser.getFileData();
  if (f.error) throw new Error(`Outlook-Nachricht nicht lesbar: ${f.error}`);
  if (f.dataType !== 'msg') throw new Error('Keine Outlook-Nachricht (.msg)');
  const liste = (f.attachments ?? []).slice(0, MSG_ANHAENGE_MAX);
  // Vor dem Lesen: Laut Verzeichnis dürfen die Anhänge zusammen nicht größer sein als die Datei. Sonst zeigen mehrere
  // Einträge auf dieselben Daten, und jedes Lesen legte sie erneut im Speicher an.
  const angegeben = liste.filter((a) => a.innerMsgContent !== true).reduce((n, a) => n + (a.contentLength ?? 0), 0);
  if (angegeben > b.byteLength) throw new Error('Outlook-Nachricht nicht lesbar: Anhänge größer als die Datei');
  const budget = new Budget(b.byteLength);
  const messageId = zeichen(f.messageId);
  return {
    ...(messageId ? { messageId } : {}),
    betreff: zeichen(f.subject).trim(),
    datum: zeitpunkt(f.messageDeliveryTime, f.clientSubmitTime, f.creationTime),
    absenderName: zeichen(f.senderName).trim(),
    absenderAdresse: smtpAus(f.senderSmtpAddress, f.sentRepresentingSmtpAddress, f.senderEmail).toLowerCase(),
    an: empfaenger(f, 'to'),
    cc: empfaenger(f, 'cc'),
    text: zeichen(f.body),
    html: htmlAus(f),
    anhaenge: liste.map((a, i) => anhang(leser, a, i, mitInhalt, budget)),
    weggelassen: Math.max(0, (f.attachments?.length ?? 0) - MSG_ANHAENGE_MAX),
  };
}
