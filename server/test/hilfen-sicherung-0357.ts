/**
 * Sicherungen schreiben, wie Ablago es bis 0.357.0 selbst tat (#103): Solche Dateien müssen für immer lesbar bleiben –
 * beim Wiederherstellen und für den Baustein aus basis-app, der sie seitdem schreibt (#2556).
 */
import { createCipheriv, createHash, randomBytes } from 'node:crypto';
import { open } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { createGzip } from 'node:zlib';
import { crc32, crcEnde } from '../src/formate/zip';
import { ABLEITUNG, FORMAT, MAGIE, type Art, type Dateikopf } from '../src/sicherung/sicherungsformat';

const STUECK = 1024 * 1024;
export interface Eintrag {
  art: Art;
  kopf: Record<string, unknown>;
  daten?: AsyncIterable<Buffer> | Buffer;
}

const u32 = (n: number) => {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
};

/** Einträge in Bytes umwandeln (unverschlüsselt, unkomprimiert). */
async function* eintraegeAlsBytes(eintraege: AsyncIterable<Eintrag>): AsyncGenerator<Buffer> {
  for await (const e of eintraege) {
    const kopf = Buffer.from(JSON.stringify(e.kopf), 'utf8');
    yield Buffer.concat([Buffer.from(e.art, 'latin1'), u32(kopf.length), kopf]);
    if (e.daten) {
      const quelle = Buffer.isBuffer(e.daten) ? [e.daten] : e.daten;
      for await (const roh of quelle) {
        const c = Buffer.isBuffer(roh) ? roh : Buffer.from(roh as Uint8Array);
        for (let i = 0; i < c.length; i += STUECK) {
          const teil = c.subarray(i, i + STUECK);
          yield Buffer.concat([u32(teil.length), teil]);
        }
      }
    }
    yield u32(0);
  }
}

export interface Geschrieben {
  bytes: number;
  sha256: string;
  /** CRC-32 der Datei (#1721): für die ZIP-Hülle beim Herunterladen, damit sie gleich vorn im Kopf stehen kann. */
  crc32: number;
}

/**
 * Schreibt eine Sicherung nach `ziel` (die Datei darf noch nicht existieren).
 * `fortschritt` bekommt die Anzahl unverschlüsselter Bytes, die schon verarbeitet sind.
 */
export async function schreibeSicherung(
  ziel: string,
  schluessel: Buffer,
  fingerabdruck: string,
  eintraege: AsyncIterable<Eintrag>,
  fortschritt: (bytes: number) => void = () => {},
): Promise<Geschrieben> {
  const nonce = randomBytes(12);
  const kopf: Dateikopf = {
    format: FORMAT,
    verfahren: 'AES-256-GCM',
    ableitung: ABLEITUNG,
    kompression: 'gzip',
    fingerabdruck,
    nonce: nonce.toString('base64url'),
  };
  const kopfBytes = Buffer.from(JSON.stringify(kopf), 'utf8');
  const vorspann = Buffer.concat([MAGIE, u32(kopfBytes.length), kopfBytes]);
  const cipher = createCipheriv('aes-256-gcm', schluessel, nonce);
  cipher.setAAD(vorspann);
  const hash = createHash('sha256');
  let crc = 0xffffffff;
  const datei = await open(ziel, 'wx', 0o600);
  let bytes = 0;
  try {
    const schreibe = async (b: Buffer) => {
      if (!b.length) return;
      hash.update(b);
      crc = crc32(b, crc);
      bytes += b.length;
      await datei.write(b);
    };
    await schreibe(vorspann);
    let klar = 0;
    const quelle = Readable.from(
      (async function* () {
        for await (const b of eintraegeAlsBytes(eintraege)) {
          klar += b.length;
          fortschritt(klar);
          yield b;
        }
      })(),
    );
    const gzip = createGzip({ level: 3 });
    quelle.pipe(gzip);
    quelle.on('error', (e) => gzip.destroy(e));
    try {
      for await (const z of gzip) await schreibe(cipher.update(z as Buffer));
    } catch (e) {
      // Quelle schließen: beendet die Generatoren und damit offene COPY-Abfragen.
      quelle.destroy();
      gzip.destroy();
      await new Promise((r) => setImmediate(r));
      throw e;
    }
    await schreibe(cipher.final());
    await schreibe(cipher.getAuthTag());
    await datei.sync();
  } finally {
    await datei.close();
  }
  return { bytes, sha256: hash.digest('hex'), crc32: crcEnde(crc) };
}
