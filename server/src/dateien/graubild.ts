/**
 * Graustufenbilder (PGM „P5“, 8 Bit) für die Texterkennung.
 *
 * graubild(): eine PDF-Seite als Graustufenbild – Eingabe für die Texterkennung in einem Paket (#338).
 * PGM ist so einfach, dass ein Paket es ohne Bildbibliothek lesen kann (Kopf „P5 Breite Höhe 255“, dann Bytes).
 * Mit `farbe` (#716) dieselbe Seite als Farbbild PPM („P6 Breite Höhe 255“, je Bildpunkt 3 Bytes R, G, B) –
 * für die Archivfassung (PDF/A), damit farbige Rechnungen farbig bleiben. Gleiche Grenzen für Auflösung,
 * Bildpunkte und Zeit.
 * Gerastert wird mit pdftoppm (im Image für die Texterkennung ohnehin vorhanden).
 *
 * bildGraubild(): dasselbe für ein Bild (JPEG, PNG). Scans über 300 dpi (#1600, z. B. 600 dpi: rund 35 Megapixel, als
 * Farbbild gut 100 MB) werden dabei auf 300 dpi verkleinert – die Texterkennung arbeitet dort am besten, und Pakete
 * bleiben in den Grenzen ihres Läufers. Die Auflösung steht in der Datei (JFIF, EXIF, pHYs); ohne Angabe bleibt das
 * Bild in Originalgröße. Das gespeicherte Original ändert sich nicht.
 *
 * lesePgm()/dreheGraubild()/schreibePgm(): ein Graustufenbild drehen (#395) – für gescannte PDF-Seiten.
 * pdftoppm -gray liefert dieses Format; tesseract liest es direkt. So braucht das Image kein
 * zusätzliches Bildwerkzeug, um eine auf dem Kopf stehende oder quer liegende Seite aufzurichten.
 */
import { execFile, werkzeugOrdner, liesWerkzeugDatei, schreibeWerkzeugDatei } from '../prozesse/hintergrund';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { Fachfehler } from '../grundlagen/fehler';
import { merkeSchriftfehler, renderKopie } from './ersatzschriften';
import { t } from '../sprache/sprache';
import { AUSGABE_KLEIN } from '../grundlagen/grenzen';
import { bildDpi, bildSeitePdf } from '../pdf';

export const DPI_MIN = 72;
export const DPI_MAX = 400;
/** Höchstens so viele Bildpunkte (≈ A3 bei 400 dpi); bei größeren Seiten bitte mit weniger dpi anfragen. */
export const PUNKTE_MAX = 6000 * 6000;
const ZEIT_MS = 60_000;
/** Bilder darüber rechnet Ablago für Texterkennung und Bildanalyse auf diese Auflösung herunter (#1600). */
const BILD_ZIEL_DPI = 300;

/** `faktor` (#1600): Anteil der Auflösung, mit dem tatsächlich gerastert wird (Bilder über {@link BILD_ZIEL_DPI}). */
export async function graubild(pdf: Buffer, nr: number, dpi: number, farbe = false, faktor = 1): Promise<Buffer> {
  if (!Number.isInteger(nr) || nr < 1) throw new Fachfehler(422, t('meldungen.graubild.seite-eine-ganze-zahl'));
  if (!Number.isInteger(dpi) || dpi < DPI_MIN || dpi > DPI_MAX)
    throw new Fachfehler(422, t('meldungen.graubild.dpi-zwischen-und', { DPI_MIN, DPI_MAX }));
  const dir = await werkzeugOrdner('dms-scan-');
  try {
    // Ersatzschriften in der Breite des Originals (#1697).
    await schreibeWerkzeugDatei(join(dir, 'q.pdf'), await renderKopie(pdf));
    await new Promise<void>((ok, fehler) => {
      execFile(
        'pdftoppm',
        [
          '-cropbox',
          ...(farbe ? [] : ['-gray']),
          '-r',
          String(dpi * faktor),
          '-f',
          String(nr),
          '-l',
          String(nr),
          '-singlefile',
          join(dir, 'q.pdf'),
          join(dir, 's'),
        ],
        { timeout: ZEIT_MS, maxBuffer: AUSGABE_KLEIN },
        (e, _o, err) => {
          // Ersatzschrift fehlt (#1329): Für die Archivfassung (Farbe) kein Bild ohne Text – lieber ein Fehler mit Grund
          // am Dokument; die bisherige Archivfassung bleibt. Graustufen (Texterkennung) wie bisher, nur gemeldet.
          if (!e) {
            const ohneSchrift = merkeSchriftfehler(err, farbe ? 'archivfassung' : 'graubild');
            return ohneSchrift && farbe ? fehler(new Fachfehler(503, t('meldungen.graubild.schrift-fehlt'))) : ok();
          }
          if ((e as NodeJS.ErrnoException).code === 'ENOENT')
            return fehler(new Fachfehler(503, t('meldungen.graubild.pdftoppm-fehlt-seiten-lassen')));
          fehler(
            /Wrong page range|first page/i.test(String(err))
              ? new Fachfehler(404, t('meldungen.graubild.seite-gibt-es-in', { nr }))
              : new Fachfehler(422, t('meldungen.graubild.die-seite-laesst-sich', { wert: String(err).trim().slice(0, 200) || e.message })),
          );
        },
      );
    });
    const bild = await liesWerkzeugDatei(join(dir, farbe ? 's.ppm' : 's.pgm')).catch(() => {
      throw new Fachfehler(404, t('meldungen.graubild.seite-gibt-es-in', { nr }));
    });
    if (bild.length > PUNKTE_MAX * (farbe ? 3 : 1) + 64) throw new Fachfehler(422, t('meldungen.graubild.die-seite-ist-bei', { dpi }));
    return bild;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/**
 * Ein Bild (JPEG, PNG) als Graustufen- bzw. Farbbild (#458): in ein einseitiges PDF in Bildgröße gelegt (1 Bildpunkt =
 * 1 pt) und mit 72 dpi gerastert – so kommen genau seine Bildpunkte. Über {@link BILD_ZIEL_DPI} (#1600) entsprechend
 * weniger; `verkleinertVon` ist dann die Auflösung des Originals.
 */
export async function bildGraubild(bild: Buffer, mime: string, farbe = false): Promise<{ bild: Buffer; verkleinertVon: number | null }> {
  const dpi = bildDpi(bild);
  const verkleinertVon = dpi && dpi > BILD_ZIEL_DPI ? dpi : null;
  const faktor = verkleinertVon ? BILD_ZIEL_DPI / verkleinertVon : 1;
  return { bild: await graubild(await bildSeitePdf(bild, mime), 1, 72, farbe, faktor), verkleinertVon };
}

export interface Graubild {
  breite: number;
  hoehe: number;
  pixel: Buffer;
}

/** PGM (P5, höchstens 255) lesen; null bei einem anderen Format. */
export function lesePgm(b: Buffer): Graubild | null {
  // Kopf: „P5“, Breite, Höhe, Höchstwert – durch Leerraum getrennt, Kommentare mit #, danach genau ein Leerzeichen.
  let i = 0;
  const feld = (): string | null => {
    for (;;) {
      while (i < b.length && /\s/.test(String.fromCharCode(b[i]))) i++;
      if (b[i] !== 0x23) break;
      while (i < b.length && b[i] !== 0x0a) i++;
    }
    const start = i;
    while (i < b.length && !/\s/.test(String.fromCharCode(b[i]))) i++;
    return i > start ? b.toString('latin1', start, i) : null;
  };
  if (feld() !== 'P5') return null;
  const breite = Number(feld()),
    hoehe = Number(feld()),
    hoechst = Number(feld());
  if (!(breite > 0) || !(hoehe > 0) || !(hoechst > 0 && hoechst < 256)) return null;
  i++;
  if (b.length - i < breite * hoehe) return null;
  return { breite, hoehe, pixel: b.subarray(i, i + breite * hoehe) };
}

export const schreibePgm = (g: Graubild) => Buffer.concat([Buffer.from(`P5\n${g.breite} ${g.hoehe}\n255\n`, 'latin1'), g.pixel]);

/** Im Uhrzeigersinn um 90, 180 oder 270 Grad drehen (wie „Rotate:“ bei tesseract --psm 0). */
export function dreheGraubild(g: Graubild, grad: number): Graubild {
  const { breite: w, hoehe: h, pixel: p } = g;
  const n = Buffer.allocUnsafe(w * h);
  if (grad === 180) {
    for (let k = 0, m = w * h - 1; k < w * h; k++, m--) n[k] = p[m];
    return { breite: w, hoehe: h, pixel: n };
  }
  if (grad === 90) {
    // Neu: Breite h, Höhe w; neu(x, y) = alt(y, h-1-x).
    for (let y = 0; y < w; y++) for (let x = 0; x < h; x++) n[y * h + x] = p[(h - 1 - x) * w + y];
    return { breite: h, hoehe: w, pixel: n };
  }
  if (grad === 270) {
    // neu(x, y) = alt(w-1-y, x).
    for (let y = 0; y < w; y++) for (let x = 0; x < h; x++) n[y * h + x] = p[x * w + (w - 1 - y)];
    return { breite: h, hoehe: w, pixel: n };
  }
  return g;
}
