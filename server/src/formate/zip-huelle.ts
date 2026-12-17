/**
 * ZIP-Hülle (#1721): ein paar kleine Einträge und zuletzt eine große Datei, alle unkomprimiert („store“) – die große
 * kommt als Strom aus ihrer Datei, nie ganz in den Speicher. Bei gleichen Eingaben ist die Hülle byte-gleich; so lässt
 * sich jeder Bereich einzeln ausliefern (Weiterlesen nach Abbruch, HTTP-Range), ohne sie irgendwo abzulegen. ZIP64,
 * sobald die Hülle 4 GiB erreicht.
 *
 * Die CRC-32 der großen Datei steht im lokalen Kopf, wenn sie vorab bekannt ist. Sonst (ältere Sicherungen) kommt sie
 * in einen Datendeskriptor hinter den Daten und entsteht beim Lesen; wer nur einen Teil dahinter verlangt, wartet, bis
 * die Datei einmal gelesen ist.
 *
 * Dazu `liesZipVerzeichnis`: das Inhaltsverzeichnis einer ZIP-Datei auf der Platte (auch ZIP64), ohne sie zu laden.
 */
import { open, stat } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { crc32, crcEnde, dosZeit, lokalerKopf, zentralerEintrag, zipName } from './zip';

/** Ein kleiner Eintrag (Text, Angaben). */
export interface HuellenEintrag {
  name: string;
  daten: Buffer;
}
/** Die große Datei am Ende. `lies` liefert den verlangten Bereich (`ende` eingeschlossen). */
export interface HuellenDatei {
  name: string;
  groesse: number;
  /** CRC-32 der Datei, wenn vorab bekannt. */
  crc32: number | null;
  lies(bereich: { start: number; ende: number }): Promise<AsyncIterable<Buffer>>;
}
export interface ZipHuelle {
  groesse: number;
  zip64: boolean;
  /** Bereich der Hülle (`ende` eingeschlossen) als Strom. */
  oeffne(bereich: { start: number; ende: number }): Readable;
}

const VOLL = 0xffffffff;
type Teil = { laenge: number } & ({ art: 'puffer'; b: Buffer } | { art: 'datei' } | { art: 'mitCrc'; baue: (crc: number) => Buffer });

/** Erweitertes Feld für ZIP64 (Kennung 1): Größe, gepackte Größe. */
function zip64Feld(groesse: number): Buffer {
  const e = Buffer.alloc(20);
  e.writeUInt16LE(0x0001, 0);
  e.writeUInt16LE(16, 2);
  e.writeBigUInt64LE(BigInt(groesse), 4);
  e.writeBigUInt64LE(BigInt(groesse), 12);
  return e;
}

/** Ende des Verzeichnisses, mit ZIP64-Satz und -Verweis davor, wenn nötig. */
function verzeichnisEnde(anzahl: number, cdGroesse: number, cdStart: number, zip64: boolean): Buffer {
  const ende = Buffer.alloc(22);
  ende.writeUInt32LE(0x06054b50, 0);
  ende.writeUInt16LE(anzahl, 8);
  ende.writeUInt16LE(anzahl, 10);
  ende.writeUInt32LE(zip64 ? VOLL : cdGroesse, 12);
  ende.writeUInt32LE(zip64 ? VOLL : cdStart, 16);
  if (!zip64) return ende;
  const satz = Buffer.alloc(56);
  satz.writeUInt32LE(0x06064b50, 0);
  satz.writeBigUInt64LE(44n, 4);
  satz.writeUInt16LE(45, 12);
  satz.writeUInt16LE(45, 14);
  satz.writeBigUInt64LE(BigInt(anzahl), 24);
  satz.writeBigUInt64LE(BigInt(anzahl), 32);
  satz.writeBigUInt64LE(BigInt(cdGroesse), 40);
  satz.writeBigUInt64LE(BigInt(cdStart), 48);
  const verweis = Buffer.alloc(20);
  verweis.writeUInt32LE(0x07064b50, 0);
  verweis.writeBigUInt64LE(BigInt(cdStart + cdGroesse), 8);
  verweis.writeUInt32LE(1, 16);
  return Buffer.concat([satz, verweis, ende]);
}

/**
 * Baut die Hülle: erst die kleinen Einträge, dann die große Datei. `zeit` steht in jedem Eintrag (für gleiche Bytes
 * bei jedem Abruf: nie „jetzt“). `zip64` erzwingt ZIP64 (Tests); sonst gilt es ab 4 GiB.
 */
export function zipHuelle(klein: HuellenEintrag[], gross: HuellenDatei, zeit: Date, zip64?: boolean): ZipHuelle {
  const z = dosZeit(zeit);
  const teile: Teil[] = [];
  const zentral: Array<(crc: number) => Buffer> = [];
  let versatz = 0;
  const puffer = (b: Buffer) => {
    teile.push({ art: 'puffer', b, laenge: b.length });
    versatz += b.length;
  };
  for (const e of klein) {
    const name = Buffer.from(zipName(e.name), 'utf8');
    const f = { methode: 0, crc: crcEnde(crc32(e.daten)), groesse: e.daten.length, komprimiert: e.daten.length, flags: 0x0800 };
    const ab = versatz;
    puffer(lokalerKopf(name, f, z));
    puffer(e.daten);
    zentral.push(() => zentralerEintrag(name, { ...f, versatz: ab }, z));
  }
  const name = Buffer.from(zipName(gross.name), 'utf8');
  const nameZentral = name.length * 2 + 46 * (klein.length + 1) + klein.reduce((n, e) => n + Buffer.byteLength(zipName(e.name)), 0);
  const ohneEnde = versatz + 30 + name.length + 20 + gross.groesse + 24 + nameZentral + 20;
  const gross64 = zip64 ?? ohneEnde >= VOLL;
  const deskriptor = gross.crc32 === null;
  const ab = versatz;
  const n = gross.groesse;
  const flags = 0x0800 | (deskriptor ? 0x0008 : 0);
  const version = gross64 ? 45 : 20;
  const kopf = (crc: number, mitGroesse: boolean) => ({
    methode: 0,
    crc,
    groesse: gross64 ? VOLL : mitGroesse ? n : 0,
    komprimiert: gross64 ? VOLL : mitGroesse ? n : 0,
    flags,
    version,
    ...(gross64 ? { extra: zip64Feld(mitGroesse ? n : 0) } : {}),
  });
  puffer(lokalerKopf(name, kopf(gross.crc32 ?? 0, !deskriptor), z));
  teile.push({ art: 'datei', laenge: n });
  versatz += n;
  if (deskriptor) {
    const laenge = gross64 ? 24 : 16;
    teile.push({
      art: 'mitCrc',
      laenge,
      baue: (crc) => {
        const dd = Buffer.alloc(laenge);
        dd.writeUInt32LE(0x08074b50, 0);
        dd.writeUInt32LE(crc, 4);
        if (gross64) {
          dd.writeBigUInt64LE(BigInt(n), 8);
          dd.writeBigUInt64LE(BigInt(n), 16);
        } else {
          dd.writeUInt32LE(n, 8);
          dd.writeUInt32LE(n, 12);
        }
        return dd;
      },
    });
    versatz += laenge;
  }
  zentral.push((crc) => zentralerEintrag(name, { ...kopf(crc, true), versatz: ab }, z));
  const cdStart = versatz;
  const schluss = (crc: number) => {
    const cd = Buffer.concat(zentral.map((f) => f(crc)));
    return Buffer.concat([cd, verzeichnisEnde(zentral.length, cd.length, cdStart, gross64)]);
  };
  const schlussLaenge = schluss(0).length;
  if (deskriptor) teile.push({ art: 'mitCrc', laenge: schlussLaenge, baue: schluss });
  else puffer(schluss(gross.crc32!));
  const groesse = cdStart + schlussLaenge;
  return { groesse, zip64: gross64, oeffne: (b) => Readable.from(liesTeile(teile, gross, b)) };
}

/** CRC-32 der ganzen Datei (wenn ein Teil dahinter sie braucht und sie noch nicht feststeht). */
async function crcVon(d: HuellenDatei): Promise<number> {
  let c = 0xffffffff;
  if (d.groesse) for await (const b of await d.lies({ start: 0, ende: d.groesse - 1 })) c = crc32(b, c);
  return crcEnde(c);
}

async function* liesTeile(teile: Teil[], gross: HuellenDatei, b: { start: number; ende: number }): AsyncGenerator<Buffer> {
  let crc = gross.crc32;
  let o = 0;
  for (const t of teile) {
    const von = Math.max(b.start, o) - o;
    const bis = Math.min(b.ende, o + t.laenge - 1) - o;
    o += t.laenge;
    if (bis < von) continue;
    if (t.art === 'puffer') yield t.b.subarray(von, bis + 1);
    else if (t.art === 'mitCrc') {
      crc ??= await crcVon(gross);
      yield t.baue(crc).subarray(von, bis + 1);
    } else {
      // Von Anfang an gelesen: die CRC unterwegs mitrechnen, dann muss niemand die Datei ein zweites Mal lesen.
      let laufend = von === 0 && crc === null ? 0xffffffff : null;
      for await (const stueck of await gross.lies({ start: von, ende: bis })) {
        if (laufend !== null) laufend = crc32(stueck, laufend);
        yield stueck;
      }
      if (laufend !== null && bis === t.laenge - 1) crc = crcEnde(laufend);
    }
  }
}

/* ---------- Lesen ---------- */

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
