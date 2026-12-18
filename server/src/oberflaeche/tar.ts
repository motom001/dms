import { link, mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';
import { createGunzip } from 'node:zlib';
import type { Readable } from 'node:stream';
import { TAR_KOPF_MAX } from '../grundlagen/grenzen';

/**
 * Ein .tar.gz entpacken (#2115: Handbuch mit Bildern) – ohne eigene Abhängigkeit, und nur das, was das Archiv aus der
 * Release-Kette enthält: Ordner, Dateien und harte Links (gleiche Bilder stehen einmal im Archiv). Kennt die Formate,
 * die GNU tar schreibt: ustar, lange Namen (GNU „L“/„K“) und pax-Köpfe („x“, „g“).
 *
 * Sicher gegen fremde Archive: Kein Eintrag landet außerhalb des Ziels (keine absoluten Pfade, kein `..`, kein
 * Backslash), symbolische Links, Geräte und andere Arten lehnt es ab, ein harter Link darf nur auf eine schon entpackte
 * Datei im selben Archiv zeigen. Grenzen für Einträge, Größe einer Datei und Größe zusammen gelten beim Lesen, nicht
 * erst danach.
 */
export interface TarGrenzen {
  /** Höchstens so viele Einträge (Dateien, Ordner, Links). */
  eintraege: number;
  /** Höchstens so groß ist eine Datei. */
  datei: number;
  /** Höchstens so viele Bytes zusammen (harte Links zählen nicht). */
  zusammen: number;
}

export class TarFehler extends Error {}

const BLOCK = 512;

/** Liest genau n Bytes aus einem Strom von Stücken; null am sauberen Ende. */
class Leser {
  private teile: Buffer[] = [];
  private laenge = 0;
  constructor(private quelle: AsyncIterator<Buffer>) {}
  async lies(n: number): Promise<Buffer | null> {
    while (this.laenge < n) {
      const r = await this.quelle.next();
      if (r.done) {
        if (this.laenge === 0) return null;
        throw new TarFehler('Archiv endet mitten in einem Eintrag');
      }
      this.teile.push(r.value);
      this.laenge += r.value.length;
    }
    const alles = this.teile.length === 1 ? this.teile[0] : Buffer.concat(this.teile);
    const stueck = alles.subarray(0, n);
    const rest = alles.subarray(n);
    this.teile = rest.length ? [rest] : [];
    this.laenge = rest.length;
    return stueck;
  }
}

const text = (b: Buffer, von: number, laenge: number) => {
  const s = b.subarray(von, von + laenge);
  const ende = s.indexOf(0);
  return s.subarray(0, ende < 0 ? s.length : ende).toString('utf8');
};

function oktal(b: Buffer, von: number, laenge: number): number {
  // Binäre Größen (höchstes Bit gesetzt) kommen erst ab 8 GB vor – weit über jeder Grenze.
  if (b[von] & 0x80) throw new TarFehler('Eintrag zu groß');
  const s = text(b, von, laenge).trim();
  if (!s) return 0;
  if (!/^[0-7]+$/.test(s)) throw new TarFehler('Ungültiger Kopf im Archiv');
  return parseInt(s, 8);
}

function pruefsummeStimmt(kopf: Buffer): boolean {
  let summe = 0;
  for (let i = 0; i < BLOCK; i++) summe += i >= 148 && i < 156 ? 32 : kopf[i];
  try {
    return summe === oktal(kopf, 148, 8);
  } catch {
    return false;
  }
}

/** pax-Kopf: Zeilen „<länge> <schlüssel>=<wert>\n“. */
function paxWerte(daten: Buffer): Record<string, string> {
  const werte: Record<string, string> = {};
  let i = 0;
  while (i < daten.length) {
    const leer = daten.indexOf(0x20, i);
    if (leer < 0) break;
    const laenge = Number(daten.subarray(i, leer).toString('ascii'));
    if (!Number.isInteger(laenge) || laenge <= 0 || i + laenge > daten.length) throw new TarFehler('Ungültiger pax-Kopf');
    const zeile = daten.subarray(leer + 1, i + laenge - 1).toString('utf8');
    const gleich = zeile.indexOf('=');
    if (gleich > 0) werte[zeile.slice(0, gleich)] = zeile.slice(gleich + 1);
    i += laenge;
  }
  return werte;
}

/** Pfad im Archiv → relativer Pfad mit `/`, oder null für die Wurzel selbst; wirft bei allem, was hinausführt. */
export function sichererPfad(name: string): string | null {
  if (name.includes('\0') || name.includes('\\') || name.startsWith('/')) throw new TarFehler(`Unzulässiger Pfad im Archiv: ${name}`);
  const teile = name.split('/').filter((t) => t && t !== '.');
  if (teile.some((t) => t === '..')) throw new TarFehler(`Unzulässiger Pfad im Archiv: ${name}`);
  return teile.length ? teile.join('/') : null;
}

/** Entpackt `quelle` (gzip) nach `ziel`, das es schon geben muss und das leer sein sollte. */
export async function entpackeTarGz(quelle: Readable, ziel: string, g: TarGrenzen): Promise<{ dateien: number; bytes: number }> {
  const gz = quelle.pipe(createGunzip());
  quelle.on('error', (e) => gz.destroy(e));
  const e = new Entpacker(new Leser((gz as AsyncIterable<Buffer>)[Symbol.asyncIterator]()), resolve(ziel), g);
  try {
    while (await e.naechster());
  } catch (x) {
    gz.destroy();
    if (x instanceof TarFehler) throw x;
    // Ein Name doppelt oder eine Datei, wo ein Ordner sein müsste: Fehler im Archiv, nicht im Server.
    const code = (x as NodeJS.ErrnoException).code;
    if (code === 'EEXIST' || code === 'ENOTDIR') throw new TarFehler('Ein Name kommt im Archiv doppelt vor');
    // Kaputtes gzip (oder ein Fehler beim Lesen der Quelle) – für die Meldung dasselbe wie ein kaputtes tar.
    if (code?.startsWith('Z_')) throw new TarFehler('Kein gültiges .tar.gz-Archiv');
    throw x;
  }
  return { dateien: e.dateien, bytes: e.bytes };
}

/** Kopf eines Eintrags, mit Name und Linkziel nach langen Namen und pax-Angaben. */
interface Kopf {
  art: string;
  groesse: number;
  name: string;
  linkZiel: string;
}

class Entpacker {
  dateien = 0;
  bytes = 0;
  private eintraege = 0;
  private entpackt = new Set<string>();
  private langerName: string | undefined;
  private langerLink: string | undefined;
  private pax: Record<string, string> = {};

  constructor(
    private leser: Leser,
    private wurzel: string,
    private g: TarGrenzen,
  ) {}

  /** Einen Eintrag verarbeiten; false am Ende des Archivs. */
  async naechster(): Promise<boolean> {
    const k = await this.kopf();
    if (!k) return false;
    if (this.vorspann(k.art)) {
      await this.vorspannLesen(k);
      return true;
    }
    const rel = sichererPfad(k.name);
    // Ordner und harte Links haben keinen Inhalt; eine Größe daran würde ungezählt in den Speicher gelesen.
    if ((k.art === '5' || k.art === '1') && k.groesse > 0) throw new TarFehler(`Ungültiger Eintrag im Archiv: ${rel ?? k.name}`);
    if (k.art === '5') {
      if (rel) await mkdir(this.imZiel(rel), { recursive: true });
    } else if (k.art === '0' || k.art === '7') await this.datei(rel, k.groesse);
    else if (k.art === '1') await this.harterLink(rel, k);
    else throw new TarFehler(`Nicht erlaubte Art von Eintrag im Archiv: ${rel ?? k.name}`);
    return true;
  }

  private async kopf(): Promise<Kopf | null> {
    const kopf = await this.leser.lies(BLOCK);
    // Ende: ein Block aus Nullen (GNU tar schreibt zwei, manche Packer gar keinen).
    if (!kopf || kopf.every((x) => x === 0)) return null;
    if (!pruefsummeStimmt(kopf)) throw new TarFehler('Kein gültiges tar-Archiv');
    if (++this.eintraege > this.g.eintraege) throw new TarFehler('Zu viele Einträge im Archiv');
    const art = String.fromCharCode(kopf[156] || 0x30);
    const groesse = oktal(kopf, 124, 12);
    if (this.vorspann(art)) return { art, groesse, name: '', linkZiel: '' };
    const praefix = text(kopf, 257, 6) === 'ustar' ? text(kopf, 345, 155) : '';
    const kurz = text(kopf, 0, 100);
    const name = this.pax.path ?? this.langerName ?? (praefix ? `${praefix}/${kurz}` : kurz);
    const linkZiel = this.pax.linkpath ?? this.langerLink ?? text(kopf, 157, 100);
    this.langerName = this.langerLink = undefined;
    this.pax = {};
    return { art, groesse, name, linkZiel };
  }

  /** Köpfe, die nur den nächsten Eintrag beschreiben: lange Namen (GNU) und pax. */
  private vorspann(art: string) {
    return art === 'L' || art === 'K' || art === 'x' || art === 'g';
  }

  private async vorspannLesen(k: Kopf) {
    if (k.groesse > TAR_KOPF_MAX) throw new TarFehler('Ungültiger Kopf im Archiv');
    const daten = await this.daten(k.groesse);
    if (k.art === 'L') this.langerName = text(daten, 0, daten.length);
    else if (k.art === 'K') this.langerLink = text(daten, 0, daten.length);
    else if (k.art === 'x') this.pax = paxWerte(daten);
  }

  private async datei(rel: string | null, groesse: number) {
    if (!rel) throw new TarFehler('Datei ohne Namen im Archiv');
    if (groesse > this.g.datei) throw new TarFehler(`Datei zu groß: ${rel}`);
    this.bytes += groesse;
    if (this.bytes > this.g.zusammen) throw new TarFehler('Archiv entpackt zu groß');
    const daten = await this.daten(groesse);
    const voll = this.imZiel(rel);
    await mkdir(dirname(voll), { recursive: true });
    await writeFile(voll, daten, { flag: 'wx' });
    this.entpackt.add(rel);
    this.dateien++;
  }

  /** Nur auf eine schon entpackte Datei desselben Archivs. */
  private async harterLink(rel: string | null, k: Kopf) {
    if (!rel) throw new TarFehler('Link ohne Namen im Archiv');
    const auf = sichererPfad(k.linkZiel);
    if (!auf || !this.entpackt.has(auf)) throw new TarFehler(`Harter Link auf eine unbekannte Datei: ${rel}`);
    const voll = this.imZiel(rel);
    await mkdir(dirname(voll), { recursive: true });
    await link(this.imZiel(auf), voll);
    this.entpackt.add(rel);
    this.dateien++;
  }

  private imZiel(rel: string) {
    const voll = resolve(this.wurzel, ...rel.split('/'));
    if (!voll.startsWith(this.wurzel + sep)) throw new TarFehler(`Unzulässiger Pfad im Archiv: ${rel}`);
    return voll;
  }

  /** Daten eines Eintrags samt Auffüllung auf volle Blöcke. */
  private async daten(groesse: number) {
    const daten = groesse ? await this.leser.lies(groesse) : Buffer.alloc(0);
    if (!daten) throw new TarFehler('Archiv endet mitten in einem Eintrag');
    const rest = (BLOCK - (groesse % BLOCK)) % BLOCK;
    if (rest && !(await this.leser.lies(rest))) throw new TarFehler('Archiv endet mitten in einem Eintrag');
    return daten;
  }
}
