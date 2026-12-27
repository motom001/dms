import { createDecipheriv, createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { open, stat } from 'node:fs/promises';
import { createGunzip } from 'node:zlib';
import { SICHERUNGSKOPF_MAX } from '../grundlagen/grenzen';

/**
 * Dateiformat einer Sicherung (#103), Version 1 – hier das Lesen beim Wiederherstellen. Geschrieben wird es vom Baustein
 * aus basis-app mit den Namen aus `sicherung-dateiformat.ts` (#2556).
 *
 *   "DMS-SICHERUNG 1\n"           16 Byte, lesbar beim Öffnen der Datei
 *   u32 Länge + Kopf (JSON)        Verfahren, Fingerabdruck des Schlüssels, Nonce – unverschlüsselt,
 *                                  aber als „zusätzliche Daten“ mit geprüft (AAD)
 *   Geheimtext                     AES-256-GCM über gzip über die Einträge
 *   16 Byte Prüfwert (GCM-Tag)     erst am Ende prüfbar: wer liest, übernimmt nichts vorher
 *
 * Einträge (nach Entschlüsseln und Entpacken), nacheinander:
 *   u8 Art + u32 Länge + Kopf (JSON) + Stücke (u32 Länge + Bytes)… + u32 0
 *   Art M = Inhaltsangabe, T = Tabelle (COPY-Text), D = Datei, E = Ende
 * So lassen sich beliebig große Tabellen und Dateien streamen, ohne vorher ihre Größe zu kennen.
 *
 * Grenze: AES-GCM mit einer einzigen Nonce je Datei verschlüsselt höchstens rund 64 GB (2^32 Blöcke zu 16 Byte) –
 * für einen Haushalt kein Thema, eine größere Sicherung bräuchte ein neues Format (Hinweis der Sicherheit, #585).
 */

export const MAGIE = Buffer.from('DMS-SICHERUNG 1\n', 'latin1');
export const FORMAT = 1;
export const ZWECK = 'dms-sicherung';
/**
 * Beschreibung der Schlüsselableitung im Kopf (Feld `ableitung`). Fest im Code (#1264): Der Kopf steht in den
 * zusätzlichen Daten der Verschlüsselung (AAD). Früher kam der Text aus den Sprachdateien (deutsch bzw. englisch) –
 * solche Sicherungen bleiben lesbar, denn beim Lesen zählt der Kopf, wie er in der Datei steht; der Wert wird nicht
 * verglichen.
 */
export const ABLEITUNG = `HKDF-SHA256 „${ZWECK}“ aus dem Schlüssel der Werkbank`;

export interface Dateikopf {
  format: number;
  verfahren: string;
  ableitung: string;
  kompression: string;
  fingerabdruck: string;
  nonce: string;
}
export type Art = 'M' | 'T' | 'D' | 'E';

/**
 * Wo eine Sicherung liegt: als eigene Datei (Pfad) oder als Bereich einer anderen Datei – die unveränderte Sicherung in
 * ihrer ZIP-Hülle (#1721), unkomprimiert und damit am Stück. Gelesen wird dann nur dieser Bereich.
 */
export type Ort = string | { pfad: string; start: number; groesse: number };
export async function bereichVon(o: Ort): Promise<{ pfad: string; start: number; groesse: number }> {
  return typeof o === 'string' ? { pfad: o, start: 0, groesse: (await stat(o)).size } : o;
}

/** SHA-256 einer Datei (Prüfsummen-Check der Liste) oder des Bereichs einer Sicherung in ihrer Hülle (#1721). */
export async function sha256Von(ort: Ort, fortschritt: (bytes: number) => void = () => {}): Promise<string> {
  const h = createHash('sha256');
  let n = 0;
  const b = await bereichVon(ort);
  if (!b.groesse) return h.digest('hex');
  for await (const c of createReadStream(b.pfad, { start: b.start, end: b.start + b.groesse - 1 })) {
    h.update(c as Buffer);
    n += (c as Buffer).length;
    fortschritt(n);
  }
  return h.digest('hex');
}

/** Liest nur den unverschlüsselten Kopf (Fingerabdruck), ohne Schlüssel. */
export async function liesKopf(ort: Ort): Promise<{ kopf: Dateikopf; vorspann: Buffer }> {
  const b = await bereichVon(ort);
  const f = await open(b.pfad, 'r');
  try {
    const anfang = Buffer.alloc(MAGIE.length + 4);
    const { bytesRead } = await f.read(anfang, 0, Math.min(anfang.length, b.groesse), b.start);
    if (bytesRead < anfang.length || !anfang.subarray(0, MAGIE.length).equals(MAGIE))
      throw new Error('Das ist keine Sicherungsdatei von Ablago (oder ein unbekanntes Format).');
    const laenge = anfang.readUInt32BE(MAGIE.length);
    if (laenge > SICHERUNGSKOPF_MAX || anfang.length + laenge > b.groesse) throw new Error('Der Kopf der Sicherungsdatei ist beschädigt.');
    const kopfBytes = Buffer.alloc(laenge);
    await f.read(kopfBytes, 0, laenge, b.start + anfang.length);
    const kopf = JSON.parse(kopfBytes.toString('utf8')) as Dateikopf;
    if (kopf.format !== FORMAT)
      throw new Error(`Die Sicherung hat das Format ${kopf.format}; dieser Installation kennt Format ${FORMAT}. Aktualisiere Ablago.`);
    return { kopf, vorspann: Buffer.concat([anfang, kopfBytes]) };
  } finally {
    await f.close();
  }
}

/** Liest genau so viele Bytes aus einem Strom, wie verlangt. */
class Byteleser {
  private puffer: Buffer[] = [];
  private vorrat = 0;
  constructor(private quelle: AsyncIterator<Buffer>) {}
  async lies(n: number): Promise<Buffer> {
    while (this.vorrat < n) {
      const { value, done } = await this.quelle.next();
      if (done) throw new Error('Die Sicherungsdatei endet unerwartet (unvollständig oder beschädigt).');
      const b = Buffer.isBuffer(value) ? value : Buffer.from(value as Uint8Array);
      this.puffer.push(b);
      this.vorrat += b.length;
    }
    const alles = this.puffer.length === 1 ? this.puffer[0] : Buffer.concat(this.puffer);
    this.puffer = alles.length > n ? [alles.subarray(n)] : [];
    this.vorrat = alles.length - n;
    return alles.subarray(0, n);
  }
  async ende(): Promise<boolean> {
    if (this.vorrat) return false;
    const { value, done } = await this.quelle.next();
    if (done) return true;
    const b = Buffer.isBuffer(value) ? value : Buffer.from(value as Uint8Array);
    if (b.length) {
      this.puffer.push(b);
      this.vorrat += b.length;
    }
    return !b.length ? this.ende() : false;
  }
}

export interface Gelesen {
  art: Art;
  kopf: Record<string, unknown>;
  daten: AsyncGenerator<Buffer>;
}

/**
 * Liest eine Sicherung Eintrag für Eintrag. Jeder Eintrag muss vollständig gelesen (oder mit
 * `ueberspringe` übersprungen) sein, bevor der nächste kommt. Ob die Datei echt ist, steht erst
 * fest, wenn alles gelesen ist (GCM-Tag) – bis dahin darf nichts endgültig übernommen werden.
 * Bei falschem Schlüssel oder veränderter Datei wirft das Lesen spätestens am Ende.
 */
export async function* liesSicherung(
  ort: Ort,
  schluessel: Buffer,
  fortschritt: (bytes: number) => void = () => {},
): AsyncGenerator<Gelesen> {
  const b = await bereichVon(ort);
  const { vorspann, kopf } = await liesKopf(b);
  const groesse = b.groesse;
  if (groesse < vorspann.length + 16) throw new Error('Die Sicherungsdatei ist unvollständig.');
  const tag = Buffer.alloc(16);
  const f = await open(b.pfad, 'r');
  try {
    await f.read(tag, 0, 16, b.start + groesse - 16);
  } finally {
    await f.close();
  }
  const decipher = createDecipheriv('aes-256-gcm', schluessel, Buffer.from(kopf.nonce, 'base64url'));
  decipher.setAAD(vorspann);
  decipher.setAuthTag(tag);
  let gelesen = vorspann.length;
  const geheim = createReadStream(b.pfad, { start: b.start + vorspann.length, end: b.start + groesse - 17 });
  geheim.on('data', (c) => {
    gelesen += (c as Buffer).length;
    fortschritt(gelesen);
  });
  const gunzip = createGunzip();
  geheim.pipe(decipher).pipe(gunzip);
  const fehler = (e: Error) => gunzip.destroy(e);
  geheim.on('error', fehler);
  decipher.on('error', (e) =>
    gunzip.destroy(
      new Error(
        /auth/i.test(e.message)
          ? 'Die Sicherung ließ sich nicht entschlüsseln: falscher Schlüssel oder die Datei wurde verändert.'
          : e.message,
      ),
    ),
  );
  const leser = new Byteleser(gunzip[Symbol.asyncIterator]());
  try {
    for (;;) {
      const art = (await leser.lies(1)).toString('latin1') as Art;
      if (!['M', 'T', 'D', 'E'].includes(art)) throw new Error('Die Sicherungsdatei ist beschädigt (unbekannter Eintrag).');
      const k = JSON.parse((await leser.lies((await leser.lies(4)).readUInt32BE())).toString('utf8')) as Record<string, unknown>;
      let fertig = false;
      const daten = (async function* () {
        for (;;) {
          const n = (await leser.lies(4)).readUInt32BE();
          if (!n) {
            fertig = true;
            return;
          }
          yield await leser.lies(n);
        }
      })();
      yield { art, kopf: k, daten };
      if (!fertig)
        for await (const _ of daten) {
          /* Rest überspringen */
        }
      if (art === 'E') break;
    }
    if (!(await leser.ende())) throw new Error('Nach dem Ende der Sicherung folgen noch Daten – die Datei ist beschädigt.');
  } catch (e) {
    geheim.destroy();
    const z = e as NodeJS.ErrnoException;
    if (typeof z.code === 'string' && z.code.startsWith('Z_'))
      throw new Error('Die Sicherung ließ sich nicht entschlüsseln: falscher Schlüssel oder die Datei wurde verändert.');
    throw e;
  } finally {
    // Auch wenn nur der Anfang gelesen wird (Inhaltsangabe, #585): Datei schließen.
    if (!geheim.destroyed) geheim.destroy();
    if (!gunzip.destroyed) gunzip.destroy();
  }
}

/** Alle Bytes eines Eintrags einsammeln (für kleine Einträge wie die Inhaltsangabe). */
export async function sammle(daten: AsyncIterable<Buffer>): Promise<Buffer> {
  const teile: Buffer[] = [];
  for await (const c of daten) teile.push(c);
  return Buffer.concat(teile);
}
