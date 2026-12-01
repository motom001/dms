/**
 * Ersatzschriften in der Breite des Originals (#1697). Bettet ein PDF eine Schrift nicht ein, zeichnet poppler die
 * Zeichen mit einer Ersatzschrift aus dem System (#1329) – setzt sie aber an die Stelle, die `/Widths` im PDF vorgibt.
 * Ist ein Zeichen im Original viel schmaler als in der Ersatzschrift (oft die „1“), überdeckt es das folgende Zeichen:
 * „0107.2012“ statt „01.07.2012“. poppler passt die Breite nur für die ganze Schrift an, nicht je Zeichen.
 *
 * Abhilfe: eine **Kopie nur zum Rendern**. Jede nicht eingebettete einfache Schrift, bei der die Ersatzschrift deutlich
 * zu breit wäre, wird durch eine Type-3-Schrift ersetzt: dieselben Codes, dieselben `/Widths` und dieselbe ToUnicode-
 * Tabelle, jede Glyphe aus der Ersatzschrift (Liberation) gezeichnet und – nur wo nötig – waagerecht auf die Breite des
 * Originals gestaucht. Gerendert wird weiter mit poppler; das Original bleibt unverändert, die Textebene ebenso.
 *
 * Die Schriftdateien nennt der Aufrufer (`dateien/ersatzschriften.ts` sucht sie mit fontconfig); hier wird nur gelesen
 * und gerechnet – im Arbeiter (#542).
 */
import { readFileSync } from 'node:fs';
import fontkit from '@pdf-lib/fontkit';
import { ladePdf } from './laden';
import {
  decodePDFRawStream,
  PDFArray,
  PDFDict,
  type PDFDocument,
  PDFName,
  PDFNumber,
  PDFRawStream,
  PDFRef,
  PDFStream,
  type PDFContext,
  type PDFObject,
} from 'pdf-lib';

/** Schnitte der Ersatzschrift: Familie (sans, serif, mono) und Stil. */
export type ErsatzSchnitt = `${'sans' | 'serif' | 'mono'}-${'normal' | 'fett' | 'kursiv' | 'fettkursiv'}`;
/** Pfad der Schriftdatei je Schnitt; fehlt ein Schnitt, gilt `sans-normal`. */
export type ErsatzDateien = Partial<Record<ErsatzSchnitt, string>>;

/** Ab hier gilt eine Glyphe als zu breit: mehr als 15 % und mehr als 50 Einheiten (von 1000) breiter als im Original. */
const ZU_BREIT_ANTEIL = 1.15;
const ZU_BREIT_EINHEITEN = 50;
/** Erst ab so viel Abweichung wird eingepasst – kleine Unterschiede bleiben, wie poppler sie zeichnet. */
const EINPASSEN_AB = 1.02;
/** So viel der Breite darf eine eingepasste Glyphe füllen; der Rest bleibt als Abstand zu beiden Seiten. */
const FUELLEN = 0.9;

type Schrift = ReturnType<typeof fontkit.create>;
type Glyphe = ReturnType<Schrift['glyphForCodePoint']>;

/** Schriften je Datei, im Arbeiter einmal gelesen. */
const geladen = new Map<string, { schrift: Schrift; namen: Map<string, number> }>();
function lade(pfad: string) {
  let s = geladen.get(pfad);
  if (!s) {
    const schrift = fontkit.create(readFileSync(pfad));
    // Glyphennamen aus der post-Tabelle: für `/Differences` (eigene Kodierungen nennen Glyphen beim Namen).
    const namen = new Map<string, number>();
    for (let i = 0; i < schrift.numGlyphs; i++) {
      const n = (schrift.getGlyph(i) as Glyphe & { name?: string }).name;
      if (n && !namen.has(n)) namen.set(n, i);
    }
    s = { schrift, namen };
    geladen.set(pfad, s);
  }
  return s;
}

const zahl = (o: PDFObject | undefined) => (o instanceof PDFNumber ? o.asNumber() : undefined);
const name = (o: PDFObject | undefined) => (o instanceof PDFName ? o.decodeText() : undefined);

/** Unicode je Code einer Grundkodierung (einfache Schriften, ein Byte je Zeichen). */
function grundkodierung(art: string | undefined): (code: number) => number | undefined {
  if (art === 'WinAnsiEncoding' || art === 'MacRomanEncoding') {
    const dec = new TextDecoder(art === 'WinAnsiEncoding' ? 'windows-1252' : 'macintosh');
    return (c) => (c >= 32 ? dec.decode(Uint8Array.of(c)).codePointAt(0) : undefined);
  }
  // StandardEncoding (Vorgabe): im ASCII-Bereich wie ASCII bis auf die Anführungszeichen.
  return (c) => (c === 0x27 ? 0x2019 : c === 0x60 ? 0x2018 : c >= 32 && c < 127 ? c : undefined);
}

/** ToUnicode-Tabelle einer einfachen Schrift lesen (bfchar und bfrange mit Startwert). */
export function leseToUnicode(text: string): Map<number, number> {
  const m = new Map<number, number>();
  const hex = (h: string) => parseInt(h, 16);
  for (const block of text.matchAll(/beginbfchar([\s\S]*?)endbfchar/g))
    for (const [, c, u] of block[1].matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/g)) {
      const cp = String.fromCharCode(...(u.match(/.{4}/g) ?? [u]).map(hex)).codePointAt(0);
      if (cp !== undefined) m.set(hex(c), cp);
    }
  for (const block of text.matchAll(/beginbfrange([\s\S]*?)endbfrange/g))
    for (const [, a, b, u] of block[1].matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/g))
      for (let c = hex(a), i = 0; c <= hex(b) && c - hex(a) < 256; c++, i++) m.set(c, hex(u) + i);
  return m;
}

/** Familie der Ersatzschrift aus Flags (FixedPitch, Serif) und Name. */
function familieVon(flags: number, n: string): 'sans' | 'serif' | 'mono' {
  if (flags & 1 || /courier|mono|consol/i.test(n)) return 'mono';
  return flags & 2 || /times|serif|roman|georgia|garamond/i.test(n) ? 'serif' : 'sans';
}

/** Welcher Schnitt der Ersatzschrift passt: aus Name und FontDescriptor (Flags, Gewicht, Neigung). */
function schnittFuer(basis: string, fd: PDFDict | undefined): ErsatzSchnitt {
  const flags = zahl(fd?.get(PDFName.of('Flags'))) ?? 0;
  const n = basis.replace(/^[A-Z]{6}\+/, '');
  const gewicht = zahl(fd?.get(PDFName.of('FontWeight'))) ?? 400;
  const neigung = zahl(fd?.get(PDFName.of('ItalicAngle'))) ?? 0;
  const fett = (flags & 262144) !== 0 || gewicht >= 600 || /bold|black|heavy|semibold/i.test(n);
  const kursiv = (flags & 64) !== 0 || neigung !== 0 || /italic|oblique/i.test(n);
  const stil = fett && kursiv ? 'fettkursiv' : fett ? 'fett' : kursiv ? 'kursiv' : 'normal';
  return `${familieVon(flags, n)}-${stil}`;
}

interface Zeichen {
  code: number;
  breite: number;
  glyphe: Glyphe;
}

/** Kodierung einer einfachen Schrift: Unicode je Code (Grundkodierung, ToUnicode) und Glyphennamen aus /Differences. */
interface Kodierung {
  unicode: (code: number) => number | undefined;
  namen: Map<number, string>;
}

function kodierungVon(font: PDFDict, art: string): Kodierung {
  const enc = font.get(PDFName.of('Encoding'));
  const encDict = enc instanceof PDFRef || enc instanceof PDFDict ? font.lookupMaybe(PDFName.of('Encoding'), PDFDict) : undefined;
  const grund = grundkodierung(
    name(enc) ?? name(encDict?.get(PDFName.of('BaseEncoding'))) ?? (art === 'TrueType' ? 'WinAnsiEncoding' : undefined),
  );
  const namen = new Map<number, string>();
  const diff = encDict?.lookupMaybe(PDFName.of('Differences'), PDFArray);
  for (let i = 0, c = 0; diff && i < diff.size(); i++) {
    const x = diff.get(i);
    if (x instanceof PDFNumber) c = x.asNumber();
    else if (x instanceof PDFName) namen.set(c++, x.decodeText());
  }
  const tu = font.lookupMaybe(PDFName.of('ToUnicode'), PDFStream);
  const toUnicode =
    tu instanceof PDFRawStream ? leseToUnicode(Buffer.from(decodePDFRawStream(tu).decode()).toString('latin1')) : new Map<number, number>();
  return { unicode: (c) => toUnicode.get(c) ?? grund(c), namen };
}

/** Glyphe der Ersatzschrift für einen Code: über den Glyphennamen, sonst über Unicode. */
function glypheFuer(code: number, k: Kodierung, s: { schrift: Schrift; namen: Map<string, number> }): Glyphe | undefined {
  const n = k.namen.get(code);
  if (n && s.namen.has(n)) return s.schrift.getGlyph(s.namen.get(n)!);
  const u = n ? (/^uni([0-9A-F]{4})$/.exec(n) ?? /^u([0-9A-F]{4,6})$/.exec(n))?.[1] : undefined;
  const cp = u ? parseInt(u, 16) : k.unicode(code);
  const g = cp === undefined ? undefined : s.schrift.glyphForCodePoint(cp);
  return g && g.id !== 0 ? g : undefined;
}

/** Ersetzt wird nur eine einfache Schrift ohne eingebettete Schriftdatei, mit /Widths. */
function kommtInFrage(font: PDFDict): { art: string; fd?: PDFDict; breiten: PDFArray; erster: number } | null {
  const art = name(font.get(PDFName.of('Subtype')));
  if (art !== 'TrueType' && art !== 'Type1' && art !== 'MMType1') return null;
  const fd = font.lookupMaybe(PDFName.of('FontDescriptor'), PDFDict);
  if (fd && ['FontFile', 'FontFile2', 'FontFile3'].some((k) => fd.has(PDFName.of(k)))) return null;
  const breiten = font.lookupMaybe(PDFName.of('Widths'), PDFArray);
  const erster = zahl(font.get(PDFName.of('FirstChar')));
  return breiten && erster !== undefined ? { art, fd, breiten, erster } : null;
}

/** Codes, Breiten und Glyphen einer einfachen, nicht eingebetteten Schrift – null, wenn sie nicht in Frage kommt. */
function zeichenVon(ctx: PDFContext, font: PDFDict, dateien: ErsatzDateien): { zeichen: Zeichen[]; einheit: number; ohne: number } | null {
  const q = kommtInFrage(font);
  if (!q) return null;
  const datei = dateien[schnittFuer(name(font.get(PDFName.of('BaseFont'))) ?? '', q.fd)] ?? dateien['sans-normal'];
  if (!datei) return null;
  const s = lade(datei);
  const k = kodierungVon(font, q.art);
  const zeichen: Zeichen[] = [];
  let ohne = 0;
  for (let i = 0; i < q.breiten.size() && i < 256; i++) {
    const breite = zahl(ctx.lookup(q.breiten.get(i))) ?? 0;
    const glyphe = glypheFuer(q.erster + i, k, s);
    if (glyphe) zeichen.push({ code: q.erster + i, breite, glyphe });
    // Ein Code mit Breite, aber ohne Glyphe stünde in der Type-3-Schrift gar nicht da (Qualität, #1697).
    else if (breite > 0) ohne++;
  }
  return { zeichen, einheit: 1000 / s.schrift.unitsPerEm, ohne };
}

const f = (x: number) => String(Math.round(x * 10) / 10);

/**
 * Wie eine Glyphe in die Breite des Originals kommt: Passt ihr Bild (ohne die Ränder der Ersatzschrift) hinein, wird sie
 * nur mittig gesetzt; sonst waagerecht gestaucht, bis sie passt. `sx` staucht, `dx` verschiebt (in 1000 Einheiten).
 */
export function einpassen(vorschub: number, bildVon: number, bildBis: number, breite: number): { sx: number; dx: number } {
  if (breite <= 0 || vorschub <= breite * EINPASSEN_AB) return { sx: 1, dx: 0 };
  const bild = Math.max(0, bildBis - bildVon);
  const sx = bild <= breite * FUELLEN ? 1 : (breite * FUELLEN) / bild;
  return { sx, dx: (breite - bild * sx) / 2 - bildVon * sx };
}

/** Zeichenbefehle einer Glyphe, waagerecht gestaucht und verschoben (Quadratkurven als kubische). */
function glyphenpfad(g: Glyphe, k: number, sx: number, dx: number): string {
  const teile: string[] = [];
  let x0 = 0,
    y0 = 0;
  const p = (x: number, y: number) => `${f(x * k * sx + dx)} ${f(y * k)}`;
  for (const { command, args } of (g.path as unknown as { commands: Array<{ command: string; args: number[] }> }).commands) {
    if (command === 'moveTo') teile.push(`${p(args[0], args[1])} m`);
    else if (command === 'lineTo') teile.push(`${p(args[0], args[1])} l`);
    else if (command === 'bezierCurveTo') teile.push(`${p(args[0], args[1])} ${p(args[2], args[3])} ${p(args[4], args[5])} c`);
    else if (command === 'quadraticCurveTo') {
      const [qx, qy, x, y] = args;
      teile.push(
        `${p(x0 + (2 / 3) * (qx - x0), y0 + (2 / 3) * (qy - y0))} ${p(x + (2 / 3) * (qx - x), y + (2 / 3) * (qy - y))} ${p(x, y)} c`,
      );
    } else if (command === 'closePath') teile.push('h');
    if (args.length >= 2) [x0, y0] = args.slice(-2);
  }
  return teile.length ? `${teile.join('\n')}\nf` : '';
}

/** Die Type-3-Schrift an Stelle der Ersatzschrift: gleiche Codes, Breiten und ToUnicode, Glyphen gestaucht. */
function type3(ctx: PDFContext, alt: PDFDict, zeichen: Zeichen[], einheit: number): PDFDict {
  const procs = new Map<string, PDFRef>();
  const diff: Array<number | string> = [];
  let [x1, y1, x2, y2] = [0, 0, 0, 0];
  for (const z of zeichen) {
    const bb = z.glyphe.bbox;
    const leer = !Number.isFinite(bb.minX) || !Number.isFinite(bb.maxX);
    const { sx, dx } = einpassen(z.glyphe.advanceWidth * einheit, leer ? 0 : bb.minX * einheit, leer ? 0 : bb.maxX * einheit, z.breite);
    const box = leer ? [0, 0, 0, 0] : [bb.minX * einheit * sx + dx, bb.minY * einheit, bb.maxX * einheit * sx + dx, bb.maxY * einheit];
    [x1, y1, x2, y2] = [Math.min(x1, box[0]), Math.min(y1, box[1]), Math.max(x2, box[2]), Math.max(y2, box[3])];
    const inhalt = `${f(z.breite)} 0 ${box.map(f).join(' ')} d1\n${glyphenpfad(z.glyphe, einheit, sx, dx)}`;
    const n = `g${z.code}`;
    procs.set(n, ctx.register(ctx.flateStream(inhalt)));
    diff.push(z.code, n);
  }
  const neu = ctx.obj({
    Type: 'Font',
    Subtype: 'Type3',
    FontBBox: [x1, y1, x2, y2].map((v) => Math.round(v)),
    FontMatrix: [0.001, 0, 0, 0.001, 0, 0],
    CharProcs: ctx.obj(Object.fromEntries(procs)),
    Encoding: ctx.obj({ Type: 'Encoding', Differences: ctx.obj(diff.map((x) => (typeof x === 'number' ? x : PDFName.of(x)))) }),
    Resources: ctx.obj({}),
  });
  // Codes, Breiten und Textebene bleiben die des Originals.
  for (const k of ['FirstChar', 'LastChar', 'Widths', 'ToUnicode']) {
    const v = alt.get(PDFName.of(k));
    if (v) neu.set(PDFName.of(k), v);
  }
  return neu;
}

/** Ergebnis: die Kopie (null, wenn keine Schrift ersetzt wurde), die ersetzten und die ausgelassenen Schriften. */
export interface ErsatzErgebnis {
  pdf: Uint8Array | null;
  schriften: string[];
  /** Zu breit, aber nicht ersetzt: so viele Codes mit Breite fanden keine Glyphe in der Ersatzschrift. */
  ausgelassen: Array<{ schrift: string; ohneGlyphe: number }>;
}

/**
 * Kopie zum Rendern: nicht eingebettete Schriften, deren Ersatz deutlich zu breit wäre, als Type-3-Schrift in der Breite
 * des Originals – nur, wenn jedes Zeichen der Schrift eine Glyphe bekommt. Liefert null, wenn es nichts zu ändern gibt
 * (oder das PDF nicht lesbar ist).
 */
export async function passeErsatzBreitenAn(pdf: Uint8Array, dateien: ErsatzDateien): Promise<ErsatzErgebnis | null> {
  let doc: PDFDocument;
  try {
    doc = await ladePdf(pdf, { ignoreEncryption: false, updateMetadata: false, throwOnInvalidObject: false });
  } catch {
    return null;
  }
  const ctx = doc.context;
  const schriften: string[] = [];
  const ausgelassen: ErsatzErgebnis['ausgelassen'] = [];
  for (const [ref, obj] of ctx.enumerateIndirectObjects()) {
    if (!(obj instanceof PDFDict) || name(obj.get(PDFName.of('Type'))) !== 'Font') continue;
    let z: ReturnType<typeof zeichenVon>;
    try {
      z = zeichenVon(ctx, obj, dateien);
    } catch {
      continue;
    }
    if (!z) continue;
    const zuBreit = z.zeichen.some((c) => {
      const breit = c.glyphe.advanceWidth * z.einheit;
      return c.breite > 0 && breit > c.breite * ZU_BREIT_ANTEIL && breit - c.breite > ZU_BREIT_EINHEITEN;
    });
    if (!zuBreit) continue;
    const schrift = (name(obj.get(PDFName.of('BaseFont'))) ?? '?').replace(/^[A-Z]{6}\+/, '');
    // Fände ein Zeichen keine Glyphe, fehlte es im Bild ganz – dann lieber poppler mit zu breitem Ersatz.
    if (z.ohne) {
      ausgelassen.push({ schrift, ohneGlyphe: z.ohne });
      continue;
    }
    ctx.assign(ref, type3(ctx, obj, z.zeichen, z.einheit));
    schriften.push(schrift);
  }
  if (!schriften.length) return ausgelassen.length ? { pdf: null, schriften, ausgelassen } : null;
  return { pdf: await doc.save({ useObjectStreams: false, updateFieldAppearances: false }), schriften, ausgelassen };
}
