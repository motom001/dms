/**
 * `liesZipVerzeichnis` (#1721): das Inhaltsverzeichnis einer ZIP-Datei auf der Platte (auch ZIP64), ohne sie zu laden.
 * Beim Wiederherstellen findet Ablago so die Sicherung in ihrer ZIP; gepackt wird diese vom Baustein aus basis-app.
 */
import { open, stat } from 'node:fs/promises';

const VOLL = 0xffffffff;

export interface ZipVerzeichnisEintrag {
  name: string;
  methode: number;
  flags: number;
  crc: number;
  groesse: number;
  komprimiert: number;
  /** Wo die Daten in der Datei beginnen (hinter dem lokalen Kopf). */
  start: number;
}

/** Wie `liesZipVerzeichnis` scheitert: keine ZIP, unvollständig (z. B. abgebrochener Download) oder zu viele Einträge. */
export class ZipFehler extends Error {
  constructor(readonly art: 'keine' | 'unvollstaendig' | 'zu-gross') {
    super(art === 'keine' ? 'Keine ZIP-Datei.' : art === 'unvollstaendig' ? 'Die ZIP-Datei ist unvollständig.' : 'Zu viele Einträge.');
  }
}

async function lies(f: Awaited<ReturnType<typeof open>>, ab: number, n: number): Promise<Buffer> {
  const b = Buffer.alloc(n);
  const { bytesRead } = await f.read(b, 0, n, ab);
  if (bytesRead < n) throw new ZipFehler('unvollstaendig');
  return b;
}

/** Wo das Verzeichnis steht: Anzahl, Größe und Beginn – aus dem Ende (oder dem ZIP64-Satz davor). */
async function findeVerzeichnis(f: Awaited<ReturnType<typeof open>>, groesse: number) {
  const n = Math.min(groesse, 22 + 0xffff);
  const schwanz = await lies(f, groesse - n, n);
  let e = -1;
  for (let i = n - 22; i >= 0; i--)
    if (schwanz.readUInt32LE(i) === 0x06054b50) {
      e = i;
      break;
    }
  if (e < 0) throw new ZipFehler('unvollstaendig');
  let anzahl = schwanz.readUInt16LE(e + 10);
  let cdGroesse = schwanz.readUInt32LE(e + 12);
  let cdStart = schwanz.readUInt32LE(e + 16);
  if ((anzahl === 0xffff || cdGroesse === VOLL || cdStart === VOLL) && e >= 20 && schwanz.readUInt32LE(e - 20) === 0x07064b50) {
    const satz = await lies(f, Number(schwanz.readBigUInt64LE(e - 20 + 8)), 56);
    if (satz.readUInt32LE(0) !== 0x06064b50) throw new ZipFehler('unvollstaendig');
    anzahl = Number(satz.readBigUInt64LE(32));
    cdGroesse = Number(satz.readBigUInt64LE(40));
    cdStart = Number(satz.readBigUInt64LE(48));
  }
  return { anzahl, cdGroesse, cdStart };
}

/** Werte aus dem ZIP64-Feld (Kennung 1) – nur die, die im festen Teil voll (0xFFFFFFFF) sind, in dieser Reihenfolge. */
function mitZip64(extra: Buffer, w: { groesse: number; komprimiert: number; lokal: number }) {
  for (let p = 0; p + 4 <= extra.length;) {
    const id = extra.readUInt16LE(p);
    const l = extra.readUInt16LE(p + 2);
    if (id === 0x0001) {
      let q = p + 4;
      const naechste = () => {
        const v = q + 8 <= p + 4 + l ? Number(extra.readBigUInt64LE(q)) : VOLL;
        q += 8;
        return v;
      };
      if (w.groesse === VOLL) w.groesse = naechste();
      if (w.komprimiert === VOLL) w.komprimiert = naechste();
      if (w.lokal === VOLL) w.lokal = naechste();
    }
    p += 4 + l;
  }
  return w;
}

/**
 * Inhaltsverzeichnis einer ZIP-Datei auf der Platte (auch ZIP64), ohne sie ganz zu lesen; höchstens `max` Einträge.
 * Fehlt das Ende oder reicht ein Eintrag über die Datei hinaus, ist sie unvollständig (`ZipFehler`).
 */
export async function liesZipVerzeichnis(pfad: string, max = 100): Promise<ZipVerzeichnisEintrag[]> {
  const groesse = (await stat(pfad)).size;
  const f = await open(pfad, 'r');
  try {
    if (groesse < 22 || (await lies(f, 0, 4)).readUInt32LE(0) !== 0x04034b50) throw new ZipFehler('keine');
    const { anzahl, cdGroesse, cdStart } = await findeVerzeichnis(f, groesse);
    if (anzahl > max || cdGroesse > max * (46 + 0xffff * 3)) throw new ZipFehler('zu-gross');
    if (cdStart + cdGroesse > groesse) throw new ZipFehler('unvollstaendig');
    const cd = await lies(f, cdStart, cdGroesse);
    const liste: ZipVerzeichnisEintrag[] = [];
    for (let p = 0, i = 0; i < anzahl; i++) {
      if (p + 46 > cd.length || cd.readUInt32LE(p) !== 0x02014b50) throw new ZipFehler('unvollstaendig');
      const nlen = cd.readUInt16LE(p + 28);
      const elen = cd.readUInt16LE(p + 30);
      const w = mitZip64(cd.subarray(p + 46 + nlen, p + 46 + nlen + elen), {
        groesse: cd.readUInt32LE(p + 24),
        komprimiert: cd.readUInt32LE(p + 20),
        lokal: cd.readUInt32LE(p + 42),
      });
      const lokal = await lies(f, w.lokal, 30);
      if (lokal.readUInt32LE(0) !== 0x04034b50) throw new ZipFehler('unvollstaendig');
      const start = w.lokal + 30 + lokal.readUInt16LE(26) + lokal.readUInt16LE(28);
      if (start + w.komprimiert > groesse) throw new ZipFehler('unvollstaendig');
      liste.push({
        name: cd.toString('utf8', p + 46, p + 46 + nlen),
        methode: cd.readUInt16LE(p + 10),
        flags: cd.readUInt16LE(p + 8),
        crc: cd.readUInt32LE(p + 16),
        groesse: w.groesse,
        komprimiert: w.komprimiert,
        start,
      });
      p += 46 + nlen + elen + cd.readUInt16LE(p + 32);
    }
    return liste;
  } finally {
    await f.close();
  }
}
