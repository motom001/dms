/**
 * Outlook-Nachricht (.msg) für Tests (#1884): baut eine kleine Datei im Compound-File-Format mit dem Brenner von
 * msgreader – Betreff, Absender, Datum, Text/HTML, ein Empfänger und Anhänge. Namen und Adressen sind erfunden.
 */
import { burn, type Entry } from '@kenjiuno/msgreader/lib/Burner';

export interface TestMsg {
  betreff: string;
  absenderName: string;
  absenderAdresse: string;
  text?: string;
  html?: string;
  datum: Date;
  anhaenge?: Array<{ name: string; inhalt: Buffer; mime?: string; contentId?: string; versteckt?: boolean }>;
  /** Eine eingebettete Nachricht (Anhang mit Unterordner __substg1.0_3701000D) mit diesen Eigenschaftsströmen. */
  innen?: Buffer[];
}

const u16 = (s: string) => Buffer.from(s, 'utf16le');
const filetime = (d: Date) => {
  const b = Buffer.alloc(8);
  b.writeBigUInt64LE(BigInt(d.getTime()) * 10000n + 116444736000000000n);
  return b;
};
const u32 = (n: number) => {
  const b = Buffer.alloc(8);
  b.writeUInt32LE(n);
  return b;
};
/** Eigenschaften-Strom: Kopf (32 Byte an der Wurzel, 8 darunter), je Eigenschaft 16 Byte. */
function eigenschaften(kopf: Buffer, liste: Array<[number, Buffer]>): Buffer {
  const b = Buffer.alloc(kopf.length + 16 * liste.length);
  kopf.copy(b);
  liste.forEach(([tag, wert], i) => {
    const o = kopf.length + 16 * i;
    b.writeUInt32LE(tag >>> 0, o);
    b.writeUInt32LE(6, o + 4);
    wert.copy(b, o + 8);
  });
  return b;
}

export function baueMsg(m: TestMsg): Buffer {
  const e: Entry[] = [{ name: 'Root Entry', type: 5, length: 0, children: [] }];
  const dazu = (eltern: number, x: Entry) => {
    e.push(x);
    e[eltern].children!.push(e.length - 1);
    return e.length - 1;
  };
  // Der Brenner liest `buffer` ohne Versatz: darum je Strom eine eigene Kopie.
  const strom = (eltern: number, name: string, daten: Buffer) =>
    dazu(eltern, { name, type: 2, length: daten.length, binaryProvider: () => Uint8Array.from(daten) });
  const ordner = (eltern: number, name: string) => dazu(eltern, { name, type: 1, length: 0, children: [] });
  strom(0, '__substg1.0_001A001F', u16('IPM.Note'));
  strom(0, '__substg1.0_0037001F', u16(m.betreff));
  if (m.text) strom(0, '__substg1.0_1000001F', u16(m.text));
  if (m.html) strom(0, '__substg1.0_10130102', Buffer.from(m.html, 'utf8'));
  strom(0, '__substg1.0_0C1A001F', u16(m.absenderName));
  strom(0, '__substg1.0_0C1E001F', u16('SMTP'));
  strom(0, '__substg1.0_0C1F001F', u16(m.absenderAdresse));
  const namen = ordner(0, '__nameid_version1.0');
  for (const n of ['00020102', '00030102', '00040102']) strom(namen, `__substg1.0_${n}`, Buffer.alloc(0));
  const an = m.anhaenge ?? [];
  const kopf = Buffer.alloc(32);
  kopf.writeUInt32LE(1, 8);
  kopf.writeUInt32LE(an.length, 12);
  kopf.writeUInt32LE(1, 16);
  kopf.writeUInt32LE(an.length, 20);
  strom(
    0,
    '__properties_version1.0',
    eigenschaften(kopf, [
      [0x0e060040, filetime(m.datum)],
      [0x00390040, filetime(m.datum)],
    ]),
  );
  const r = ordner(0, '__recip_version1.0_#00000000');
  strom(r, '__substg1.0_3001001F', u16('Jonas Beispiel'));
  strom(r, '__substg1.0_3003001F', u16('jonas@example.org'));
  strom(r, '__substg1.0_39FE001F', u16('jonas@example.org'));
  strom(r, '__properties_version1.0', eigenschaften(Buffer.alloc(8), [[0x0c150003, u32(1)]]));
  an.forEach((a, i) => {
    const d = ordner(0, `__attach_version1.0_#${i.toString(16).toUpperCase().padStart(8, '0')}`);
    strom(d, '__substg1.0_3707001F', u16(a.name));
    strom(d, '__substg1.0_37010102', a.inhalt);
    if (a.mime) strom(d, '__substg1.0_370E001F', u16(a.mime));
    if (a.contentId) strom(d, '__substg1.0_3712001F', u16(a.contentId));
    strom(
      d,
      '__properties_version1.0',
      eigenschaften(Buffer.alloc(8), [[0x37050003, u32(1)], ...(a.versteckt ? [[0x7ffe000b, u32(1)] as [number, Buffer]] : [])]),
    );
  });
  if (m.innen) {
    const d = ordner(0, `__attach_version1.0_#${an.length.toString(16).toUpperCase().padStart(8, '0')}`);
    strom(d, '__substg1.0_3707001F', u16('Weitergeleitet'));
    strom(d, '__properties_version1.0', eigenschaften(Buffer.alloc(8), [[0x37050003, u32(5)]]));
    const innen = ordner(d, '__substg1.0_3701000D');
    m.innen.forEach((x, i) => strom(innen, `__substg1.0_${(0x8000 + i).toString(16).toUpperCase()}0102`, x));
    strom(innen, '__properties_version1.0', eigenschaften(Buffer.alloc(24), []));
  }
  return Buffer.from(burn(e));
}
